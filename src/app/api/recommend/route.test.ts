// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AllAnswers } from "@/lib/schemas";
import { parseRecommendationResult, readUIMessageTextDeltas } from "@/lib/recommendation-stream";

const mockStreamText = vi.fn();
const mockCreateGroq = vi.fn((settings: { apiKey: string }) => {
  void settings;
  return (modelId: string) => ({ provider: "groq", modelId });
});

vi.mock("ai", async () => {
  const actual = await vi.importActual<typeof import("ai")>("ai");
  return { ...actual, streamText: mockStreamText };
});
vi.mock("@ai-sdk/groq", () => ({ createGroq: mockCreateGroq }));

const GROQ_TEST_KEY = "gsk_test0000ONLYFORTESTS0000";
const OPENAI_TEST_KEY = "sk-test-server-only";

const BIOENGINEERING: AllAnswers = {
  educationLevel: "Bachelor's",
  fieldOfStudy: "Bioengineering",
  currentCountry: "Kazakhstan",
  graduationYear: 2026,
  spheresOfInterest: ["Sciences", "Technology"],
  dreamJob: "Tissue engineering researcher",
  budgetTier: "$10–20k",
  languageSkills: [{ language: "English", proficiency: "Fluent" }],
  preferredRegions: ["Europe", "Asia"],
  mustHaves: "English-taught programme with lab research",
  dealBreakers: "",
};

// A model answer in the app's response schema, split across stream chunks.
const MODEL_ANSWER = JSON.stringify({
  narrative: "Your bioengineering background suits research-led programmes in regenerative medicine.",
  recommendations: [
    { country: "Netherlands", institution: "Eindhoven University of Technology", program: "MSc Biomedical Engineering", rationale: "Regenerative engineering research groups.", annualCost: "€2,600–€20,000" },
    { country: "Singapore", institution: "National University of Singapore", program: "MSc Biomedical Engineering", rationale: "Biomanufacturing industry cluster for placements.", annualCost: 45000 },
  ],
});

const USAGE = {
  inputTokens: 900, outputTokens: 700, totalTokens: 1600,
  inputTokenDetails: { noCacheTokens: 900, cacheReadTokens: 0, cacheWriteTokens: 0 },
  outputTokenDetails: { textTokens: 500, reasoningTokens: 200 },
};

/** A provider stream: optional reasoning first, then the answer in chunks. */
function providerStream(text: string, opts: { reasoning?: string; errorAfterText?: unknown } = {}) {
  return new ReadableStream({
    start(c) {
      c.enqueue({ type: "start" });
      if (opts.reasoning) {
        c.enqueue({ type: "reasoning-start", id: "r1" });
        c.enqueue({ type: "reasoning-delta", id: "r1", text: opts.reasoning });
        c.enqueue({ type: "reasoning-end", id: "r1" });
      }
      c.enqueue({ type: "text-start", id: "t1" });
      for (let i = 0; i < text.length; i += 37) {
        c.enqueue({ type: "text-delta", id: "t1", text: text.slice(i, i + 37) });
      }
      if (opts.errorAfterText) {
        c.enqueue({ type: "error", error: opts.errorAfterText });
        c.close();
        return;
      }
      c.enqueue({ type: "text-end", id: "t1" });
      c.enqueue({ type: "finish", finishReason: "stop", rawFinishReason: "stop", totalUsage: USAGE });
      c.close();
    },
  });
}

function errorStream(error: unknown) {
  return new ReadableStream({
    start(c) {
      c.enqueue({ type: "start" });
      c.enqueue({ type: "error", error });
      c.close();
    },
  });
}

const apiError = (statusCode: number, message: string, code?: string, type = "invalid_request_error") =>
  Object.assign(new Error(message), { name: "AI_APICallError", statusCode, data: { error: { message, type, code } } });

async function post(answers: unknown = BIOENGINEERING) {
  const { POST } = await import("./route");
  return POST(
    new Request("http://localhost/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof answers === "string" ? answers : JSON.stringify(answers),
    })
  );
}

/** Reads the route's SSE body with the browser's own reader. */
async function readText(res: Response) {
  let text = "";
  await readUIMessageTextDeltas(res.body!, (d) => (text += d));
  return text;
}

const saved = { groq: process.env.GROQ_API_KEY, openai: process.env.OPENAI_API_KEY };
let errorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  process.env.GROQ_API_KEY = GROQ_TEST_KEY;
  process.env.OPENAI_API_KEY = OPENAI_TEST_KEY;
  errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  for (const [name, value] of [["GROQ_API_KEY", saved.groq], ["OPENAI_API_KEY", saved.openai]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
  errorSpy.mockRestore();
});

describe("POST /api/recommend: input validation", () => {
  it("returns 400 for malformed JSON", async () => {
    const res = await post("{bad-json");
    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: "invalid answers payload" });
    expect(mockStreamText).not.toHaveBeenCalled();
  });

  it("returns 400 when answers fail schema validation", async () => {
    const res = await post({ educationLevel: "Bachelor's" });
    expect(res.status).toBe(400);
    expect(mockStreamText).not.toHaveBeenCalled();
  });
});

describe("POST /api/recommend: provider selection", () => {
  it("uses Groq gpt-oss-120b with free-tier-safe settings when GROQ_API_KEY is set", async () => {
    mockStreamText.mockReturnValue({ stream: providerStream(MODEL_ANSWER) });
    const res = await post();

    expect(res.status).toBe(200);
    expect(mockCreateGroq).toHaveBeenCalledWith({ apiKey: GROQ_TEST_KEY });
    expect(mockStreamText).toHaveBeenCalledWith(
      expect.objectContaining({
        model: { provider: "groq", modelId: "openai/gpt-oss-120b" },
        maxOutputTokens: 2000,
        maxRetries: 0,
        providerOptions: { groq: { reasoningEffort: "low" } },
      })
    );
  });

  it("replaces the SDK's default error logger, which would dump the prompt", async () => {
    mockStreamText.mockReturnValue({ stream: providerStream(MODEL_ANSWER) });
    await post();
    const { onError } = mockStreamText.mock.calls[0][0] as { onError?: (e: unknown) => void };
    expect(typeof onError).toBe("function");
    onError!({ error: Object.assign(new Error("x"), { requestBodyValues: { messages: [BIOENGINEERING.dreamJob] } }) });
    expect(JSON.stringify(errorSpy.mock.calls)).not.toContain(BIOENGINEERING.dreamJob);
  });

  it("returns 502 not_configured when GROQ_API_KEY is missing, even if an OpenAI key exists", async () => {
    delete process.env.GROQ_API_KEY; // OPENAI_API_KEY stays set
    const res = await post();
    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({ error: "recommendation service unavailable", reason: "not_configured" });
    expect(mockStreamText).not.toHaveBeenCalled();
    expect(mockCreateGroq).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith("[recommend] GROQ_API_KEY is not set for this deployment");
  });

  it("makes exactly one Groq call when it fails, with no second provider", async () => {
    mockStreamText.mockReturnValue({ stream: errorStream(apiError(503, "Service Unavailable")) });
    const res = await post();
    expect(res.status).toBe(502);
    expect(mockStreamText).toHaveBeenCalledTimes(1);
    expect(mockStreamText.mock.calls[0][0]).toMatchObject({ model: { provider: "groq" } });
  });
});

describe("POST /api/recommend: streaming and structured output", () => {
  it("streams a Bioengineering answer that the client parses and validates", async () => {
    mockStreamText.mockReturnValue({
      stream: providerStream(MODEL_ANSWER, { reasoning: "PRIVATE-REASONING: weigh lab access vs budget" }),
    });
    const res = await post();

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/event-stream");

    // The prompt carries the Bioengineering field guidance to the model.
    const { prompt } = mockStreamText.mock.calls[0][0] as { prompt: string };
    expect(prompt).toContain('Field guidance for "Bioengineering" (Life Sciences & Bioengineering)');
    expect(prompt).toContain("tissue engineering");
    expect(prompt).toContain("distinct from Biomedical Engineering, Biotechnology");

    const raw = await res.clone().text();
    expect(raw).not.toContain("PRIVATE-REASONING"); // reasoning never reaches the browser

    const parsed = parseRecommendationResult(await readText(res));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.recommendations).toHaveLength(2);
      expect(parsed.value.recommendations[0].institution).toBe("Eindhoven University of Technology");
      expect(parsed.value.recommendations[1].annualCost).toBe("45000"); // number normalised by Zod
    }
  });

  it("keeps the field guidance for other disciplines (Computational Biology, interdisciplinary)", async () => {
    mockStreamText.mockReturnValue({ stream: providerStream(MODEL_ANSWER) });
    await post({ ...BIOENGINEERING, fieldOfStudy: "Computational Biology" });
    mockStreamText.mockReturnValue({ stream: providerStream(MODEL_ANSWER) });
    await post({ ...BIOENGINEERING, fieldOfStudy: "Neuroengineering" });

    const prompts = mockStreamText.mock.calls.map((c) => (c[0] as { prompt: string }).prompt);
    expect(prompts[0]).toContain("distinct from Bioinformatics");
    expect(prompts[1]).toContain("combining Neuroscience and Biomedical Engineering");
  });

  it("flags provider output that isn't valid recommendation JSON", async () => {
    mockStreamText.mockReturnValue({ stream: providerStream("Sorry, I can't help with that.") });
    const notJson = parseRecommendationResult(await readText(await post()));
    expect(notJson.ok).toBe(false);

    mockStreamText.mockReturnValue({ stream: providerStream('{"narrative":"Hi","recommendations":[]}') });
    const emptyList = parseRecommendationResult(await readText(await post()));
    expect(emptyList.ok).toBe(false);

    mockStreamText.mockReturnValue({
      stream: providerStream('{"narrative":"Hi","recommendations":[{"country":"Japan","institution":"Kyoto University"}]}'),
    });
    const missingFields = parseRecommendationResult(await readText(await post()));
    expect(missingFields.ok).toBe(false);
  });

  it("logs a failure after streaming starts and sends the browser a fixed error", async () => {
    mockStreamText.mockReturnValue({
      stream: providerStream('{"narrative":"Partial', { errorAfterText: apiError(500, "Internal error") }),
    });
    const res = await post();
    expect(res.status).toBe(200); // headers already sent
    await expect(readText(res)).rejects.toThrow("recommendation stream interrupted");
    expect(errorSpy).toHaveBeenCalledWith(
      "[recommend] stream failed after start",
      expect.objectContaining({ provider: "groq", model: "openai/gpt-oss-120b", statusCode: 500 })
    );
  });
});

describe("POST /api/recommend: provider errors", () => {
  it.each([
    ["authentication failure", apiError(401, `Invalid API Key: ${GROQ_TEST_KEY}`, "invalid_api_key"), "upstream_auth"],
    ["per-minute rate limit", apiError(429, "Rate limit reached for model `openai/gpt-oss-120b` on tokens per minute (TPM): Limit 8000, Used 7900. Please try again in 12s.", "rate_limit_exceeded", "tokens"), "upstream_rate_limit"],
    ["daily free-tier quota", apiError(429, "Rate limit reached for model `openai/gpt-oss-120b` on tokens per day (TPD): Limit 200000, Used 199500.", "rate_limit_exceeded", "tokens"), "upstream_quota"],
    ["unknown or retired model", apiError(404, "The model `x` does not exist", "model_not_found"), "upstream_model"],
    ["request too large", apiError(413, "Request too large for model"), "upstream_bad_request"],
  ])("maps %s to %s", async (_label, error, reason) => {
    mockStreamText.mockReturnValue({ stream: errorStream(error) });
    const res = await post();
    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({ error: "recommendation service unavailable", reason });
    expect(errorSpy).toHaveBeenCalledWith(
      "[recommend] generation failed",
      expect.objectContaining({ provider: "groq", model: "openai/gpt-oss-120b", reason })
    );
  });

  it("never logs API keys, prompts or the student's answers", async () => {
    mockStreamText.mockReturnValue({
      stream: errorStream(apiError(401, `Invalid API Key: ${GROQ_TEST_KEY} (Bearer ${GROQ_TEST_KEY})`, "invalid_api_key")),
    });
    await post();
    const logged = JSON.stringify(errorSpy.mock.calls);
    expect(logged).not.toContain(GROQ_TEST_KEY);
    expect(logged).not.toContain("ONLYFORTESTS");
    expect(logged).not.toContain(OPENAI_TEST_KEY);
    expect(logged).not.toContain(BIOENGINEERING.dreamJob);
    expect(logged).not.toContain("Field guidance");
    expect(logged).toContain("gsk_[redacted]");
  });
});
