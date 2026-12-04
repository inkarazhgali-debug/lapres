import Link from "next/link";
import type { Metadata } from "next";

import {
  ELIGIBILITY,
  ELIGIBILITY_LABELS,
  FUNDING_LABELS,
  FUNDING_TYPES,
  LEVELS,
  LEVEL_LABELS,
  OPPORTUNITIES,
  OPPORTUNITY_TYPES,
  STATUSES,
  STATUS_LABELS,
  TYPE_LABELS,
  statusOf,
} from "@/lib/data/opportunities";
import { ALL_FIELDS, ALL_SCOPES, hasActiveFilters, parseFilters, searchOpportunities, type RelevanceProfile } from "@/lib/opportunities";
import { allAnswersSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Opportunities — L'Après",
  description: "Scholarships, internships, research, exchanges and graduate programmes from official sources worldwide.",
};

const select =
  "h-10 w-full rounded-md border border-input bg-white px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2";

/** The signed-in student's field and regions, used only to re-order results. */
async function loadProfile(): Promise<RelevanceProfile | null> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    const { data } = await supabase.from("profiles").select("answers").eq("user_id", user.id).maybeSingle();
    const answers = allAnswersSchema.safeParse(data?.answers);
    return answers.success ? { fieldOfStudy: answers.data.fieldOfStudy, preferredRegions: answers.data.preferredRegions } : null;
  } catch {
    return null;
  }
}

function Select({ name, label, value, options }: { name: string; label: string; value: string; options: [string, string][] }) {
  return (
    <div>
      <label htmlFor={`f-${name}`} className="mb-1 block text-xs font-medium text-ink/80">{label}</label>
      <select id={`f-${name}`} name={name} defaultValue={value} className={select}>
        <option value="">Any</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </div>
  );
}

/** /opportunities: public discovery of curated, officially sourced opportunities. */
export default async function OpportunitiesPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const filters = parseFilters(searchParams);
  const profile = await loadProfile();
  const results = searchOpportunities(filters, profile);
  const filtered = hasActiveFilters(filters);

  return (
    <main className="relative z-10 mx-auto w-full max-w-5xl px-4 py-12">
      <header className="mx-auto mb-8 max-w-2xl text-center">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-royal">Opportunities</p>
        <h1 className="font-serif text-3xl font-semibold text-ink">Opportunities worth knowing about</h1>
        <p className="mt-2 text-sm text-ink/80">
          Scholarships, internships, research, exchanges and graduate programmes from around the world. Each one links to its official source. You don&apos;t need to apply to everything; just notice what sparks your interest.
        </p>
      </header>

      <form method="get" action="/opportunities" role="search" className="mb-8 rounded-2xl border border-border bg-white/80 px-5 py-5 shadow-sm backdrop-blur-sm">
        <div className="mb-4">
          <label htmlFor="f-q" className="mb-1 block text-xs font-medium text-ink/80">Search by name, organisation or keyword</label>
          <input id="f-q" name="q" defaultValue={filters.q} maxLength={100} placeholder="e.g. Chevening, research, Germany" className={select} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select name="type" label="Type" value={filters.type} options={OPPORTUNITY_TYPES.map((t) => [t, TYPE_LABELS[t]])} />
          <Select name="scope" label="Country or region" value={filters.scope} options={ALL_SCOPES.map((s) => [s, s])} />
          <Select name="field" label="Field of study" value={filters.field} options={ALL_FIELDS.filter((f) => f !== "Any field").map((f) => [f, f])} />
          <Select name="level" label="Study level" value={filters.level} options={LEVELS.map((l) => [l, LEVEL_LABELS[l]])} />
          <Select name="funding" label="Funding (summary)" value={filters.funding} options={FUNDING_TYPES.map((f) => [f, FUNDING_LABELS[f]])} />
          <Select name="eligibility" label="Eligibility (summary)" value={filters.eligibility} options={ELIGIBILITY.map((e) => [e, ELIGIBILITY_LABELS[e]])} />
          <Select name="status" label="Confirmed deadline status" value={filters.status} options={STATUSES.map((s) => [s, STATUS_LABELS[s]])} />
          <div>
            <label htmlFor="f-sort" className="mb-1 block text-xs font-medium text-ink/80">Sort by</label>
            <select id="f-sort" name="sort" defaultValue={filters.sort} className={select}>
              <option value="relevance">{profile ? "Relevance to you" : "Relevance"}</option>
              <option value="newest">Recently checked</option>
              <option value="deadline">Upcoming confirmed deadlines</option>
            </select>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="submit" className="h-10 rounded-md bg-royal px-6 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2">
            Show opportunities
          </button>
          {filtered && (
            <Link href="/opportunities" className="rounded-md px-3 py-2 text-sm font-medium text-royal hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal">
              Reset filters
            </Link>
          )}
          <p className="text-xs text-ink/70" role="status">
            Showing {results.length} of {OPPORTUNITIES.length}
            {profile && filters.sort === "relevance" ? ", ordered by your field and preferred regions (nothing is hidden)" : ""}.
          </p>
        </div>
        {filters.sort === "deadline" && (
          <p className="mt-3 text-xs text-ink/70">
            Only confirmed deadlines are sorted by date. Opportunities whose dates change each year follow afterwards.
          </p>
        )}
      </form>

      {results.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-gold/50 bg-gradient-to-br from-white/80 via-cream/80 to-accentLight/80 px-6 py-10 text-center">
          <h2 className="font-serif text-lg font-semibold text-ink">We haven&apos;t found the right matches yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink/75">
            That&apos;s okay. Try fewer filters or a different keyword.
            {filters.status && filters.status !== "check-official" ? " Very few application dates are confirmed yet, so date filters may show nothing." : ""}
          </p>
          <Link href="/opportunities" className="mt-5 inline-block rounded-md bg-royal px-5 py-2.5 text-sm font-medium text-white hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2">
            Reset filters
          </Link>
        </section>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((o) => (
            <li key={o.slug}>
              <Link
                href={`/opportunities/${o.slug}`}
                className="group flex h-full flex-col rounded-xl border border-gold/40 border-t-4 border-t-gold bg-white px-5 py-4 shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-royal">{TYPE_LABELS[o.type]}</p>
                <p className="mt-1 font-serif text-lg font-semibold leading-snug text-ink group-hover:text-royal">{o.name}</p>
                <p className="mt-0.5 text-sm text-ink/75">{o.provider}</p>
                <p className="mt-3 text-xs text-ink/70">{o.scope.join(" · ")} · {o.levels.map((l) => LEVEL_LABELS[l]).join(", ")}</p>
                <p className="mt-auto pt-3 text-xs font-medium text-ink/70">{STATUS_LABELS[statusOf(o)]}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
