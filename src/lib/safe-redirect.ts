/**
 * Returns `value` if it is a safe same-site path to redirect to after
 * sign-in, otherwise `fallback`. Prevents open redirects: only absolute
 * paths on this site are allowed (no scheme, no protocol-relative "//",
 * no backslashes, no control characters), and auth routes are excluded so a
 * redirect can never loop back to the sign-in page.
 */
export function safeRedirectPath(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) {
    return fallback;
  }
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    if (ch === "\\" || code < 0x20 || code === 0x7f) return fallback;
  }
  if (value === "/auth" || value.startsWith("/auth/") || value.startsWith("/auth?")) {
    return fallback;
  }
  return value;
}

/** Fixed, user-facing messages for the error codes the auth flow can produce. */
export const AUTH_ERROR_MESSAGES: Record<string, string> = {
  missing_code: "That sign-in link is incomplete. Please try signing in again.",
  oauth: "We couldn't complete sign-in. Please try again.",
  access_denied: "Sign-in was cancelled.",
};

/**
 * Maps an `?error=` code from the URL to a fixed message. Unknown values get a
 * generic message, so arbitrary text from a URL is never shown to the user.
 */
export function authErrorMessage(code: unknown): string | null {
  if (typeof code !== "string" || code.length === 0) return null;
  return AUTH_ERROR_MESSAGES[code] ?? AUTH_ERROR_MESSAGES.oauth;
}
