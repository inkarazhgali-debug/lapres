import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AllAnswers } from "@/lib/schemas";

const mockStreamText = vi.fn();
const mockOpenai = vi.fn(() => "mock-gpt-4o-model");

vi.mock("ai", async () => {
  const actual = await vi.importActual<typeof import("ai")>("ai");
  return {
    ...actual,
    streamText: mockStreamText,
  };
});

vi.mock("@ai-sdk/openai", () => ({
  openai: mockOpenai,
}));

const VALID_ANSWERS: AllAnswers = {
  educationLevel: "Bachelor's",
  fieldOfStudy: "Computer Science",
  currentCountry: "France",
  graduationYear: 2026,
  spheresOfInterest: ["Technology"],
  dreamJob: "Software Architect",
  budgetTier: "$10–20k",
  languageSkills: [{ language: "English", proficiency: "Fluent" }],
  preferredRegions: ["Europe"],
  mustHaves: "English-taught",
  dealBreakers: "",
};

describe("POST /api/recommend", () => {
  const originalKey = process.env.OPENAI_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.OPENAI_API_KEY = "sk-test-server-only";
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = originalKey;
    }
  });

  it("returns 400 for malformed JSON", async () => {
    const { POST } = await import("./route");
    const req = new Request("http://localhost/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad-json",
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({
      error: "invalid answers payload",
    });
  });

  it("returns 400 when answers fail schema validation", async () => {
    const { POST } = await import("./route");
    const req = new Request("http://localhost/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ educationLevel: "Bachelor's" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({
      error: "invalid answers payload",
    });
  });

  it("returns 502 when OPENAI_API_KEY is missing", async () => {
    delete process.env.OPENAI_API_KEY;
    const { POST } = await import("./route");
    const req = new Request("http://localhost/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(VALID_ANSWERS),
    });

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await POST(req);
    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({
      error: "recommendation service unavailable",
      reason: "not_configured",
    });
    expect(mockStreamText).not.toHaveBeenCalled();
    expect(spy).toHaveBeenCalledWith("[recommend] OPENAI_API_KEY is not set for this deployment");
    spy.mockRestore();
  });

  it("logs and reports an OpenAI auth failure without leaking the key", async () => {
    // Shape of the AI SDK's APICallError for an OpenAI 401.
    const apiError = Object.assign(new Error("Incorrect API key provided: sk-proj-abc123SECRETxyz."), {
      name: "AI_APICallError",
      statusCode: 401,
      data: { error: { message: "Incorrect API key provided: sk-proj-abc123SECRETxyz.", type: "invalid_request_error", code: "invalid_api_key" } },
    });
    mockStreamText.mockReturnValue({
      stream: new ReadableStream({
        start(controller) {
          controller.enqueue({ type: "start" });
          controller.enqueue({ type: "error", error: apiError });
          controller.close();
        },
      }),
    });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    const { POST } = await import("./route");
    const res = await POST(
      new Request("http://localhost/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(VALID_ANSWERS),
      })
    );

    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({
      error: "recommendation service unavailable",
      reason: "upstream_auth",
    });
    expect(spy).toHaveBeenCalledWith(
      "[recommend] generation failed",
      expect.objectContaining({ reason: "upstream_auth", statusCode: 401, code: "invalid_api_key" })
    );
    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).not.toContain("SECRET");
    expect(logged).not.toContain("sk-test-server-only");
    expect(logged).not.toContain(VALID_ANSWERS.dreamJob || "\u0000");
    spy.mockRestore();
  });

  it("reports exhausted OpenAI quota as upstream_quota", async () => {
    const quota = Object.assign(new Error("You exceeded your current quota"), {
      name: "AI_APICallError",
      statusCode: 429,
      data: { error: { message: "You exceeded your current quota", type: "insufficient_quota", code: "insufficient_quota" } },
    });
    // The AI SDK wraps the last attempt in a RetryError after retries.
    mockStreamText.mockReturnValue({
      stream: new ReadableStream({
        start(controller) {
          controller.enqueue({ type: "error", error: Object.assign(new Error("Failed after 3 attempts"), { name: "AI_RetryError", lastError: quota }) });
          controller.close();
        },
      }),
    });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { POST } = await import("./route");
    const res = await POST(
      new Request("http://localhost/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(VALID_ANSWERS),
      })
    );
    await expect(res.json()).resolves.toMatchObject({ reason: "upstream_quota" });
    spy.mockRestore();
  });

  it("returns 502 when streamText fails or emits an upstream error", async () => {
    mockStreamText.mockReturnValue({
      stream: new ReadableStream({
        start(controller) {
          controller.enqueue({
            type: "error",
            error: new Error("OpenAI rate limit"),
          });
          controller.close();
        },
      }),
    });

    const { POST } = await import("./route");
    const req = new Request("http://localhost/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(VALID_ANSWERS),
    });

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await POST(req);
    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({
      error: "recommendation service unavailable",
      reason: "upstream_error",
    });
    spy.mockRestore();
  });

  it("calls gpt-4o with maxOutputTokens 1200 and streams response for valid answers", async () => {
    mockStreamText.mockReturnValue({
      stream: new ReadableStream({
        start(controller) {
          controller.enqueue({ type: "start" });
          controller.enqueue({ type: "text-start", id: "t1" });
          controller.enqueue({
            type: "text-delta",
            id: "t1",
            text: '{"narrative":"Great fit.","recommendations":[]}',
          });
          controller.enqueue({ type: "text-end", id: "t1" });
          controller.enqueue({
            type: "finish",
            finishReason: "stop",
            rawFinishReason: "stop",
            totalUsage: {
              inputTokens: 10,
              outputTokens: 20,
              totalTokens: 30,
              inputTokenDetails: {
                noCacheTokens: 10,
                cacheReadTokens: 0,
                cacheWriteTokens: 0,
              },
              outputTokenDetails: {
                textTokens: 20,
                reasoningTokens: 0,
              },
            },
          });
          controller.close();
        },
      }),
    });

    const { POST } = await import("./route");
    const req = new Request("http://localhost/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(VALID_ANSWERS),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/event-stream");
    expect(mockOpenai).toHaveBeenCalledWith("gpt-4o");
    expect(mockStreamText).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "mock-gpt-4o-model",
        maxOutputTokens: 1200,
        prompt: expect.stringContaining("Computer Science"),
      })
    );

    const bodyText = await res.text();
    expect(bodyText).toContain("Great fit.");
  });
});
