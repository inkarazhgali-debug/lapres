// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { COUNTRIES } from "@/lib/data/countries";
import { DESTINATIONS } from "@/lib/data/destinations";
import { DISCIPLINE_GROUPS } from "@/lib/data/disciplines";
import {
  DISCIPLINE_GROUP_IMAGE_IDS,
  destinationQuery,
  fileFromFilePath,
  getDestinationMedia,
  getDisciplineGroupPhotos,
} from "./images";

const info = (title: string, mime = "image/jpeg") => ({
  title,
  imageinfo: [{
    mime,
    thumburl: `https://upload.wikimedia.org/t/${encodeURIComponent(title)}`,
    thumbwidth: 1200,
    thumbheight: 800,
    descriptionurl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(title)}`,
    extmetadata: { Artist: { value: "<b>Photographer</b>" }, LicenseShortName: { value: "CC BY-SA 4.0" } },
  }],
});

let handler: (u: URL) => unknown;
const urls: URL[] = [];

beforeEach(() => {
  urls.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    const u = new URL(input);
    urls.push(u);
    expect((init?.headers as Record<string, string>)["User-Agent"]).toMatch(/^LApres\//);
    const body = handler(u);
    return new Response(JSON.stringify(body ?? {}), { status: body ? 200 : 404, headers: { "Content-Type": "application/json" } });
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("data", () => {
  it("covers every discipline group with a Wikidata concept", () => {
    for (const g of DISCIPLINE_GROUPS) expect(DISCIPLINE_GROUP_IMAGE_IDS[g].id).toMatch(/^Q\d+$/);
  });

  it("features a global, valid set of destinations", () => {
    const names = DESTINATIONS.map((d) => d.name);
    expect(new Set(names).size).toBe(names.length);
    for (const d of DESTINATIONS) {
      expect(COUNTRIES).toContain(d.name);
      expect(d.wikidataId).toMatch(/^Q\d+$/);
    }
    expect(new Set(DESTINATIONS.map((d) => d.region)).size).toBeGreaterThanOrEqual(5);
  });
});

describe("getDisciplineGroupPhotos", () => {
  it("returns attributed photos labelled as illustrations, skipping non-photos", async () => {
    handler = (u) => {
      if (u.host === "www.wikidata.org") {
        const entities = Object.fromEntries(
          Object.values(DISCIPLINE_GROUP_IMAGE_IDS).map(({ id }, i) => [
            id,
            { id, claims: { P18: [{ mainsnak: { datavalue: { value: i === 1 ? "Psi icon.svg" : `Field ${i}.jpg` } } }] } },
          ])
        );
        return { entities };
      }
      if (u.host === "commons.wikimedia.org") {
        const titles = (u.searchParams.get("titles") ?? "").split("|");
        return { query: { pages: Object.fromEntries(titles.map((t, i) => [String(i), info(t, t.endsWith(".svg") ? "image/svg+xml" : "image/jpeg")])) } };
      }
      return null;
    };
    const photos = await getDisciplineGroupPhotos();
    expect(photos["Life Sciences & Bioengineering"]).toMatchObject({
      subject: "topic",
      caption: "An illustration of biology",
      author: "Photographer",
      licence: "CC BY-SA 4.0",
    });
    expect(photos["Engineering & Technology"]).toBeUndefined(); // the SVG icon was skipped
    // Batched: one Wikidata and one Commons request.
    expect(urls.map((u) => u.host)).toEqual(["www.wikidata.org", "commons.wikimedia.org"]);
  });

  it("returns nothing (no stand-in images) when sources fail", async () => {
    handler = () => null;
    await expect(getDisciplineGroupPhotos()).resolves.toEqual({});
  });
});

describe("destinations", () => {
  it("parses Commons file paths and builds a query of Wikidata ids only", () => {
    expect(fileFromFilePath("http://commons.wikimedia.org/wiki/Special:FilePath/Cityscape%20Berlin.jpg")).toBe("Cityscape Berlin.jpg");
    expect(fileFromFilePath(undefined)).toBeUndefined();
    const q = destinationQuery(["Q183", "Q16", "bad id }"]);
    expect(q).toContain("VALUES ?c { wd:Q183 wd:Q16 }");
    expect(q).not.toContain("bad id");
  });

  it("labels capital photos as the capital and drops non-photo country images", async () => {
    handler = (u) => {
      if (u.host === "query.wikidata.org") {
        return {
          results: {
            bindings: [
              {
                c: { value: "http://www.wikidata.org/entity/Q183" },
                img: { value: "http://commons.wikimedia.org/wiki/Special:FilePath/Satellite%20image%20of%20Germany.jpg" },
                capitalLabel: { value: "Berlin" },
                capImg: { value: "http://commons.wikimedia.org/wiki/Special:FilePath/Cityscape%20Berlin.jpg" },
                article: { value: "https://en.wikipedia.org/wiki/Germany" },
              },
            ],
          },
        };
      }
      if (u.host === "commons.wikimedia.org") {
        const titles = (u.searchParams.get("titles") ?? "").split("|").map((t) => t.replace(/^File:/, ""));
        return { query: { pages: Object.fromEntries(titles.map((t, i) => [String(i), info(`File:${t}`)])) } };
      }
      return null;
    };
    const media = await getDestinationMedia([{ name: "Germany", wikidataId: "Q183", region: "Europe" }]);
    const de = media.get("Germany")!;
    expect(de.capital).toBe("Berlin");
    expect(de.capitalPhoto).toMatchObject({ subject: "location", caption: "Berlin, the capital of Germany", author: "Photographer" });
    expect(de.countryPhoto).toBeNull(); // satellite images aren't shown as destination photos
    expect(de.enwikiTitle).toBe("Germany");
  });
});
