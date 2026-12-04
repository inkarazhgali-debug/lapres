import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

type Result = { data: unknown; error: { code?: string; message?: string } | null };

let user: Record<string, unknown> | null;
let profileResult: Result;
let sessionsResult: Result;

let savedResult: Result;

/** Chainable stand-in for a Supabase query; awaiting it yields the table's result. */
function query(table: string) {
  const result = () =>
    table === "profiles" ? profileResult : table === "sessions" ? sessionsResult : savedResult;
  const builder: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in", "order", "limit"]) builder[m] = () => builder;
  builder.maybeSingle = async () => result();
  builder.then = (resolve: (r: Result) => unknown, reject: (e: unknown) => unknown) =>
    Promise.resolve(result()).then(resolve, reject);
  return builder;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    from: (table: string) => query(table),
  }),
}));

vi.mock("@/lib/saved-actions", () => ({ saveRecommendation: vi.fn(), removeSavedRecommendation: vi.fn() }));

/** Photo lookups: KU Leuven has a photo; "Broken" fails; others have none. */
const resolveCalls: string[] = [];
vi.mock("@/lib/institutions/resolve", () => ({
  resolveInstitution: async (institution: string) => {
    resolveCalls.push(institution);
    if (institution === "Broken University") throw new Error("network down");
    if (institution !== "KU Leuven") return null;
    return {
      name: "Katholieke Universiteit Leuven",
      image: {
        src: "https://upload.wikimedia.org/leuven-library.jpg",
        width: 1200,
        height: 800,
        pageUrl: "https://commons.wikimedia.org/wiki/File:Leuven-University-Library.jpg",
        author: "Library Photographer",
        licence: "CC BY-SA 4.0",
        subject: "institution",
        caption: null,
      },
    };
  },
}));

function savedRow(institution: string, index: number) {
  const sessionId = "11111111-1111-4111-8111-111111111111";
  return {
    ref: `session:${sessionId}:${index}`,
    created_at: "2026-12-01T00:00:00Z",
    snapshot: { sessionId, index, recommendation: { country: "Belgium", institution, program: "Programme", rationale: "r", annualCost: "x" } },
  };
}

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

// The first import of the page is slow under a busy parallel run; load it
// once up front so tests measure behaviour, not imports.
beforeAll(async () => {
  await import("./page");
}, 30000);

async function renderDashboard() {
  const { default: DashboardPage } = await import("./page");
  return renderToStaticMarkup(await DashboardPage());
}

let errorSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  user = googleUser;
  profileResult = { data: null, error: null };
  sessionsResult = { data: [], error: null };
  savedResult = { data: [], error: null };
  errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

describe("DashboardPage", () => {
  it("renders for a Google OAuth user with no profile row yet", async () => {
    const html = await renderDashboard();
    expect(html).toContain("Welcome, Ada Lovelace");
    expect(html).not.toContain("Bonjour");
    expect(html).toContain("Begin your assessment");
    expect(html).toContain("Your past sessions will appear here");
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

  it("shows saved recommendations in My List, linking to their detail pages", async () => {
    savedResult = {
      data: [
        {
          ref: "session:11111111-1111-4111-8111-111111111111:2",
          created_at: "2026-12-01T00:00:00Z",
          snapshot: {
            sessionId: "11111111-1111-4111-8111-111111111111",
            index: 2,
            recommendation: { country: "Belgium", institution: "KU Leuven", program: "Master of Bioscience Engineering", rationale: "r", annualCost: "x" },
          },
        },
        // Malformed snapshots are skipped, never crash the dashboard.
        { ref: "session:bad", created_at: "2026-12-01T00:00:00Z", snapshot: { nope: true } },
      ],
      error: null,
    };
    const html = await renderDashboard();
    expect(html).toContain("My List");
    expect(html).toContain("KU Leuven");
    expect(html).toContain('href="/sessions/11111111-1111-4111-8111-111111111111/recommendations/2"');
  });

  it("shows a saved university's own photo with its credit and licence", async () => {
    savedResult = { data: [savedRow("KU Leuven", 0)], error: null };
    const html = await renderDashboard();
    expect(html).toContain("<img");
    expect(html).toContain("Library Photographer");
    expect(html).toContain("CC BY-SA 4.0");
    expect(html).toContain('href="https://commons.wikimedia.org/wiki/File:Leuven-University-Library.jpg"');
    expect(html).toContain(">University<"); // labelled as the university itself
  });

  it("shows the branded fallback, never a stand-in photo, when no photo is found or the lookup fails", async () => {
    savedResult = { data: [savedRow("Unmatched College", 0), savedRow("Broken University", 1)], error: null };
    const html = await renderDashboard();
    expect(html).toContain("Unmatched College");
    expect(html).toContain("Broken University");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("Wikimedia Commons");
    expect(html).toContain("from-accentLight"); // the branded gradient fallback
  });

  it("caps photo lookups at six saved items but still lists them all", async () => {
    resolveCalls.length = 0;
    savedResult = { data: Array.from({ length: 8 }, (_, i) => savedRow(`University ${i}`, i)), error: null };
    const html = await renderDashboard();
    expect(resolveCalls).toHaveLength(6);
    expect(html).toContain("University 7");
  });

  it("shows a gentle empty state when nothing is saved", async () => {
    const html = await renderDashboard();
    expect(html).toContain("Nothing saved yet, and that&#x27;s fine");
  });

  it("still renders when My List can't load (e.g. migration not applied)", async () => {
    savedResult = { data: null, error: { code: "42P01", message: 'relation "public.saved_items" does not exist' } };
    const html = await renderDashboard();
    expect(html).toContain("Welcome, Ada Lovelace");
    expect(html).toContain("My List isn&#x27;t available just yet");
    expect(errorSpy).toHaveBeenCalledWith("[supabase] dashboard.loadMyList failed", expect.objectContaining({ code: "42P01" }));
  });

  it("redirects signed-out requests to /auth", async () => {
    user = null;
    await expect(renderDashboard()).rejects.toThrow("REDIRECT:/auth");
  });
});
