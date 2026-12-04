// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockExchange = vi.fn();
const mockVerifyOtp = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: { exchangeCodeForSession: mockExchange, verifyOtp: mockVerifyOtp },
  })),
}));

vi.mock("next/headers", () => ({
  cookies: () => ({ getAll: () => [], set: vi.fn() }),
}));

const ORIGIN = "https://lapres.vercel.app";

async function callback(query: string) {
  const { GET } = await import("./callback/route");
  return GET(new NextRequest(`${ORIGIN}/auth/callback${query}`));
}

async function confirm(query: string) {
  const { GET } = await import("./confirm/route");
  return GET(new NextRequest(`${ORIGIN}/auth/confirm${query}`));
}

beforeEach(() => {
  mockExchange.mockReset();
  mockVerifyOtp.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("GET /auth/callback", () => {
  it("redirects to the validated next path after a successful exchange", async () => {
    mockExchange.mockResolvedValue({ error: null });
    const res = await callback("?code=abc&next=%2Fquestionnaire");
    expect(mockExchange).toHaveBeenCalledWith("abc");
    expect(res.headers.get("location")).toBe(`${ORIGIN}/questionnaire`);
  });

  it("reports a missing PKCE verifier (link opened in another browser)", async () => {
    mockExchange.mockResolvedValue({
      error: { code: "pkce_code_verifier_not_found", name: "AuthPKCECodeVerifierMissingError", message: "x" },
    });
    const res = await callback("?code=abc&next=%2Fdashboard");
    expect(res.headers.get("location")).toBe(`${ORIGIN}/auth?error=verifier_missing`);
  });

  it("maps other exchange failures to the generic oauth error", async () => {
    mockExchange.mockResolvedValue({ error: { code: "bad_code", message: "x" } });
    const res = await callback("?code=abc");
    expect(res.headers.get("location")).toBe(`${ORIGIN}/auth?error=oauth`);
  });

  it("maps an expired email link to link_expired", async () => {
    const res = await callback("?error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid");
    expect(res.headers.get("location")).toBe(`${ORIGIN}/auth?error=link_expired`);
    expect(mockExchange).not.toHaveBeenCalled();
  });
});

describe("GET /auth/confirm", () => {
  it("verifies the token hash and redirects to next", async () => {
    mockVerifyOtp.mockResolvedValue({ error: null });
    const res = await confirm("?token_hash=th123&type=email&next=%2Fdashboard");
    expect(mockVerifyOtp).toHaveBeenCalledWith({ type: "email", token_hash: "th123" });
    expect(res.headers.get("location")).toBe(`${ORIGIN}/dashboard`);
  });

  it("never redirects off-site", async () => {
    mockVerifyOtp.mockResolvedValue({ error: null });
    const res = await confirm("?token_hash=th123&type=signup&next=%2F%2Fevil.example");
    expect(res.headers.get("location")).toBe(`${ORIGIN}/dashboard`);
  });

  it("rejects missing tokens and non-signup types without calling Supabase", async () => {
    for (const q of ["?type=email", "?token_hash=th123", "?token_hash=th123&type=recovery"]) {
      const res = await confirm(q);
      expect(res.headers.get("location")).toBe(`${ORIGIN}/auth?error=confirm_failed`);
    }
    expect(mockVerifyOtp).not.toHaveBeenCalled();
  });

  it("reports a failed verification", async () => {
    mockVerifyOtp.mockResolvedValue({ error: { code: "otp_expired", message: "x" } });
    const res = await confirm("?token_hash=th123&type=email");
    expect(res.headers.get("location")).toBe(`${ORIGIN}/auth?error=confirm_failed`);
  });
});
