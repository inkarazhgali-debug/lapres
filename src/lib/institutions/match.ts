/**
 * Conservative matching of an AI-suggested institution to a Wikidata item.
 *
 * A candidate is accepted only when all of these hold:
 *   1. its English label or a matched alias is the same name (after
 *      normalisation) or a very close variant;
 *   2. one of its countries (P17) matches the recommendation's country;
 *   3. it is described as a higher-education institution, either by a known
 *      "instance of" (P31) class or by its English description.
 * Anything less returns null, so the page never shows a possibly wrong
 * university.
 */

/** Wikidata classes for higher-education institutions (P31 values). */
export const HIGHER_EDUCATION_CLASSES = new Set([
  "Q3918", // university
  "Q38723", // higher education institution
  "Q875538", // public university
  "Q902104", // private university
  "Q15936437", // research university
]);

const EDUCATION_WORDS =
  /\b(university|universit[éeyà]|college|institute|polytechnic|school of|academy|hochschule|universiteit|universidad|università|universidade)\b/i;

export interface Candidate {
  id: string;
  label: string;
  aliases: string[];
  description: string;
  instanceOf: string[];
  countryNames: string[];
}

export function normaliseName(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\b(the|of|and|de|du|des|la|le)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(value: string): Set<string> {
  return new Set(normaliseName(value).split(" ").filter(Boolean));
}

/** Token overlap (Jaccard) between two names, 0..1. */
export function nameSimilarity(a: string, b: string): number {
  const ta = tokens(a);
  const tb = tokens(b);
  if (ta.size === 0 || tb.size === 0) return 0;
  let shared = 0;
  ta.forEach((t) => {
    if (tb.has(t)) shared++;
  });
  return shared / (ta.size + tb.size - shared);
}

const COUNTRY_ALIASES: Record<string, string[]> = {
  "united states": ["united states of america", "usa", "us"],
  "united kingdom": ["uk", "great britain", "united kingdom of great britain and northern ireland"],
  netherlands: ["kingdom of the netherlands", "holland"],
  "south korea": ["republic of korea", "korea"],
  russia: ["russian federation"],
  "czech republic": ["czechia"],
  turkey: ["turkiye", "türkiye"],
};

function countryKeys(name: string): Set<string> {
  const base = normaliseName(name);
  const keys = new Set([base]);
  for (const [canonical, aliases] of Object.entries(COUNTRY_ALIASES)) {
    const all = [canonical, ...aliases].map(normaliseName);
    if (all.includes(base)) all.forEach((k) => keys.add(k));
  }
  return keys;
}

export function countryMatches(recommended: string, candidateCountries: string[]): boolean {
  const wanted = countryKeys(recommended);
  return candidateCountries.some((c) => Array.from(countryKeys(c)).some((k) => wanted.has(k)));
}

export function isHigherEducation(c: Candidate): boolean {
  return (
    c.instanceOf.some((q) => HIGHER_EDUCATION_CLASSES.has(q)) ||
    EDUCATION_WORDS.test(c.description) ||
    EDUCATION_WORDS.test(c.label)
  );
}

function bestNameScore(name: string, c: Candidate): number {
  const target = normaliseName(name);
  let best = 0;
  for (const option of [c.label, ...c.aliases]) {
    if (!option) continue;
    if (normaliseName(option) === target) return 1;
    best = Math.max(best, nameSimilarity(name, option));
  }
  return best;
}

/** Minimum token overlap for a non-identical name to count as a match. */
export const MIN_NAME_SCORE = 0.75;

/**
 * Returns the best acceptable candidate, or null when none is confidently
 * the same institution in the same country.
 */
export function pickInstitution(
  wanted: { institution: string; country: string },
  candidates: Candidate[]
): Candidate | null {
  let best: { c: Candidate; score: number } | null = null;
  for (const c of candidates) {
    const score = bestNameScore(wanted.institution, c);
    if (score < MIN_NAME_SCORE) continue;
    if (!countryMatches(wanted.country, c.countryNames)) continue;
    if (!isHigherEducation(c)) continue;
    if (!best || score > best.score) best = { c, score };
  }
  return best?.c ?? null;
}
