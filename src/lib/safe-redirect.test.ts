import { describe, expect, it } from "vitest";

import { AUTH_ERROR_MESSAGES, authErrorMessage, safeRedirectPath } from "@/lib/safe-redirect";

describe("safeRedirectPath", () => {
  it("allows same-site paths", () => {
    expect(safeRedirectPath("/results")).toBe("/results");
    expect(safeRedirectPath("/sessions/0b4c2f6e-1a2b-4c3d-8e9f-001122334455")).toBe(
      "/sessions/0b4c2f6e-1a2b-4c3d-8e9f-001122334455"
    );
    expect(safeRedirectPath("/dashboard?tab=1")).toBe("/dashboard?tab=1");
  });

  it("rejects open redirects and malformed values", () => {
    for (const bad of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "\\\\evil.example",
      "javascript:alert(1)",
      "results",
      "",
      "/res\nults",
      "/res\u0000ults",
      "/" + "a".repeat(600),
      null,
      undefined,
      42,
    ]) {
      expect(safeRedirectPath(bad)).toBe("/dashboard");
    }
  });

  it("never redirects back into the auth routes", () => {
    for (const p of ["/auth", "/auth/callback", "/auth?error=x"]) {
      expect(safeRedirectPath(p)).toBe("/dashboard");
    }
    expect(safeRedirectPath("/authors")).toBe("/authors");
  });

  it("uses the given fallback", () => {
    expect(safeRedirectPath("//x", "/questionnaire")).toBe("/questionnaire");
  });
});

describe("authErrorMessage", () => {
  it("maps known codes to fixed messages", () => {
    expect(authErrorMessage("missing_code")).toBe(AUTH_ERROR_MESSAGES.missing_code);
    expect(authErrorMessage("access_denied")).toBe(AUTH_ERROR_MESSAGES.access_denied);
  });

  it("never echoes arbitrary text from the URL", () => {
    const injected = "Your account is locked. Call +1-555-0100 to restore it.";
    expect(authErrorMessage(injected)).toBe(AUTH_ERROR_MESSAGES.oauth);
    expect(authErrorMessage("%E0%A4%A")).toBe(AUTH_ERROR_MESSAGES.oauth);
  });

  it("returns null when there is no error", () => {
    expect(authErrorMessage(undefined)).toBeNull();
    expect(authErrorMessage("")).toBeNull();
  });
});
