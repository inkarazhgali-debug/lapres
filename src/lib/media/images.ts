import type { DisciplineGroup } from "@/lib/data/disciplines";
import type { Destination } from "@/lib/data/destinations";
import {
  claimValues,
  commonsFileInfoUrl,
  fetchJson,
  photosFrom,
  wikidataUrl,
  type Entity,
  type Photo,
} from "@/lib/institutions/resolve";

/**
 * Subject imagery from Wikidata's "image" (P18) property, which editors set
 * for that exact subject, with attribution and licence from Wikimedia
 * Commons. Each photo is labelled with what it represents (a field, a
 * country, a capital city), never presented as a particular university.
 */

/** Wikidata concepts that illustrate each discipline group (checked live). */
export const DISCIPLINE_GROUP_IMAGE_IDS: Record<DisciplineGroup, { id: string; concept: string }> = {
  "Life Sciences & Bioengineering": { id: "Q420", concept: "biology" },
  "Engineering & Technology": { id: "Q11023", concept: "engineering" },
  "Computing & Data": { id: "Q671224", concept: "a data centre" },
  "Physical & Earth Sciences": { id: "Q413", concept: "physics" },
  "Health & Medicine": { id: "Q11190", concept: "medicine" },
  "Mind, Society & Humanities": { id: "Q80083", concept: "the humanities" },
  "Business & Law": { id: "Q11691", concept: "a stock exchange" },
  "Arts & Built Environment": { id: "Q12271", concept: "architecture" },
  Interdisciplinary: { id: "Q42240", concept: "research" },
};

type Entities = Record<string, Entity>;

async function getEntities(ids: string[], props = "labels|claims|sitelinks"): Promise<Entities> {
  if (ids.length === 0) return {};
  const res = await fetchJson(
    wikidataUrl({ action: "wbgetentities", ids: ids.join("|"), props, languages: "en", sitefilter: "enwiki" })
  );
  return (res?.entities as Entities | undefined) ?? {};
}

function imageFile(entity: Entity | undefined): string | undefined {
  return entity ? claimValues(entity, "P18").find((v): v is string => typeof v === "string") : undefined;
}

/** One Commons request for many files; returns photos keyed by file name. */
async function photosForFiles(files: string[], subject: Photo["subject"]): Promise<Map<string, Photo>> {
  const unique = Array.from(new Set(files)).slice(0, 50);
  const map = new Map<string, Photo>();
  if (unique.length === 0) return map;
  const res = await fetchJson(commonsFileInfoUrl(unique));
  for (const p of photosFrom(res, subject)) {
    const name = p.file?.replace(/^File:/, "");
    if (name) map.set(name, p);
  }
  // Commons normalises underscores to spaces in titles.
  const lookup = new Map<string, Photo>();
  for (const f of unique) {
    const hit = map.get(f) ?? map.get(f.replace(/_/g, " "));
    if (hit) lookup.set(f, hit);
  }
  return lookup;
}

/** One illustrative photo per discipline group (or none). */
export async function getDisciplineGroupPhotos(): Promise<Partial<Record<DisciplineGroup, Photo>>> {
  const groups = Object.entries(DISCIPLINE_GROUP_IMAGE_IDS) as [DisciplineGroup, { id: string; concept: string }][];
  const entities = await getEntities(groups.map(([, v]) => v.id), "claims");
  const files = groups.map(([, v]) => imageFile(entities[v.id])).filter((f): f is string => !!f);
  const photos = await photosForFiles(files, "topic");

  const out: Partial<Record<DisciplineGroup, Photo>> = {};
  for (const [group, { id, concept }] of groups) {
    const file = imageFile(entities[id]);
    const photo = file ? photos.get(file) : undefined;
    if (photo) out[group] = { ...photo, caption: `An illustration of ${concept}` };
  }
  return out;
}

export interface DestinationMedia {
  name: string;
  wikidataUrl: string;
  capital: string | null;
  /** Photo of the capital city, labelled as such. */
  capitalPhoto: Photo | null;
  /** Photo for the country itself, only when it is a real photograph. */
  countryPhoto: Photo | null;
  enwikiTitle: string | null;
}

type SparqlRow = Record<string, { value: string } | undefined>;

/** "http://commons.wikimedia.org/wiki/Special:FilePath/X.jpg" -> "X.jpg" */
export function fileFromFilePath(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const m = /Special:FilePath\/(.+)$/.exec(url);
  return m ? decodeURIComponent(m[1]).replace(/_/g, " ") : undefined;
}

export function destinationQuery(ids: string[]): string {
  const values = ids.filter((id) => /^Q\d+$/.test(id)).map((id) => `wd:${id}`).join(" ");
  return `SELECT ?c ?img ?capital ?capitalLabel ?capImg ?article WHERE {
  VALUES ?c { ${values} }
  OPTIONAL { ?c wdt:P18 ?img }
  OPTIONAL { ?c wdt:P36 ?capital . OPTIONAL { ?capital wdt:P18 ?capImg } }
  OPTIONAL { ?article schema:about ?c ; schema:isPartOf <https://en.wikipedia.org/> }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}`;
}

/**
 * Capital and country photos for several destinations: one small SPARQL
 * query (country records are too large to fetch whole) plus one Commons
 * request for attribution.
 */
export async function getDestinationMedia(destinations: Destination[]): Promise<Map<string, DestinationMedia>> {
  const res = await fetchJson(
    `https://query.wikidata.org/sparql?${new URLSearchParams({ query: destinationQuery(destinations.map((d) => d.wikidataId)), format: "json" })}`
  );
  const rows = ((res?.results as { bindings?: SparqlRow[] } | undefined)?.bindings ?? []);

  // First row per country wins (countries can have several images or capitals).
  const byId = new Map<string, { img?: string; capital?: string; capImg?: string; article?: string }>();
  for (const row of rows) {
    const id = row.c?.value.split("/").pop();
    if (!id || byId.has(id)) continue;
    byId.set(id, {
      img: fileFromFilePath(row.img?.value),
      capital: row.capitalLabel?.value,
      capImg: fileFromFilePath(row.capImg?.value),
      article: row.article?.value,
    });
  }

  const files = Array.from(byId.values()).flatMap((v) => [v.img, v.capImg]).filter((f): f is string => !!f);
  const photos = await photosForFiles(files, "location");

  const out = new Map<string, DestinationMedia>();
  for (const d of destinations) {
    const v = byId.get(d.wikidataId);
    const capitalName = v?.capital && !/^Q\d+$/.test(v.capital) ? v.capital : null;
    const capitalPhoto = v?.capImg ? photos.get(v.capImg) : undefined;
    const countryPhoto = v?.img ? photos.get(v.img) : undefined;
    const article = v?.article ? decodeURIComponent(v.article.split("/wiki/")[1] ?? "").replace(/_/g, " ") : "";
    out.set(d.name, {
      name: d.name,
      wikidataUrl: `https://www.wikidata.org/wiki/${d.wikidataId}`,
      capital: capitalName,
      capitalPhoto: capitalPhoto
        ? { ...capitalPhoto, caption: capitalName && capitalName !== d.name ? `${capitalName}, the capital of ${d.name}` : d.name }
        : null,
      countryPhoto:
        countryPhoto && countryPhoto.pageUrl !== capitalPhoto?.pageUrl ? { ...countryPhoto, caption: countryPhoto.caption ?? d.name } : null,
      enwikiTitle: article || null,
    });
  }
  return out;
}

/** English Wikipedia summary for a page title (community-sourced). */
export async function getWikipediaSummary(title: string): Promise<{ text: string; url: string } | null> {
  const res = await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`);
  const text = typeof res?.extract === "string" ? res.extract.trim() : "";
  const url = (res?.content_urls as { desktop?: { page?: string } } | undefined)?.desktop?.page;
  return text && typeof url === "string" && url.startsWith("https://") ? { text, url } : null;
}
