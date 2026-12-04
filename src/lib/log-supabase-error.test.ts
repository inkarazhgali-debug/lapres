import { afterEach, describe, expect, it, vi } from "vitest";

import { logSupabaseError } from "./log-supabase-error";

afterEach(() => vi.restoreAllMocks());

describe("logSupabaseError", () => {
  it("logs only the operation, code and message", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logSupabaseError("dashboard.loadProfile", {
      code: "42501",
      message: "permission denied for table profiles",
      // Fields that may carry row data or secrets must never be logged.
      details: "Key (user_id)=(3f0c…) is not present",
      hint: "user@example.com",
      access_token: "eyJ.secret.token",
    } as never);

    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith("[supabase] dashboard.loadProfile failed", {
      code: "42501",
      message: "permission denied for table profiles",
    });
    const logged = JSON.stringify(spy.mock.calls);
    expect(logged).not.toContain("user@example.com");
    expect(logged).not.toContain("eyJ.secret.token");
    expect(logged).not.toContain("Key (user_id)");
  });

  it("truncates long messages and tolerates missing fields", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    logSupabaseError("op", { message: "x".repeat(1000) });
    logSupabaseError("op", {});
    const [, first] = spy.mock.calls[0] as [string, { code: string; message: string }];
    expect(first.code).toBe("unknown");
    expect(first.message).toHaveLength(300);
    expect(spy.mock.calls[1][1]).toEqual({ code: "unknown", message: "unknown" });
  });
});
