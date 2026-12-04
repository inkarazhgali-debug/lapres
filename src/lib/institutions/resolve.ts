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
  image: {
    src: string;
    width: number;
    height: number;
    pageUrl: string;
    author: string | null;
    licence: string | null;
  } | null;
}

/** Wikimedia asks automated clients to identify themselves. */
export const USER_AGENT =
  "LApres/1.0 (https://lapres.vercel.app; study-abroad guidance for graduating students)";

const WEEK = 60 * 60 * 24 * 7;
const TIMEOUT_MS = 4000;

type Json = Record<string, unknown>;

async function fetchJson(url: string): Promise<Json | null> {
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

function wikidataUrl(params: Record<string, string>): string {
  return `${WIKIDATA_API}?${new URLSearchParams({ format: "json", ...params })}`;
}

type Claim = { mainsnak?: { datavalue?: { value?: unknown } } };
type Entity = {
  id?: string;
  labels?: Record<string, { value: string }>;
  aliases?: Record<string, { value: string }[]>;
  descriptions?: Record<string, { value: string }>;
  claims?: Record<string, Claim[]>;
  sitelinks?: Record<string, { title: string }>;
};

function claimValues(entity: Entity, property: string): unknown[] {
  return (entity.claims?.[property] ?? [])
    .map((c) => c.mainsnak?.datavalue?.value)
    .filter((v) => v !== undefined);
}

function entityIds(entity: Entity, property: string): string[] {
  return claimValues(entity, property)
    .map((v) => (v as { id?: string }).id)
    .filter((id): id is string => typeof id === "string");
}

function stripHtml(value: string): string {
  return value.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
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

  const [summaryRes, imageRes] = await Promise.all([
    enwikiTitle
      ? fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(enwikiTitle.replace(/ /g, "_"))}`)
      : Promise.resolve(null),
    imageFile
      ? fetchJson(
          `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({
            action: "query",
            format: "json",
            prop: "imageinfo",
            iiprop: "url|extmetadata",
            iiurlwidth: "1200",
            titles: `File:${imageFile}`,
          })}`
        )
      : Promise.resolve(null),
  ]);

  let summary: InstitutionRecord["summary"] = null;
  const extract = summaryRes?.extract;
  const pageUrl = (summaryRes?.content_urls as { desktop?: { page?: string } } | undefined)?.desktop?.page;
  if (typeof extract === "string" && extract.trim() && httpUrl(pageUrl)) {
    summary = { text: extract.trim(), url: httpUrl(pageUrl)! };
  }

  let image: InstitutionRecord["image"] = null;
  const pages = (imageRes?.query as { pages?: Record<string, { imageinfo?: Json[] }> } | undefined)?.pages;
  const info = pages ? Object.values(pages)[0]?.imageinfo?.[0] : undefined;
  if (info && httpUrl(info.thumburl) && httpUrl(info.descriptionurl)) {
    const meta = (info.extmetadata ?? {}) as Record<string, { value?: string }>;
    const src = httpUrl(info.thumburl)!;
    if (new URL(src).hostname === "upload.wikimedia.org") {
      image = {
        src,
        width: Number(info.thumbwidth) || 1200,
        height: Number(info.thumbheight) || 800,
        pageUrl: httpUrl(info.descriptionurl)!,
        author: meta.Artist?.value ? stripHtml(meta.Artist.value).slice(0, 120) || null : null,
        licence: meta.LicenseShortName?.value ? stripHtml(meta.LicenseShortName.value) : null,
      };
    }
  }

  return {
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
