import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import type { InstitutionRecord } from "@/lib/institutions/resolve";

// The first import of the page (next/image, icons) is slow under a busy
// parallel run; load it once up front so tests measure behaviour, not imports.
beforeAll(async () => {
  await import("./page");
}, 30000);

const SESSION_ID = "11111111-1111-4111-8111-111111111111";
// Shape stored by every version of the app (old sessions included).
const OLD_REC = { country: "Belgium", institution: "KU Leuven", program: "Master of Bioscience Engineering", rationale: "Strong bioprocess research.", annualCost: "€1,000–€4,200" };

type Result = { data: unknown; error: unknown };
let user: { id: string } | null;
let sessionResult: Result;
let savedResult: Result;
let record: InstitutionRecord | null;
const resolveCalls: [string, string][] = [];

function query(table: string) {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "eq"]) b[m] = () => b;
  b.maybeSingle = async () => (table === "sessions" ? sessionResult : savedResult);
  return b;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: () => ({
    auth: { getUser: async () => ({ data: { user }, error: null }) },
    from: (table: string) => query(table),
  }),
}));
vi.mock("@/lib/institutions/resolve", () => ({
  resolveInstitution: async (name: string, country: string) => {
    resolveCalls.push([name, country]);
    return record;
  },
}));
vi.mock("@/lib/saved-actions", () => ({ saveRecommendation: vi.fn(), removeSavedRecommendation: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  redirect: (p: string) => {
    throw new Error(`REDIRECT:${p}`);
  },
}));

const LEUVEN: InstitutionRecord = {
  wikidataId: "Q833670",
  wikidataUrl: "https://www.wikidata.org/wiki/Q833670",
  name: "KU Leuven",
  description: "university in Leuven, Belgium",
  officialWebsite: "https://www.kuleuven.be/english/",
  foundedYear: 1425,
  summary: { text: "KU Leuven is a research university in Belgium.", url: "https://en.wikipedia.org/wiki/KU_Leuven" },
  image: {
    src: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/x.jpg/1200px-x.jpg",
    width: 1200,
    height: 800,
    pageUrl: "https://commons.wikimedia.org/wiki/File:x.jpg",
    author: "Jane Photographer",
    licence: "CC BY-SA 4.0",
    subject: "institution",
    caption: null,
  },
  location: "Leuven",
  gallery: [],
};

async function render(id = SESSION_ID, index = "0") {
  const { default: Page } = await import("./page");
  return renderToStaticMarkup(await Page({ params: { id, index } }));
}

beforeEach(() => {
  user = { id: "user-1" };
  sessionResult = { data: { id: SESSION_ID, recommendations: [OLD_REC] }, error: null };
  savedResult = { data: null, error: null };
  record = LEUVEN;
  resolveCalls.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("recommendation detail page", () => {
  it("renders an older saved recommendation with community-sourced facts and an attributed photo", async () => {
    const html = await render();
    expect(resolveCalls).toEqual([["KU Leuven", "Belgium"]]);
    expect(html).toContain("KU Leuven");
    expect(html).toContain("Master of Bioscience Engineering");
    expect(html).toContain("Strong bioprocess research.");
    expect(html).toContain("KU Leuven is a research university in Belgium.");
    expect(html).toContain('href="https://www.kuleuven.be/english/"');
    expect(html).toContain("Jane Photographer");
    expect(html).toContain("CC BY-SA 4.0");
    expect(html).toContain("Save to My List");
  });

  it("labels AI guidance, community-sourced and unverified information", async () => {
    const html = await render();
    expect(html).toContain('data-provenance="ai"');
    expect(html).toContain('data-provenance="community"');
    expect(html).toContain('data-provenance="unverified"');
    expect(html).toContain("This is an AI estimate, not an official fee.");
    expect(html).not.toContain('data-provenance="verified"'); // nothing is claimed as verified
  });

  it("never invents details when the university can't be matched", async () => {
    record = null;
    const html = await render();
    expect(html).toContain("We couldn&#x27;t confidently match this suggestion to a university record");
    expect(html).not.toContain("Official website</a>");
    expect(html).not.toContain("<img");
    expect(html).toContain("€1,000–€4,200"); // the AI estimate, labelled as such
  });

  it("shows Saved when the item is already in My List", async () => {
    savedResult = { data: { id: "s1" }, error: null };
    const html = await render();
    expect(html).toContain("Saved to My List");
    expect(html).toContain('aria-pressed="true"');
  });

  it("explains gently when My List storage isn't available", async () => {
    savedResult = { data: null, error: { code: "42P01", message: "missing" } };
    const html = await render();
    expect(html).toContain("Saving isn&#x27;t available just yet");
  });

  it.each([
    ["an index past the list", SESSION_ID, "3"],
    ["a non-numeric index", SESSION_ID, "abc"],
    ["a malformed session id", "nope", "0"],
  ])("returns not-found for %s", async (_l, id, index) => {
    await expect(render(id, index)).rejects.toThrow("NOT_FOUND");
  });

  it("returns not-found for another user's session", async () => {
    sessionResult = { data: null, error: null };
    await expect(render()).rejects.toThrow("NOT_FOUND");
  });

  it("redirects signed-out visitors to sign in", async () => {
    user = null;
    await expect(render()).rejects.toThrow("REDIRECT:/auth");
  });
});
