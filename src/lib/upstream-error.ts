/**
 * Safe, structured description of a failure calling the AI provider.
 *
 * `reason` is a short fixed code that may be returned to the browser; the
 * other fields are for server logs only. Key-like strings are redacted from
 * the message (OpenAI's 401 text echoes part of the key), and request
 * bodies, prompts and answers are never included.
 */
export type UpstreamReason =
  | "not_configured"
  | "upstream_auth"
  | "upstream_quota"
  | "upstream_rate_limit"
  | "upstream_model"
  | "upstream_bad_request"
  | "upstream_timeout"
  | "upstream_unavailable"
  | "upstream_error";

export interface UpstreamErrorInfo {
  reason: UpstreamReason;
  name: string;
  statusCode?: number;
  code?: string;
  type?: string;
  message: string;
}

const MAX_MESSAGE = 300;

export function redactSecrets(text: string): string {
  return text
    .replace(/\bsk-[A-Za-z0-9_\-*.]{3,}/g, "sk-[redacted]")
    .replace(/\bgsk_[A-Za-z0-9_\-*.]{3,}/g, "gsk_[redacted]")
    .replace(/\bBearer\s+[A-Za-z0-9_\-.]+/gi, "Bearer [redacted]")
    .slice(0, MAX_MESSAGE);
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

/** Pulls { code, type, message } out of an OpenAI-style error body. */
function providerError(err: Record<string, unknown>): { code?: string; type?: string; message?: string } {
  const data = err.data as { error?: Record<string, unknown> } | undefined;
  let body = data?.error;
  if (!body && typeof err.responseBody === "string") {
    try {
      body = (JSON.parse(err.responseBody) as { error?: Record<string, unknown> }).error;
    } catch {
      // Not JSON; ignore.
    }
  }
  return { code: str(body?.code), type: str(body?.type), message: str(body?.message) };
}

export function describeUpstreamError(error: unknown): UpstreamErrorInfo {
  const err = (typeof error === "object" && error !== null ? error : {}) as Record<string, unknown>;
  // AI SDK wraps failures after retries in RetryError; use the last attempt.
  const inner =
    err.lastError && typeof err.lastError === "object"
      ? (err.lastError as Record<string, unknown>)
      : err;

  const name = str(inner.name) ?? str(err.name) ?? "Error";
  const statusCode = typeof inner.statusCode === "number" ? inner.statusCode : undefined;
  const p = providerError(inner);
  const rawMessage = p.message ?? str(inner.message) ?? str(err.message) ?? String(error);

  let reason: UpstreamReason = "upstream_error";
  if (statusCode === 401 || statusCode === 403 || p.code === "invalid_api_key") reason = "upstream_auth";
  else if (p.code === "insufficient_quota" || p.type === "insufficient_quota") reason = "upstream_quota";
  // Groq reports free-tier daily caps as a 429 naming the per-day limit
  // (tokens or requests per day); that won't clear in a minute like RPM/TPM.
  else if (statusCode === 429 && /per day|\b(TPD|RPD)\b/i.test(rawMessage)) reason = "upstream_quota";
  else if (statusCode === 429) reason = "upstream_rate_limit";
  else if (statusCode === 404 || p.code === "model_not_found" || p.code === "model_decommissioned") reason = "upstream_model";
  else if (statusCode === 400 || statusCode === 413 || statusCode === 422) reason = "upstream_bad_request";
  else if (name === "AbortError" || name === "TimeoutError" || /timed? ?out/i.test(rawMessage)) reason = "upstream_timeout";
  else if (statusCode !== undefined && statusCode >= 500) reason = "upstream_unavailable";

  return {
    reason,
    name,
    ...(statusCode !== undefined && { statusCode }),
    ...(p.code && { code: p.code }),
    ...(p.type && { type: p.type }),
    message: redactSecrets(rawMessage),
  };
}
