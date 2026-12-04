import { beforeAll, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const photo = (caption: string) => ({
  src: "https://upload.wikimedia.org/berlin.jpg",
  width: 1200,
  height: 800,
  pageUrl: "https://commons.wikimedia.org/wiki/File:Cityscape_Berlin.jpg",
  author: "Thomas Wolf",
  licence: "CC BY-SA 3.0",
  subject: "location" as const,
  caption,
});

vi.mock("@/lib/media/images", () => ({
  getDestinationMedia: async () =>
    new Map([
      ["Germany", { name: "Germany", wikidataUrl: "https://www.wikidata.org/wiki/Q183", capital: "Berlin", capitalPhoto: photo("Berlin, the capital of Germany"), countryPhoto: null, enwikiTitle: "Germany" }],
    ]),
  getWikipediaSummary: async () => ({ text: "Germany is a country in Central Europe.", url: "https://en.wikipedia.org/wiki/Germany" }),
}));
vi.mock("next/navigation", () => ({
  redirect: (p: string) => {
    throw new Error(`REDIRECT:${p}`);
  },
}));

beforeAll(async () => {
  await import("./page");
}, 30000);

async function render(country?: string) {
  const { default: Page } = await import("./page");
  return renderToStaticMarkup(await Page({ searchParams: country ? { country } : {} }));
}

describe("destination page", () => {
  it("shows a labelled, credited capital photo and a community-sourced overview", async () => {
    const html = await render("Germany");
    expect(html).toContain("Studying in Germany");
    expect(html).toContain("Berlin, the capital of Germany");
    expect(html).toContain("Thomas Wolf");
    expect(html).toContain("CC BY-SA 3.0");
    expect(html).toContain("Germany is a country in Central Europe.");
    expect(html).toContain('data-provenance="community"');
  });

  it("never fills in costs or visa rules", async () => {
    const html = await render("Germany");
    expect(html).toContain("Costs, visas and studying here");
    expect(html).toContain('data-provenance="unverified"');
    expect(html).not.toContain('data-provenance="verified"');
  });

  it("offers a university search scoped to the country", async () => {
    const html = await render("Germany");
    expect(html).toContain('name="country" value="Germany"');
  });

  it("sends unknown destinations back to Explore", async () => {
    await expect(render("Atlantis")).rejects.toThrow("REDIRECT:/explore");
    await expect(render()).rejects.toThrow("REDIRECT:/explore");
  });
});
