import { createUIMessageStreamResponse, streamText, toUIMessageStream } from "ai";
import { NextResponse } from "next/server";

import { selectRecommendationModel } from "@/lib/ai-provider";
import { startVerifiedStream } from "@/lib/ai-stream";
import { ASK_DAILY_LIMIT, askRequestSchema, buildAskSystemPrompt, trimHistory, type AskContext } from "@/lib/ask";
import { COUNTRIES } from "@/lib/data/countries";
import { getOpportunity } from "@/lib/data/opportunities";
import { resolveInstitution } from "@/lib/institutions/resolve";
import { logSupabaseError } from "@/lib/log-supabase-error";
import { recommendationResultSchema } from "@/lib/recommendation-stream";
import { recommendationSnapshotSchema } from "@/lib/saved-items";
import { allAnswersSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";
import { describeUpstreamError } from "@/lib/upstream-error";

export const maxDuration = 60;

const COUNTRY_SET = new Set<string>(COUNTRIES);

function json(status: number, body: Record<string, unknown>, headers: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

/**
 * POST /api/ask: one turn of the Ask study guidance assistant (Groq only).
 *
 * Order matters: validate, authenticate, check Groq is configured, then
 * consume one message from the student's daily allowance (atomic, in the
 * database) before any model call. Context is loaded server-side with the
 * student's own credentials, so the browser can't inject someone else's data.
 * Message contents are never stored or logged.
 */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(400, { error: "invalid request", reason: "invalid_request" });
  }
  const parsed = askRequestSchema.safeParse(body);
  if (!parsed.success) return json(400, { error: "invalid request", reason: "invalid_request" });

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return json(401, { error: "unauthorized", reason: "unauthorized" });

  const selected = selectRecommendationModel();
  if (!selected) {
    console.error("[ask] GROQ_API_KEY is not set for this deployment");
    return json(502, { error: "assistant unavailable", reason: "not_configured" });
  }

  const { data: usageRows, error: usageError } = await supabase.rpc("consume_assistant_message");
  if (usageError) {
    // Without a working limit we don't call the model at all.
    logSupabaseError("ask.consumeUsage", usageError);
    return json(503, { error: "assistant unavailable", reason: "usage_unavailable" });
  }
  const usage = (Array.isArray(usageRows) ? usageRows[0] : usageRows) as
    | { allowed: boolean; used: number; remaining: number }
    | undefined;
  if (!usage?.allowed) {
    return json(429, { error: "daily limit reached", reason: "daily_limit", remaining: 0, limit: ASK_DAILY_LIMIT });
  }
  const remainingHeader = { "X-Ask-Remaining": String(usage.remaining) };

  const context = await loadContext(supabase, user.id, parsed.data.context?.university, parsed.data.context?.opportunity);
  const where = { provider: selected.provider, model: selected.modelId };

  try {
    const result = streamText({
      model: selected.model,
      system: buildAskSystemPrompt(context),
      messages: trimHistory(parsed.data.messages),
      maxOutputTokens: 900,
      providerOptions: selected.providerOptions,
      maxRetries: 0,
      // Replaces the SDK's default logger, which would print the request body.
      onError: () => {},
    });

    const verified = await startVerifiedStream(result.stream);
    return createUIMessageStreamResponse({
      headers: { "Cache-Control": "no-store", ...remainingHeader },
      stream: toUIMessageStream({
        stream: verified,
        sendReasoning: false,
        onError: (error) => {
          console.error("[ask] stream failed after start", { ...where, ...describeUpstreamError(error) });
          return "assistant stream interrupted";
        },
      }),
    });
  } catch (error) {
    const info = describeUpstreamError(error);
    console.error("[ask] generation failed", { ...where, ...info });
    return json(502, { error: "assistant unavailable", reason: info.reason, remaining: usage.remaining }, remainingHeader);
  }
}

type Supabase = ReturnType<typeof createClient>;

/** Loads the student's own context. Failures only reduce context, never block. */
async function loadContext(
  supabase: Supabase,
  userId: string,
  university: { name: string; country: string } | undefined,
  opportunitySlug?: string
): Promise<AskContext> {
  const exploring = university && COUNTRY_SET.has(university.country) ? university : undefined;

  const [profile, saved, session, record] = await Promise.all([
    supabase.from("profiles").select("answers").eq("user_id", userId).maybeSingle(),
    supabase
      .from("saved_items")
      .select("snapshot")
      .eq("user_id", userId)
      .eq("kind", "recommendation")
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("sessions")
      .select("recommendations")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    exploring ? resolveInstitution(exploring.name, exploring.country).catch(() => null) : Promise.resolve(null),
  ]);

  if (profile.error) logSupabaseError("ask.loadProfile", profile.error);
  if (saved.error) logSupabaseError("ask.loadMyList", saved.error);
  if (session.error) logSupabaseError("ask.loadSession", session.error);

  const answers = allAnswersSchema.safeParse(profile.data?.answers);
  const recs = recommendationResultSchema.shape.recommendations.safeParse(session.data?.recommendations);

  return {
    answers: answers.success ? answers.data : null,
    saved: (saved.data ?? []).flatMap((row) => {
      const s = recommendationSnapshotSchema.safeParse(row.snapshot);
      return s.success ? [{ institution: s.data.recommendation.institution, program: s.data.recommendation.program, country: s.data.recommendation.country }] : [];
    }),
    latestRecommendations: recs.success
      ? recs.data.slice(0, 5).map((r) => ({ institution: r.institution, program: r.program, country: r.country, rationale: r.rationale }))
      : [],
    university: exploring ? { ...exploring, record } : null,
    // From the curated catalogue only; unknown slugs are ignored.
    opportunity: opportunitySlug ? getOpportunity(opportunitySlug) ?? null : null,
  };
}
