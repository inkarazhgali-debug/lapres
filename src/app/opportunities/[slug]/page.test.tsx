import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

let user: { id: string } | null;
let saved: { data: unknown; error: unknown };

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => {
    const b: Record<string, unknown> = {};
    for (const m of ["select", "eq"]) b[m] = () => b;
    b.maybeSingle = async () => saved;
    return { auth: { getUser: async () => ({ data: { user } }) }, from: () => b };
  },
}));
vi.mock("@/lib/saved-actions", () => ({ saveOpportunity: vi.fn(), removeSavedOpportunity: vi.fn(), saveRecommendation: vi.fn(), removeSavedRecommendation: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

beforeAll(async () => {
  await import("./page");
}, 30000);

beforeEach(() => {
  user = null;
  saved = { data: null, error: null };
});

async function render(slug: string) {
  const { default: Page } = await import("./page");
  return renderToStaticMarkup(await Page({ params: { slug } }));
}

describe("opportunity detail page", () => {
  it("shows the official link prominently, its source and check date", async () => {
    const html = await render("chevening-scholarships");
    expect(html).toContain("Chevening Scholarships");
    expect(html).toContain('href="https://www.chevening.org/scholarships/"');
    expect(html).toContain("Go to the official page");
    expect(html).toContain("Official page checked and reachable on 2026-12-04");
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("labels unconfirmed dates and summaries honestly", async () => {
    const html = await render("chevening-scholarships");
    expect(html).toContain("Dates change each year.");
    expect(html).toContain("We haven&#x27;t confirmed the requirements yet");
    expect(html).toContain('data-provenance="unverified"');
    expect(html).not.toMatch(/Deadline<\/dt>/);
  });

  it("prompts visitors to sign in before saving or asking", async () => {
    const html = await render("hult-prize");
    expect(html).toContain("Sign in to save or ask about this");
    expect(html).toContain("/auth?redirectedFrom=%2Fopportunities%2Fhult-prize");
    expect(html).not.toContain("Save to My List");
  });

  it("offers saving and Ask to signed-in students", async () => {
    user = { id: "u1" };
    saved = { data: { id: "s1" }, error: null };
    const html = await render("hult-prize");
    expect(html).toContain("Saved to My List");
    expect(html).toContain('href="/ask?opportunity=hult-prize"');
  });

  it("returns not-found for unknown slugs", async () => {
    await expect(render("not-a-real-opportunity")).rejects.toThrow("NOT_FOUND");
  });
});
