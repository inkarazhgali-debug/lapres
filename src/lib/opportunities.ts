import {
  ELIGIBILITY,
  FUNDING_TYPES,
  LEVELS,
  OPPORTUNITIES,
  OPPORTUNITY_TYPES,
  STATUSES,
  statusOf,
  type Opportunity,
} from "@/lib/data/opportunities";
import { findDiscipline } from "@/lib/data/disciplines";

export const SORTS = ["relevance", "newest", "deadline"] as const;
export type Sort = (typeof SORTS)[number];

export interface OpportunityFilters {
  q: string;
  type: string;
  scope: string;
  field: string;
  level: string;
  funding: string;
  eligibility: string;
  status: string;
  sort: Sort;
}

/** Optional student context; only re-orders results, never hides any. */
export interface RelevanceProfile {
  fieldOfStudy?: string | null;
  preferredRegions?: string[];
}

function pick<T extends readonly string[]>(value: unknown, allowed: T): T[number] | "" {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T[number]) : "";
}

export const ALL_SCOPES = Array.from(new Set(OPPORTUNITIES.flatMap((o) => o.scope))).sort();
export const ALL_FIELDS = Array.from(new Set(OPPORTUNITIES.flatMap((o) => o.fields))).sort();

/** Parses URL search params into safe filters (unknown values are ignored). */
export function parseFilters(params: Record<string, string | string[] | undefined>): OpportunityFilters {
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  return {
    q,
    type: pick(params.type, OPPORTUNITY_TYPES),
    scope: pick(params.scope, ALL_SCOPES),
    field: pick(params.field, ALL_FIELDS),
    level: pick(params.level, LEVELS),
    funding: pick(params.funding, FUNDING_TYPES),
    eligibility: pick(params.eligibility, ELIGIBILITY),
    status: pick(params.status, STATUSES),
    sort: pick(params.sort, SORTS) || "relevance",
  };
}

function normalise(s: string) {
  return s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function matchesQuery(o: Opportunity, q: string) {
  if (!q) return true;
  const hay = normalise([o.name, o.provider, o.summary, ...o.keywords, ...o.scope].join(" "));
  return normalise(q).split(/\s+/).filter(Boolean).every((term) => hay.includes(term));
}

function relevance(o: Opportunity, profile: RelevanceProfile | null): number {
  if (!profile) return 0;
  let score = 0;
  const group = profile.fieldOfStudy ? findDiscipline(profile.fieldOfStudy)?.group : undefined;
  if (group && o.fields.includes(group)) score += 3;
  else if (o.fields.includes("Any field")) score += 1;
  for (const r of profile.preferredRegions ?? []) {
    if (r !== "No Preference" && o.regions.includes(r)) score += 2;
  }
  return score;
}

/**
 * Filters and sorts the catalogue. Deadline-based filtering and sorting use
 * confirmed dates only; entries without them never count as open, upcoming
 * or closed.
 */
export function searchOpportunities(
  filters: OpportunityFilters,
  profile: RelevanceProfile | null = null,
  today: string = new Date().toISOString().slice(0, 10),
  catalogue: Opportunity[] = OPPORTUNITIES
): Opportunity[] {
  const results = catalogue.filter(
    (o) =>
      matchesQuery(o, filters.q) &&
      (!filters.type || o.type === filters.type) &&
      (!filters.scope || o.scope.includes(filters.scope)) &&
      (!filters.field || o.fields.includes(filters.field) || o.fields.includes("Any field")) &&
      (!filters.level || o.levels.includes(filters.level as Opportunity["levels"][number])) &&
      (!filters.funding || o.funding === filters.funding) &&
      (!filters.eligibility || o.eligibility === filters.eligibility) &&
      (!filters.status || statusOf(o, today) === filters.status)
  );

  const byName = (a: Opportunity, b: Opportunity) => a.name.localeCompare(b.name);
  if (filters.sort === "newest") {
    return [...results].sort((a, b) => b.checkedAt.localeCompare(a.checkedAt) || byName(a, b));
  }
  if (filters.sort === "deadline") {
    // Confirmed future deadlines first (soonest first); everything else after, by name.
    const upcoming = (o: Opportunity) => (o.deadline && o.cycle && o.deadline >= today ? o.deadline : null);
    return [...results].sort((a, b) => {
      const da = upcoming(a);
      const db = upcoming(b);
      if (da && db) return da.localeCompare(db) || byName(a, b);
      if (da) return -1;
      if (db) return 1;
      return byName(a, b);
    });
  }
  return [...results].sort((a, b) => relevance(b, profile) - relevance(a, profile) || byName(a, b));
}

export function hasActiveFilters(f: OpportunityFilters): boolean {
  return !!(f.q || f.type || f.scope || f.field || f.level || f.funding || f.eligibility || f.status);
}
