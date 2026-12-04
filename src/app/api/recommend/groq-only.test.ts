// @vitest-environment node
/**
 * Network-level proof that recommendations only ever go to Groq.
 * Uses the real route, the real AI SDK and the real @ai-sdk/groq provider;
 * only global fetch is replaced, to record every URL and return Groq-style
 * error responses. An OpenAI key is set throughout to prove it's ignored.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AllAnswers } from "@/lib/schemas";

const ANSWERS: AllAnswers = {
  educationLevel: "Bachelor's",
  fieldOfStudy: "Bioengineering",
  currentCountry: "Kazakhstan",
  graduationYear: 2026,
  spheresOfInterest: ["Sciences"],
  dreamJob: "",
  budgetTier: "$10–20k",
  languageSkills: [],
  preferredRegions: ["Europe"],
  mustHaves: "",
  dealBreakers: "",
};

const urls: string[] = [];
let respond: () => Response;

const groqError = (status: number, message: string, code?: string, type = "invalid_request_error") => () =>
  new Response(JSON.stringify({ error: { message, type, ...(code && { code }) } }), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const saved = { groq: process.env.GROQ_API_KEY, openai: process.env.OPENAI_API_KEY };

beforeEach(() => {
  urls.length = 0;
  process.env.GROQ_API_KEY = "gsk_test0000ONLYFORTESTS0000";
  process.env.OPENAI_API_KEY = "sk-test-openai-must-never-be-used";
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
    urls.push(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    return respond();
  }));
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  for (const [name, value] of [["GROQ_API_KEY", saved.groq], ["OPENAI_API_KEY", saved.openai]] as const) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

async function post() {
  const { POST } = await import("./route");
  return POST(
    new Request("http://localhost/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ANSWERS),
    })
  );
}

describe("recommendations are Groq-only at the network level", () => {
  it.each([
    ["authentication failure", groqError(401, "Invalid API Key", "invalid_api_key"), "upstream_auth"],
    ["daily quota exhausted", groqError(429, "Rate limit reached for model `openai/gpt-oss-120b` on tokens per day (TPD): Limit 200000, Used 200000.", "rate_limit_exceeded", "tokens"), "upstream_quota"],
    ["per-minute rate limit", groqError(429, "Rate limit reached for model `openai/gpt-oss-120b` on tokens per minute (TPM).", "rate_limit_exceeded", "tokens"), "upstream_rate_limit"],
    ["model unavailable", groqError(404, "The model `openai/gpt-oss-120b` does not exist or you do not have access to it.", "model_not_found"), "upstream_model"],
    ["server error", groqError(503, "Service Unavailable", undefined, "server_error"), "upstream_unavailable"],
  ])("%s: one request to api.groq.com, none to OpenAI", async (_label, response, reason) => {
    respond = response;
    const res = await post();

    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({ error: "recommendation service unavailable", reason });
    expect(urls).toEqual(["https://api.groq.com/openai/v1/chat/completions"]);
    expect(urls.some((u) => u.includes("api.openai.com"))).toBe(false);
  });

  it("makes no network request at all when GROQ_API_KEY is missing, even with an OpenAI key", async () => {
    delete process.env.GROQ_API_KEY;
    respond = groqError(500, "should not be called");
    const res = await post();

    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toMatchObject({ reason: "not_configured" });
    expect(urls).toEqual([]);
  });
});
