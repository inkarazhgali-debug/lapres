// @vitest-environment node
import { describe, expect, it } from "vitest";

import * as aiProvider from "./ai-provider";
import { GROQ_MODEL_ID, selectRecommendationModel } from "./ai-provider";

describe("selectRecommendationModel (Groq only)", () => {
  it("selects Groq openai/gpt-oss-120b when GROQ_API_KEY is present", () => {
    const selected = selectRecommendationModel({ GROQ_API_KEY: "gsk_x" });
    expect(selected?.provider).toBe("groq");
    expect(selected?.modelId).toBe("openai/gpt-oss-120b");
    expect(GROQ_MODEL_ID).toBe("openai/gpt-oss-120b");
    // The real @ai-sdk/groq model object targets Groq with that model id.
    const model = selected?.model as { provider: string; modelId: string };
    expect(model.provider).toMatch(/^groq/);
    expect(model.modelId).toBe("openai/gpt-oss-120b");
    expect(selected?.providerOptions).toEqual({ groq: { reasoningEffort: "low" } });
  });

  it("still selects Groq (never OpenAI) when both keys are present", () => {
    const selected = selectRecommendationModel({ GROQ_API_KEY: "gsk_x", OPENAI_API_KEY: "sk-x" });
    expect(selected?.provider).toBe("groq");
    expect((selected?.model as { provider: string }).provider).toMatch(/^groq/);
  });

  it("returns null (not_configured) when GROQ_API_KEY is missing or blank", () => {
    expect(selectRecommendationModel({})).toBeNull();
    expect(selectRecommendationModel({ GROQ_API_KEY: "   " })).toBeNull();
  });

  it("returns null when only an OpenAI key is present", () => {
    expect(selectRecommendationModel({ OPENAI_API_KEY: "sk-x" })).toBeNull();
  });

  it("exposes no OpenAI model or fallback", () => {
    expect(Object.keys(aiProvider).sort()).toEqual(["GROQ_MODEL_ID", "selectRecommendationModel"]);
  });
});
