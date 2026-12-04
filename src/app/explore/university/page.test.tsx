import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import type { InstitutionRecord } from "@/lib/institutions/resolve";

let record: InstitutionRecord | null;
const calls: [string, string][] = [];

vi.mock("@/lib/institutions/resolve", () => ({
  resolveInstitution: async (name: string, country: string) => {
    calls.push([name, country]);
    return record;
  },
}));
vi.mock("next/navigation", () => ({
  redirect: (p: string) => {
    throw new Error(`REDIRECT:${p}`);
  },
}));

beforeAll(async () => {
  await import("./page");
}, 30000);

const photo = (n: number, subject: "institution" | "location" = "institution") => ({
  src: `https://upload.wikimedia.org/p${n}.jpg`,
  width: 1200,
  height: 800,
  pageUrl: `https://commons.wikimedia.org/wiki/File:P${n}.jpg`,
  author: `Author ${n}`,
  licence: "CC BY 4.0",
  subject,
  caption: subject === "location" ? "Toronto, where the university is located" : `Campus view ${n}`,
});

const TORONTO: InstitutionRecord = {
  wikidataId: "Q180865",
  wikidataUrl: "https://www.wikidata.org/wiki/Q180865",
  name: "University of Toronto",
  description: "public research university in Toronto, Ontario, Canada",
  officialWebsite: "http://www.utoronto.ca/",
  foundedYear: 1827,
  summary: { text: "The University of Toronto is a public research university.", url: "https://en.wikipedia.org/wiki/University_of_Toronto" },
  image: photo(1),
  location: "Toronto",
  gallery: [photo(1), photo(2), photo(3), photo(4, "location")],
};

async function render(searchParams: Record<string, string>) {
  const { default: Page } = await import("./page");
  return renderToStaticMarkup(await Page({ searchParams }));
}

beforeEach(() => {
  record = TORONTO;
  calls.length = 0;
});

describe("public university profile", () => {
  it("shows name, location, official website, overview and several attributed photos", async () => {
    const html = await render({ name: "University of Toronto", country: "Canada" });
    expect(calls).toEqual([["University of Toronto", "Canada"]]);
    expect(html).toContain("University of Toronto");
    expect(html).toContain("Toronto · Canada");
    expect(html).toContain('href="http://www.utoronto.ca/"');
    expect(html).toContain("The University of Toronto is a public research university.");
    for (const n of [1, 2, 3, 4]) expect(html).toContain(`Author ${n}`);
    expect(html).toContain("The surrounding area");
    expect(html).toContain("Toronto, where the university is located");
  });

  it("labels sources and never fills in programmes, admissions or deadlines", async () => {
    const html = await render({ name: "University of Toronto", country: "Canada" });
    expect(html).toContain('data-provenance="community"');
    expect(html).toContain('data-provenance="unverified"');
    expect(html).not.toContain('data-provenance="verified"');
    expect(html).toContain("lists current programmes and how to apply");
  });

  it("says so gently instead of guessing when there's no confident match", async () => {
    record = null;
    const html = await render({ name: "Imaginary Institute", country: "Canada" });
    expect(html).toContain("We haven&#x27;t found the right match yet");
    expect(html).not.toContain("<img");
    expect(html).not.toContain("Official website");
  });

  it("sends incomplete or unknown queries back to Explore without calling sources", async () => {
    await expect(render({ name: "University of Toronto" })).rejects.toThrow("REDIRECT:/explore?empty=1");
    await expect(render({ name: "University of Toronto", country: "Atlantis" })).rejects.toThrow("REDIRECT:/explore?empty=1");
    expect(calls).toEqual([]);
  });
});
