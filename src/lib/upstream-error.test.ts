import { describe, expect, it } from "vitest";

import { describeUpstreamError, redactSecrets } from "./upstream-error";

const apiError = (statusCode: number, code?: string, type?: string, message = "boom") =>
  Object.assign(new Error(message), {
    name: "AI_APICallError",
    statusCode,
    data: { error: { message, code, type } },
  });

describe("describeUpstreamError", () => {
  it.each([
    [apiError(401, "invalid_api_key"), "upstream_auth"],
    [apiError(403, undefined, undefined, "Project does not have access"), "upstream_auth"],
    [apiError(429, "insufficient_quota", "insufficient_quota"), "upstream_quota"],
    [apiError(429, "rate_limit_exceeded"), "upstream_rate_limit"],
    [apiError(404, "model_not_found"), "upstream_model"],
    [apiError(400, "invalid_value"), "upstream_bad_request"],
    [apiError(503), "upstream_unavailable"],
    [Object.assign(new Error("The operation timed out"), { name: "TimeoutError" }), "upstream_timeout"],
    [new TypeError("fetch failed"), "upstream_error"],
  ])("classifies %o as %s", (error, reason) => {
    expect(describeUpstreamError(error).reason).toBe(reason);
  });

  it("unwraps the AI SDK RetryError to the last attempt", () => {
    const info = describeUpstreamError(
      Object.assign(new Error("Failed after 3 attempts"), {
        name: "AI_RetryError",
        lastError: apiError(429, "insufficient_quota", "insufficient_quota", "You exceeded your current quota"),
      })
    );
    expect(info).toMatchObject({ reason: "upstream_quota", statusCode: 429, code: "insufficient_quota" });
    expect(info.message).toBe("You exceeded your current quota");
  });

  it("reads the code from a raw JSON response body when data is absent", () => {
    const err = Object.assign(new Error("x"), {
      statusCode: 404,
      responseBody: JSON.stringify({ error: { code: "model_not_found", message: "The model `gpt-4o` does not exist" } }),
    });
    expect(describeUpstreamError(err)).toMatchObject({ reason: "upstream_model", code: "model_not_found" });
  });
});

describe("redactSecrets", () => {
  it("removes Groq keys", () => {
    expect(redactSecrets("Invalid API Key: gsk_AbCdEf123456")).toBe("Invalid API Key: gsk_[redacted]");
  });

  it("removes API keys and bearer tokens and caps the length", () => {
    const out = redactSecrets(
      "Incorrect API key provided: sk-proj-AbC123****wxyz. Authorization: Bearer eyJhbGciOi.payload.sig " + "x".repeat(500)
    );
    expect(out).not.toMatch(/AbC123|wxyz|eyJhbGciOi/);
    expect(out).toContain("sk-[redacted]");
    expect(out).toContain("Bearer [redacted]");
    expect(out.length).toBeLessThanOrEqual(300);
  });
});
