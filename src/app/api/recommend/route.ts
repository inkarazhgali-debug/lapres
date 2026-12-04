import {
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
} from "ai";
import { NextResponse } from "next/server";

import { selectRecommendationModel } from "@/lib/ai-provider";
import { startVerifiedStream } from "@/lib/ai-stream";
import { buildPrompt } from "@/lib/prompt";
import { allAnswersSchema } from "@/lib/schemas";
import { describeUpstreamError, type UpstreamReason } from "@/lib/upstream-error";

// Streaming a full answer can take longer than a short serverless default;
// allow up to 60s (within Vercel Hobby limits).
export const maxDuration = 60;

/**
 * POST /api/recommend
 * Validates the student's questionnaire answers, builds the counseling prompt,
 * and streams recommendations from Groq (see src/lib/ai-provider.ts) back
 * to the client.
 */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "invalid answers payload" },
      { status: 400 }
    );
  }

  const parsed = allAnswersSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid answers payload" },
      { status: 400 }
    );
  }

  const selected = selectRecommendationModel();
  if (!selected) {
    console.error("[recommend] GROQ_API_KEY is not set for this deployment");
    return unavailable("not_configured");
  }
  const where = { provider: selected.provider, model: selected.modelId };

  try {
    const prompt = buildPrompt(parsed.data);

    const result = streamText({
      model: selected.model,
      prompt,
      maxOutputTokens: selected.maxOutputTokens,
      providerOptions: selected.providerOptions,
      // No automatic retries: on a free tier a retry storm burns the quota.
      maxRetries: 0,
      // Replaces the SDK default (console.error of the raw error), which
      // includes requestBodyValues, i.e. the prompt with the student's
      // answers. Errors still arrive as stream parts and are logged below
      // through describeUpstreamError.
      onError: () => {},
    });

    const verifiedStream = await startVerifiedStream(result.stream);

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({
        stream: verifiedStream,
        // The browser only needs the answer, never the model's reasoning.
        sendReasoning: false,
        // Errors after the first token can't change the HTTP status; log
        // them and send the browser a fixed message.
        onError: (error) => {
          console.error("[recommend] stream failed after start", { ...where, ...describeUpstreamError(error) });
          return "recommendation stream interrupted";
        },
      }),
    });
  } catch (error) {
    const info = describeUpstreamError(error);
    console.error("[recommend] generation failed", { ...where, ...info });
    return unavailable(info.reason);
  }
}

/** 502 with a fixed message plus a short, secret-free reason code. */
function unavailable(reason: UpstreamReason) {
  return NextResponse.json(
    { error: "recommendation service unavailable", reason },
    { status: 502 }
  );
}
