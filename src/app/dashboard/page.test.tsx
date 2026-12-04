import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

type Result = { data: unknown; error: { code?: string; message?: string } | null };

let user: Record<string, unknown> | null;
let profileResult: Result;
let sessionsResult: Result;

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => (table === "profiles" ? profileResult : sessionsResult),
          order: async () => (table === "sessions" ? sessionsResult : profileResult),
        }),
      }),
    }),
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`REDIRECT:${path}`);
  },
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/lib/actions", () => ({ clearAnswers: vi.fn() }));

/** A Google OAuth user as Supabase returns it: name lives in user_metadata. */
const googleUser = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "ada@example.com",
  app_metadata: { provider: "google", providers: ["google"] },
  user_metadata: {
    full_name: "Ada Lovelace",
    name: "Ada Lovelace",
    avatar_url: "https://lh3.googleusercontent.com/a/x",
    email_verified: true,
  },
};

async function renderDashboard() {
  const { default: DashboardPage } = await import("./page");
  return renderToStaticMarkup(await DashboardPage());
}

let errorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  user = googleUser;
  profileResult = { data: null, error: null };
  sessionsResult = { data: [], error: null };
  errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

describe("DashboardPage", () => {
  it("renders for a Google OAuth user with no profile row yet", async () => {
    const html = await renderDashboard();
    expect(html).toContain("Welcome, Ada Lovelace");
    expect(html).not.toContain("Bonjour");
    expect(html).toContain("Begin your assessment");
    expect(html).toContain("No sessions yet");
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("renders for a Google user whose profile row has null answers", async () => {
    profileResult = { data: { answers: null }, error: null };
    const html = await renderDashboard();
    expect(html).toContain("Begin your assessment");
  });

  it("falls back to the email when OAuth metadata has no name", async () => {
    user = { ...googleUser, user_metadata: {} };
    const html = await renderDashboard();
    expect(html).toContain("Welcome, ada@example.com");
  });

  it("logs the profile query error server-side and throws a generic error", async () => {
    profileResult = {
      data: null,
      error: { code: "42501", message: "permission denied for table profiles" },
    };
    await expect(renderDashboard()).rejects.toThrow("Failed to load profile.");
    expect(errorSpy).toHaveBeenCalledWith("[supabase] dashboard.loadProfile failed", {
      code: "42501",
      message: "permission denied for table profiles",
    });
  });

  it("logs the sessions query error server-side and throws a generic error", async () => {
    sessionsResult = {
      data: null,
      error: { code: "PGRST205", message: "Could not find the table 'public.sessions'" },
    };
    await expect(renderDashboard()).rejects.toThrow("Failed to load sessions.");
    expect(errorSpy).toHaveBeenCalledWith("[supabase] dashboard.loadSessions failed", {
      code: "PGRST205",
      message: "Could not find the table 'public.sessions'",
    });
  });

  it("never logs the user's id or email", async () => {
    profileResult = { data: null, error: { code: "42501", message: "permission denied" } };
    await expect(renderDashboard()).rejects.toThrow();
    const logged = JSON.stringify(errorSpy.mock.calls);
    expect(logged).not.toContain(googleUser.id);
    expect(logged).not.toContain(googleUser.email);
  });

  it("redirects signed-out requests to /auth", async () => {
    user = null;
    await expect(renderDashboard()).rejects.toThrow("REDIRECT:/auth");
  });
});
