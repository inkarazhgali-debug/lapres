/**
 * Destinations featured on Explore. A deliberately global spread, with no
 * country treated as the default. Wikidata ids were checked against the
 * live records (instance of country / sovereign state).
 */
export interface Destination {
  /** Must match a value in src/lib/data/countries.ts. */
  name: string;
  wikidataId: string;
  region: string;
}

export const DESTINATIONS: Destination[] = [
  { name: "Canada", wikidataId: "Q16", region: "North America" },
  { name: "Germany", wikidataId: "Q183", region: "Europe" },
  { name: "Japan", wikidataId: "Q17", region: "Asia" },
  { name: "Netherlands", wikidataId: "Q55", region: "Europe" },
  { name: "Australia", wikidataId: "Q408", region: "Australia/NZ" },
  { name: "South Korea", wikidataId: "Q884", region: "Asia" },
  { name: "Singapore", wikidataId: "Q334", region: "Asia" },
  { name: "Spain", wikidataId: "Q29", region: "Europe" },
  { name: "South Africa", wikidataId: "Q258", region: "Africa" },
  { name: "Ireland", wikidataId: "Q27", region: "Europe" },
  { name: "New Zealand", wikidataId: "Q664", region: "Australia/NZ" },
  { name: "Kenya", wikidataId: "Q114", region: "Africa" },
];

export function findDestination(name: string): Destination | undefined {
  return DESTINATIONS.find((d) => d.name === name);
}
