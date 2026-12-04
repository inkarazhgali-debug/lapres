import { COUNTRIES } from "@/lib/data/countries";

const COUNTRY_SET = new Set<string>(COUNTRIES);

/** Validates /explore/university query params; only known countries and short names. */
export function parseExploreQuery(params: { name?: string | string[]; country?: string | string[] }) {
  const name = typeof params.name === "string" ? params.name.trim().replace(/\s+/g, " ") : "";
  const country = typeof params.country === "string" ? params.country : "";
  if (!name || name.length > 120 || !COUNTRY_SET.has(country)) return null;
  return { name, country };
}

/** Opens Ask with a university as context. */
export function askAboutUniversityPath(name: string, country: string): string {
  return `/ask?${new URLSearchParams({ university: name, country })}`;
}

/** Link to a university's public Explore profile. */
export function exploreUniversityPath(name: string, country: string): string {
  return `/explore/university?${new URLSearchParams({ name, country })}`;
}
