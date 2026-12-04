// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const USER = { id: "user-1" };
const SESSION_ID = "11111111-1111-4111-8111-111111111111";
const REC = { country: "Belgium", institution: "KU Leuven", program: "Master of Bioscience Engineering", rationale: "Fits.", annualCost: "€1,000" };

let user: { id: string } | null;
let sessionRow: { data: unknown; error: unknown };
let insertResult: { error: unknown };
let deleteResult: { error: unknown };
const inserts: unknown[] = [];
const filters: [string, string, unknown][] = [];
const deletes: string[] = [];

function builder(table: string) {
  const b: Record<string, unknown> = {};
  b.select = () => b;
  b.eq = (col: string, val: unknown) => {
    filters.push([table, col, val]);
    return b;
  };
  b.maybeSingle = async () => sessionRow;
  b.insert = async (row: unknown) => {
    inserts.push(row);
    return insertResult;
  };
  b.delete = () => {
    deletes.push(table);
    return b;
  };
  b.then = (resolve: (r: unknown) => unknown) => Promise.resolve(deleteResult).then(resolve);
  return b;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    from: (table: string) => builder(table),
  }),
}));
const revalidate = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (p: string) => revalidate(p) }));

beforeEach(() => {
  user = USER;
  sessionRow = { data: { id: SESSION_ID, recommendations: [REC, { ...REC, institution: "ETH Zurich" }] }, error: null };
  insertResult = { error: null };
  deleteResult = { error: null };
  inserts.length = 0;
  filters.length = 0;
  deletes.length = 0;
  revalidate.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("saveRecommendation", () => {
  it("saves a snapshot rebuilt from the user's own session", async () => {
    const { saveRecommendation } = await import("./saved-actions");
    await expect(saveRecommendation(SESSION_ID, 1)).resolves.toEqual({ saved: true, error: null });

    expect(filters).toContainEqual(["sessions", "id", SESSION_ID]);
    expect(filters).toContainEqual(["sessions", "user_id", "user-1"]);
    expect(inserts).toEqual([
      {
        user_id: "user-1",
        kind: "recommendation",
        ref: `session:${SESSION_ID}:1`,
        title: "ETH Zurich",
        snapshot: { sessionId: SESSION_ID, index: 1, recommendation: { ...REC, institution: "ETH Zurich" } },
      },
    ]);
    expect(revalidate).toHaveBeenCalledWith("/dashboard");
    expect(revalidate).toHaveBeenCalledWith(`/sessions/${SESSION_ID}/recommendations/1`);
  });

  it("treats an existing save (unique violation) as saved", async () => {
    insertResult = { error: { code: "23505", message: "duplicate key" } };
    const { saveRecommendation } = await import("./saved-actions");
    await expect(saveRecommendation(SESSION_ID, 0)).resolves.toEqual({ saved: true, error: null });
  });

  it("refuses when signed out", async () => {
    user = null;
    const { saveRecommendation } = await import("./saved-actions");
    const r = await saveRecommendation(SESSION_ID, 0);
    expect(r.saved).toBe(false);
    expect(inserts).toEqual([]);
  });

  it("refuses another user's session (no row under RLS + user filter)", async () => {
    sessionRow = { data: null, error: null };
    const { saveRecommendation } = await import("./saved-actions");
    const r = await saveRecommendation(SESSION_ID, 0);
    expect(r.saved).toBe(false);
    expect(inserts).toEqual([]);
  });

  it.each([
    ["a malformed session id", "not-a-uuid", 0],
    ["a negative index", SESSION_ID, -1],
    ["a fractional index", SESSION_ID, 1.5],
    ["an index past the list", SESSION_ID, 5],
  ])("refuses %s", async (_l, id, index) => {
    const { saveRecommendation } = await import("./saved-actions");
    const r = await saveRecommendation(id as string, index as number);
    expect(r.saved).toBe(false);
    expect(inserts).toEqual([]);
  });

  it("reports a gentle error when storage fails, without leaking details", async () => {
    insertResult = { error: { code: "42P01", message: 'relation "public.saved_items" does not exist' } };
    const { saveRecommendation } = await import("./saved-actions");
    const r = await saveRecommendation(SESSION_ID, 0);
    expect(r.saved).toBe(false);
    expect(r.error).toBe("We couldn't update My List just now. Please try again in a moment.");
  });
});

describe("opportunity saving", () => {
  it("saves a catalogue opportunity with kind 'opportunity' and a server-built snapshot", async () => {
    const { saveOpportunity } = await import("./saved-actions");
    await expect(saveOpportunity("chevening-scholarships")).resolves.toEqual({ saved: true, error: null });
    expect(inserts).toEqual([
      {
        user_id: "user-1",
        kind: "opportunity",
        ref: "opportunity:chevening-scholarships",
        title: "Chevening Scholarships",
        snapshot: { slug: "chevening-scholarships", name: "Chevening Scholarships", provider: "UK Foreign, Commonwealth & Development Office" },
      },
    ]);
  });

  it("asks signed-out visitors to sign in and stores nothing", async () => {
    user = null;
    const { saveOpportunity } = await import("./saved-actions");
    expect(await saveOpportunity("chevening-scholarships")).toEqual({ saved: false, error: "Please sign in to save opportunities." });
    expect(inserts).toEqual([]);
  });

  it("refuses slugs that aren't in the catalogue", async () => {
    const { saveOpportunity, removeSavedOpportunity } = await import("./saved-actions");
    expect((await saveOpportunity("made-up-scholarship")).saved).toBe(false);
    expect((await removeSavedOpportunity("made-up-scholarship")).error).not.toBeNull();
    expect(inserts).toEqual([]);
    expect(deletes).toEqual([]);
  });

  it("removes only the signed-in user's own saved opportunity", async () => {
    const { removeSavedOpportunity } = await import("./saved-actions");
    await expect(removeSavedOpportunity("hult-prize")).resolves.toEqual({ saved: false, error: null });
    expect(filters).toEqual([
      ["saved_items", "user_id", "user-1"],
      ["saved_items", "kind", "opportunity"],
      ["saved_items", "ref", "opportunity:hult-prize"],
    ]);
  });
});

describe("removeSavedRecommendation", () => {
  it("deletes only the signed-in user's matching item", async () => {
    const { removeSavedRecommendation } = await import("./saved-actions");
    await expect(removeSavedRecommendation(`session:${SESSION_ID}:1`)).resolves.toEqual({ saved: false, error: null });
    expect(deletes).toEqual(["saved_items"]);
    expect(filters).toEqual([
      ["saved_items", "user_id", "user-1"],
      ["saved_items", "kind", "recommendation"],
      ["saved_items", "ref", `session:${SESSION_ID}:1`],
    ]);
  });

  it("rejects malformed refs without touching the database", async () => {
    const { removeSavedRecommendation } = await import("./saved-actions");
    for (const ref of ["", "session:x:1", `wikidata:Q1`, `session:${SESSION_ID}:99`]) {
      expect((await removeSavedRecommendation(ref)).error).not.toBeNull();
    }
    expect(deletes).toEqual([]);
  });

  it("refuses when signed out", async () => {
    user = null;
    const { removeSavedRecommendation } = await import("./saved-actions");
    expect((await removeSavedRecommendation(`session:${SESSION_ID}:1`)).error).not.toBeNull();
    expect(deletes).toEqual([]);
  });
});
