import { pickInstitution, type Candidate } from "@/lib/institutions/match";

/**
 * Community-sourced facts about an institution, resolved server-side from
 * Wikidata (CC0), Wikipedia (CC BY-SA) and Wikimedia Commons (per-file
 * licences). Nothing here is an official university or government source,
 * so the UI labels it "Community-sourced".
 */
export interface InstitutionRecord {
  wikidataId: string;
  wikidataUrl: string;
  name: string;
  description: string | null;
  /** Wikidata P856. Only ever an http(s) URL from Wikidata itself. */
  officialWebsite: string | null;
  foundedYear: number | null;
  summary: { text: string; url: string } | null;
  /** Main photo (Wikidata P18), kept for existing callers. */
  image: Photo | null;
  /** Wikidata P131 label, e.g. the city. */
  location: string | null;
  /**
   * Photos with attribution: the main photo, photos from the institution's
   * own Commons category (P373), and one photo of its location (P131),
   * which is labelled as the location, never as the university.
   */
  gallery: Photo[];
}

export interface Photo {
  src: string;
  width: number;
  height: number;
  pageUrl: string;
  author: string | null;
  licence: string | null;
  /**
   * What the photo shows: the institution itself, its surrounding area or
   * city, or a general illustration of a subject (never a specific campus).
   */
  subject: "institution" | "location" | "topic";
  /** Commons file title, e.g. "File:X.jpg" (used to match batched results). */
  file?: string;
  caption: string | null;
}

const GALLERY_LIMIT = 6;

/** Wikimedia asks automated clients to identify themselves. */
export const USER_AGENT =
  "LApres/1.0 (https://lapres.vercel.app; study-abroad guidance for graduating students)";

const WEEK = 60 * 60 * 24 * 7;
const TIMEOUT_MS = 4000;

export type Json = Record<string, unknown>;

export async function fetchJson(url: string): Promise<Json | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, "Api-User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: WEEK },
    } as RequestInit);
    if (!res.ok) {
      console.error("[institutions] request failed", { host: new URL(url).host, status: res.status });
      return null;
    }
    return (await res.json()) as Json;
  } catch (error) {
    console.error("[institutions] request failed", {
      host: new URL(url).host,
      error: error instanceof Error ? error.name : "unknown",
    });
    return null;
  }
}

const WIKIDATA_API = "https://www.wikidata.org/w/api.php";

export function wikidataUrl(params: Record<string, string>): string {
  return `${WIKIDATA_API}?${new URLSearchParams({ format: "json", ...params })}`;
}

type Claim = { mainsnak?: { datavalue?: { value?: unknown } } };
export type Entity = {
  id?: string;
  labels?: Record<string, { value: string }>;
  aliases?: Record<string, { value: string }[]>;
  descriptions?: Record<string, { value: string }>;
  claims?: Record<string, Claim[]>;
  sitelinks?: Record<string, { title: string }>;
};

export function claimValues(entity: Entity, property: string): unknown[] {
  return (entity.claims?.[property] ?? [])
    .map((c) => c.mainsnak?.datavalue?.value)
    .filter((v) => v !== undefined);
}

export function entityIds(entity: Entity, property: string): string[] {
  return claimValues(entity, property)
    .map((v) => (v as { id?: string }).id)
    .filter((id): id is string => typeof id === "string");
}

function stripHtml(value: string): string {
  return value.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

export function commonsFileInfoUrl(files: string[]): string {
  return `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({
    action: "query",
    format: "json",
    prop: "imageinfo",
    iiprop: "url|extmetadata|mime",
    iiurlwidth: "1200",
    titles: files.map((f) => `File:${f}`).join("|"),
  })}`;
}

/** Photographs only: maps, logos, diagrams and documents are skipped. */
const PHOTO_MIME = /^image\/(jpeg|png|webp)$/;
const NOT_A_PHOTO =
  /\b(logo|seal|coat of arms|wappen|map|plan|diagram|signature|emblem|flag|satellite|topography|topographic|location map|harta|document|letter|card|certificate|manuscript|scan|poster|book|page|prototype|game|chart|graph|screenshot|portrait|assignment|report|award|medal|stamp|coin|banknote|literature|leaflet|pamphlet|flyer|brochure|newspaper|campaign)\b/i;
/** Category files must look like campus, architecture or student-life photos. */
const PLACE_WORDS =
  /\b(campus|building|buildings|hall|library|castle|college|faculty|aerial|view|entrance|quad|quadrangle|courtyard|tower|auditorium|panorama|exterior|facade|façade|lecture|garden|gardens|square|street|residence|dormitory|students|graduation|chapel|museum|rectorate|gebäude|bibliothek)\b/i;
/** Wikimedia's own image servers. */
const WIKIMEDIA_IMAGE_HOSTS = new Set(["upload.wikimedia.org", "thumb.wikimedia.org"]);

/**
 * Parses a Commons imageinfo response into attributed photos.
 * `strict` (used for category members) additionally requires a JPEG whose
 * title or description describes a place, so documents, artefacts and
 * screenshots filed under the university are never shown as campus photos.
 */
export function photosFrom(res: Json | null, subject: Photo["subject"], strict = false): Photo[] {
  const pages = (res?.query as { pages?: Record<string, { title?: string; imageinfo?: Json[] }> } | undefined)?.pages;
  if (!pages) return [];
  const photos: Photo[] = [];
  for (const page of Object.values(pages)) {
    const info = page.imageinfo?.[0];
    if (!info) continue;
    if (typeof info.mime === "string" && !PHOTO_MIME.test(info.mime)) continue;
    if (strict && info.mime !== "image/jpeg") continue;
    const src = httpUrl(info.thumburl);
    const pageUrl = httpUrl(info.descriptionurl);
    if (!src || !pageUrl || !WIKIMEDIA_IMAGE_HOSTS.has(new URL(src).hostname)) continue;
    const meta = (info.extmetadata ?? {}) as Record<string, { value?: string }>;
    const description = meta.ImageDescription?.value ? stripHtml(meta.ImageDescription.value) : "";
    const words = `${(page.title ?? "").replace(/[_\-.]/g, " ")} ${description}`;
    if (NOT_A_PHOTO.test(words)) continue;
    if (strict && !PLACE_WORDS.test(words)) continue;
    photos.push({
      src,
      width: Number(info.thumbwidth) || 1200,
      height: Number(info.thumbheight) || 800,
      pageUrl,
      author: meta.Artist?.value ? stripHtml(meta.Artist.value).slice(0, 120) || null : null,
      licence: meta.LicenseShortName?.value ? stripHtml(meta.LicenseShortName.value) : null,
      subject,
      caption: description ? description.slice(0, 140) : null,
      file: page.title,
    });
  }
  return photos;
}

function httpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}

/** Parses a Wikidata time like "+1425-00-00T00:00:00Z" into a year. */
function yearOf(value: unknown): number | null {
  const time = (value as { time?: string })?.time;
  const m = typeof time === "string" ? /^\+(\d{3,4})-/.exec(time) : null;
  return m ? Number(m[1]) : null;
}

/**
 * Resolves an AI-suggested institution to community-sourced facts.
 * Returns null when no candidate confidently matches, or when Wikidata
 * can't be reached; callers then show "Not yet verified" sections.
 */
export async function resolveInstitution(
  institution: string,
  country: string
): Promise<InstitutionRecord | null> {
  const search = await fetchJson(
    wikidataUrl({ action: "wbsearchentities", search: institution, language: "en", uselang: "en", type: "item", limit: "7" })
  );
  const hits =
    (search?.search as { id: string; match?: { type?: string; text?: string } }[] | undefined) ?? [];
  if (hits.length === 0) return null;
  // The name Wikidata says matched (a real label or alias of that item, in
  // any language), e.g. "KU Leuven" for "Katholieke Universiteit Leuven".
  const matchedNames = new Map<string, string>();
  for (const h of hits) {
    if ((h.match?.type === "label" || h.match?.type === "alias") && typeof h.match.text === "string") {
      matchedNames.set(h.id, h.match.text);
    }
  }

  const entitiesRes = await fetchJson(
    wikidataUrl({
      action: "wbgetentities",
      ids: hits.map((h) => h.id).join("|"),
      props: "labels|aliases|descriptions|claims|sitelinks",
      languages: "en",
      sitefilter: "enwiki",
    })
  );
  const entities = Object.values((entitiesRes?.entities as Record<string, Entity>) ?? {});
  if (entities.length === 0) return null;

  // Country labels for every candidate's P17 values, in one request.
  const countryIds = Array.from(new Set(entities.flatMap((e) => entityIds(e, "P17")))).slice(0, 50);
  const countriesRes = countryIds.length
    ? await fetchJson(wikidataUrl({ action: "wbgetentities", ids: countryIds.join("|"), props: "labels|aliases", languages: "en" }))
    : null;
  const countryEntities = (countriesRes?.entities as Record<string, Entity>) ?? {};
  const countryNames = (id: string) => {
    const e = countryEntities[id];
    return [e?.labels?.en?.value, ...(e?.aliases?.en ?? []).map((a) => a.value)].filter(
      (v): v is string => typeof v === "string"
    );
  };

  const candidates: (Candidate & { entity: Entity })[] = entities.map((e) => ({
    entity: e,
    id: e.id ?? "",
    label: e.labels?.en?.value ?? "",
    aliases: [
      ...(e.aliases?.en ?? []).map((a) => a.value),
      ...(e.id && matchedNames.has(e.id) ? [matchedNames.get(e.id)!] : []),
    ],
    description: e.descriptions?.en?.value ?? "",
    instanceOf: entityIds(e, "P31"),
    countryNames: entityIds(e, "P17").flatMap(countryNames),
  }));

  const match = pickInstitution({ institution, country }, candidates) as (Candidate & { entity: Entity }) | null;
  if (!match) return null;
  const entity = match.entity;

  const enwikiTitle = entity.sitelinks?.enwiki?.title;
  const imageFile = claimValues(entity, "P18").find((v): v is string => typeof v === "string");
  const commonsCategory = claimValues(entity, "P373").find((v): v is string => typeof v === "string");
  const locationId = entityIds(entity, "P131")[0];

  const [summaryRes, imageRes, categoryRes, locationRes] = await Promise.all([
    enwikiTitle
      ? fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(enwikiTitle.replace(/ /g, "_"))}`)
      : Promise.resolve(null),
    imageFile ? fetchJson(commonsFileInfoUrl([imageFile])) : Promise.resolve(null),
    commonsCategory
      ? fetchJson(
          `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({
            action: "query",
            format: "json",
            generator: "categorymembers",
            gcmtitle: `Category:${commonsCategory}`,
            gcmtype: "file",
            gcmlimit: "12",
            prop: "imageinfo",
            iiprop: "url|extmetadata|mime",
            iiurlwidth: "1200",
          })}`
        )
      : Promise.resolve(null),
    locationId
      ? fetchJson(wikidataUrl({ action: "wbgetentities", ids: locationId, props: "labels|claims", languages: "en" }))
      : Promise.resolve(null),
  ]);

  const locationEntity = (locationRes?.entities as Record<string, Entity> | undefined)?.[locationId ?? ""];
  const location = locationEntity?.labels?.en?.value ?? null;
  const locationFile = locationEntity
    ? claimValues(locationEntity, "P18").find((v): v is string => typeof v === "string")
    : undefined;
  const locationImageRes = locationFile ? await fetchJson(commonsFileInfoUrl([locationFile])) : null;

  let summary: InstitutionRecord["summary"] = null;
  const extract = summaryRes?.extract;
  const pageUrl = (summaryRes?.content_urls as { desktop?: { page?: string } } | undefined)?.desktop?.page;
  if (typeof extract === "string" && extract.trim() && httpUrl(pageUrl)) {
    summary = { text: extract.trim(), url: httpUrl(pageUrl)! };
  }

  const image = photosFrom(imageRes, "institution")[0] ?? null;
  const categoryPhotos = photosFrom(categoryRes, "institution", true);
  const locationPhoto = photosFrom(locationImageRes, "location").map((p) => ({
    ...p,
    caption: location ? `${location}, where the university is located` : p.caption,
  }))[0];

  const seen = new Set<string>();
  const gallery: Photo[] = [];
  for (const p of [image, ...categoryPhotos, locationPhoto]) {
    if (!p || seen.has(p.pageUrl) || gallery.length >= GALLERY_LIMIT) continue;
    seen.add(p.pageUrl);
    gallery.push(p);
  }
  // Keep a location photo in the gallery even when category photos fill it.
  if (locationPhoto && !seen.has(locationPhoto.pageUrl)) gallery[gallery.length - 1] = locationPhoto;

  return {
    location,
    gallery,
    wikidataId: match.id,
    wikidataUrl: `https://www.wikidata.org/wiki/${match.id}`,
    name: match.label || institution,
    description: match.description || null,
    officialWebsite: claimValues(entity, "P856").map(httpUrl).find((u): u is string => !!u) ?? null,
    foundedYear: yearOf(claimValues(entity, "P571")[0]),
    summary,
    image,
  };
}
