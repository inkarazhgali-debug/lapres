import { createGroq } from "@ai-sdk/groq";
import type { LanguageModel } from "ai";

/**
 * Recommendation model selection (server-side only). Groq is the only
 * provider: if GROQ_API_KEY is missing, nothing is selected and the route
 * reports `not_configured`. No other provider is ever used.
 *
 * Model: openai/gpt-oss-120b. Despite the "openai/" prefix this is an
 * open-weight model hosted and served by Groq; requests go to
 * api.groq.com only. It is a production model on GroqCloud available on the
 * free base plan (see https://console.groq.com/docs/models and
 * /docs/rate-limits) and is a reasoning model, so reasoning effort is set to
 * "low" to keep reasoning tokens within the free tier's per-minute budget.
 */
export const GROQ_MODEL_ID = "openai/gpt-oss-120b";

export interface RecommendationModel {
  provider: "groq";
  modelId: string;
  model: LanguageModel;
  /** Output token cap. Groq's reasoning tokens count toward it. */
  maxOutputTokens: number;
  providerOptions: Record<string, Record<string, string>>;
}

export function selectRecommendationModel(
  env: Record<string, string | undefined> = process.env
): RecommendationModel | null {
  const groqKey = env.GROQ_API_KEY?.trim();
  if (!groqKey) return null;

  return {
    provider: "groq",
    modelId: GROQ_MODEL_ID,
    model: createGroq({ apiKey: groqKey })(GROQ_MODEL_ID),
    maxOutputTokens: 2000,
    providerOptions: { groq: { reasoningEffort: "low" } },
  };
}
