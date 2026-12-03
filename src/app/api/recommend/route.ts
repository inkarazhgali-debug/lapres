import { openai } from "@ai-sdk/openai";
import {
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  type TextStreamPart,
  type ToolSet,
} from "ai";
import { NextResponse } from "next/server";

import { buildPrompt } from "@/lib/prompt";
import { allAnswersSchema } from "@/lib/schemas";

type StreamPart = TextStreamPart<ToolSet>;

// Streaming a full GPT-4o answer can take longer than a short serverless
// default; allow up to 60s (within Vercel Hobby limits).
export const maxDuration = 60;

/**
 * Buffers initial stream control events until the first text delta or error
 * arrives so upstream OpenAI failures can return HTTP 502 before headers flush.
 */
async function startVerifiedStream(
  source: ReadableStream<StreamPart>
): Promise<ReadableStream<StreamPart>> {
  const reader = source.getReader();
  const buffered: StreamPart[] = [];

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      if (value.type === "error") {
        throw value.error instanceof Error
          ? value.error
          : new Error("Upstream AI stream error");
      }

      buffered.push(value);

      if (value.type === "text-delta") {
        break;
      }
    }
  } catch (err) {
    await reader.cancel().catch(() => {});
    throw err;
  }

  return new ReadableStream<StreamPart>({
    start(controller) {
      for (const chunk of buffered) {
        controller.enqueue(chunk);
      }
    },
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) {
        controller.close();
        return;
      }
      controller.enqueue(value);
    },
    async cancel(reason) {
      await reader.cancel(reason);
    },
  });
}

/**
 * POST /api/recommend
 * Validates the student's questionnaire answers, builds the counseling prompt,
 * and streams GPT-4o recommendations back to the client.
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

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      { error: "recommendation service unavailable" },
      { status: 502 }
    );
  }

  try {
    const prompt = buildPrompt(parsed.data);

    const result = streamText({
      model: openai("gpt-4o"),
      prompt,
      maxOutputTokens: 1200,
    });

    const verifiedStream = await startVerifiedStream(result.stream);

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({ stream: verifiedStream }),
    });
  } catch {
    return NextResponse.json(
      { error: "recommendation service unavailable" },
      { status: 502 }
    );
  }
}
