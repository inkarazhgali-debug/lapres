// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { USER_AGENT, resolveInstitution } from "./resolve";

const calls: { url: string; init?: RequestInit }[] = [];
let routes: Record<string, unknown>;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

beforeEach(() => {
  calls.length = 0;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    calls.push({ url: input, init });
    const u = new URL(input);
    const key =
      u.host === "www.wikidata.org"
        ? `wd:${u.searchParams.get("action")}:${u.searchParams.get("ids") ?? ""}`
        : u.host === "commons.wikimedia.org" && u.searchParams.get("generator")
          ? "commons:category"
          : u.host === "commons.wikimedia.org" && u.searchParams.get("titles") === "File:Leuven Grote Markt.jpg"
            ? "commons:location"
            : u.host;
    const body = routes[key];
    if (body instanceof Response) return body;
    return body === undefined ? json({}, 404) : json(body);
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const LEUVEN = {
  id: "Q833670",
  labels: { en: { value: "KU Leuven" } },
  aliases: { en: [{ value: "Katholieke Universiteit Leuven" }] },
  descriptions: { en: { value: "university in Leuven, Belgium" } },
  sitelinks: { enwiki: { title: "KU Leuven" } },
  claims: {
    P31: [{ mainsnak: { datavalue: { value: { id: "Q3918" } } } }],
    P17: [{ mainsnak: { datavalue: { value: { id: "Q31" } } } }],
    P856: [{ mainsnak: { datavalue: { value: "https://www.kuleuven.be/english/" } } }],
    P18: [{ mainsnak: { datavalue: { value: "University Hall Leuven.jpg" } } }],
    P571: [{ mainsnak: { datavalue: { value: { time: "+1425-00-00T00:00:00Z" } } } }],
  },
};

function happyRoutes() {
  routes = {
    "wd:wbsearchentities:": { search: [{ id: "Q833670" }] },
    "wd:wbgetentities:Q833670": { entities: { Q833670: LEUVEN } },
    "wd:wbgetentities:Q31": { entities: { Q31: { labels: { en: { value: "Belgium" } } } } },
    "en.wikipedia.org": { extract: "KU Leuven is a research university in Belgium.", content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/KU_Leuven" } } },
    "commons.wikimedia.org": {
      query: { pages: { "1": { imageinfo: [{
        thumburl: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/University_Hall_Leuven.jpg/1200px-University_Hall_Leuven.jpg",
        thumbwidth: 1200, thumbheight: 800,
        descriptionurl: "https://commons.wikimedia.org/wiki/File:University_Hall_Leuven.jpg",
        extmetadata: { Artist: { value: '<a href="//x">Jane Photographer</a>' }, LicenseShortName: { value: "CC BY-SA 4.0" } },
      }] } } },
    },
  };
}

describe("resolveInstitution", () => {
  it("returns community-sourced facts with official website, summary and attributed photo", async () => {
    happyRoutes();
    const r = await resolveInstitution("KU Leuven", "Belgium");
    expect(r).toMatchObject({
      wikidataId: "Q833670",
      officialWebsite: "https://www.kuleuven.be/english/",
      foundedYear: 1425,
      summary: { text: "KU Leuven is a research university in Belgium.", url: "https://en.wikipedia.org/wiki/KU_Leuven" },
      image: { author: "Jane Photographer", licence: "CC BY-SA 4.0", pageUrl: "https://commons.wikimedia.org/wiki/File:University_Hall_Leuven.jpg" },
    });
    // Every request identifies L'Après, per the Wikimedia User-Agent policy.
    for (const call of calls) {
      expect((call.init?.headers as Record<string, string>)["User-Agent"]).toBe(USER_AGENT);
      expect(new URL(call.url).protocol).toBe("https:");
    }
  });

  it("matches through the name Wikidata's search matched (e.g. a non-English alias)", async () => {
    happyRoutes();
    const item = structuredClone(LEUVEN);
    item.labels.en.value = "Katholieke Universiteit Leuven";
    item.aliases.en = [];
    routes["wd:wbgetentities:Q833670"] = { entities: { Q833670: item } };
    routes["wd:wbsearchentities:"] = { search: [{ id: "Q833670", match: { type: "alias", text: "KU Leuven" } }] };
    expect((await resolveInstitution("KU Leuven", "Belgium"))?.wikidataId).toBe("Q833670");
    expect(await resolveInstitution("KU Leuven", "Japan")).toBeNull();
  });

  it("builds an attributed gallery from the university's own category and labels the location photo", async () => {
    happyRoutes();
    const item = structuredClone(LEUVEN) as typeof LEUVEN & { claims: Record<string, unknown> };
    item.claims.P373 = [{ mainsnak: { datavalue: { value: "KU Leuven" } } }];
    item.claims.P131 = [{ mainsnak: { datavalue: { value: { id: "Q118958" } } } }];
    routes["wd:wbgetentities:Q833670"] = { entities: { Q833670: item } };
    routes["wd:wbgetentities:Q118958"] = {
      entities: { Q118958: { labels: { en: { value: "Leuven" } }, claims: { P18: [{ mainsnak: { datavalue: { value: "Leuven Grote Markt.jpg" } } }] } } },
    };
    const file = (title: string, mime = "image/jpeg", author = "A. Photographer") => ({
      title,
      imageinfo: [{
        mime,
        thumburl: `https://upload.wikimedia.org/x/${encodeURIComponent(title)}`,
        thumbwidth: 1200, thumbheight: 800,
        descriptionurl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(title)}`,
        extmetadata: { Artist: { value: author }, LicenseShortName: { value: "CC BY 4.0" }, ImageDescription: { value: `<p>${title}</p>` } },
      }],
    });
    routes["commons:category"] = {
      query: { pages: {
        "1": file("File:University Library Leuven.jpg"),
        "2": file("File:KU Leuven logo.svg", "image/svg+xml"),
        "3": file("File:KU Leuven campus map.png", "image/png"),
        "4": file("File:Arenberg Castle.jpg"),
        "5": file("File:Annual report.pdf", "application/pdf"),
      } },
    };
    routes["commons:location"] = { query: { pages: { "9": file("File:Leuven Grote Markt.jpg", "image/jpeg", "City Photographer") } } };

    const r = await resolveInstitution("KU Leuven", "Belgium");
    expect(r?.location).toBe("Leuven");
    const titles = r!.gallery.map((p) => decodeURIComponent(p.pageUrl.split("/wiki/")[1]));
    expect(titles).toEqual([
      "File:University_Hall_Leuven.jpg".replace(/_/g, " "),
      "File:University Library Leuven.jpg",
      "File:Arenberg Castle.jpg",
      "File:Leuven Grote Markt.jpg",
    ].map((t) => (t.startsWith("File:University Hall") ? "File:University_Hall_Leuven.jpg" : t)));
    // Logos, maps and documents are never shown as campus photos.
    expect(titles.join(" ")).not.toMatch(/logo|map|report/i);
    // Every photo is attributed; the city photo is labelled as the location.
    for (const p of r!.gallery) {
      expect(p.author).toBeTruthy();
      expect(p.licence).toBeTruthy();
      expect(new URL(p.src).hostname).toBe("upload.wikimedia.org");
    }
    const city = r!.gallery.find((p) => p.subject === "location")!;
    expect(city.caption).toBe("Leuven, where the university is located");
    expect(r!.gallery.filter((p) => p.subject === "location")).toHaveLength(1);
  });

  it("returns null when the only candidate is in another country", async () => {
    happyRoutes();
    expect(await resolveInstitution("KU Leuven", "Netherlands")).toBeNull();
  });

  it("returns null, without throwing, when Wikidata fails", async () => {
    routes = { "wd:wbsearchentities:": json({ error: "x" }, 503) };
    await expect(resolveInstitution("KU Leuven", "Belgium")).resolves.toBeNull();
  });

  it("drops non-http official websites and non-Wikimedia images", async () => {
    happyRoutes();
    const bad = structuredClone(LEUVEN);
    bad.claims.P856 = [{ mainsnak: { datavalue: { value: "javascript:alert(1)" } } }];
    routes["wd:wbgetentities:Q833670"] = { entities: { Q833670: bad } };
    (routes["commons.wikimedia.org"] as { query: { pages: Record<string, { imageinfo: { thumburl: string }[] }> } }).query.pages["1"].imageinfo[0].thumburl = "https://evil.example/x.jpg";
    const r = await resolveInstitution("KU Leuven", "Belgium");
    expect(r?.officialWebsite).toBeNull();
    expect(r?.image).toBeNull();
  });

  it("still returns the record when Wikipedia and Commons are unavailable", async () => {
    happyRoutes();
    delete routes["en.wikipedia.org"];
    delete routes["commons.wikimedia.org"];
    const r = await resolveInstitution("KU Leuven", "Belgium");
    expect(r?.wikidataId).toBe("Q833670");
    expect(r?.summary).toBeNull();
    expect(r?.image).toBeNull();
  });
});
