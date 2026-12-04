import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ExternalLink, MessageCircle } from "lucide-react";

import Provenance from "@/components/recommendation/Provenance";
import SaveButton from "@/components/recommendation/SaveButton";
import {
  ELIGIBILITY_LABELS,
  FUNDING_LABELS,
  LEVEL_LABELS,
  STATUS_LABELS,
  TYPE_LABELS,
  getOpportunity,
  statusOf,
} from "@/lib/data/opportunities";
import { logSupabaseError } from "@/lib/log-supabase-error";
import { opportunityRef } from "@/lib/saved-items";
import { createClient } from "@/lib/supabase/server";

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const o = getOpportunity(params.slug);
  return { title: o ? `${o.name} — L'Après` : "Opportunity — L'Après" };
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-t border-border/70 py-3 sm:grid-cols-[12rem_1fr]">
      <dt className="text-xs font-semibold uppercase tracking-wider text-ink/60">{label}</dt>
      <dd className="text-sm text-ink/90">{children}</dd>
    </div>
  );
}

/** Saved state for signed-in students; null means signed out. */
async function loadSaved(slug: string): Promise<{ signedIn: boolean; saved: boolean; available: boolean }> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { signedIn: false, saved: false, available: true };
    const { data, error } = await supabase
      .from("saved_items")
      .select("id")
      .eq("user_id", user.id)
      .eq("kind", "opportunity")
      .eq("ref", opportunityRef(slug))
      .maybeSingle();
    if (error) logSupabaseError("opportunity.loadSaved", error);
    return { signedIn: true, saved: !!data, available: !error };
  } catch {
    return { signedIn: false, saved: false, available: true };
  }
}

/**
 * /opportunities/[slug]: one curated opportunity. Only the official link
 * and its check date are verified; summaries are labelled "Not yet
 * verified"; dates appear only when confirmed for a named cycle.
 */
export default async function OpportunityPage({ params }: { params: { slug: string } }) {
  const o = getOpportunity(params.slug);
  if (!o) notFound();

  const status = statusOf(o);
  const { signedIn, saved, available } = await loadSaved(o.slug);
  const signInHref = `/auth?redirectedFrom=${encodeURIComponent(`/opportunities/${o.slug}`)}`;

  return (
    <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-10">
      <Link href="/opportunities" className="mb-6 inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-royal hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        All opportunities
      </Link>

      <article className="space-y-6">
        <header className="rounded-2xl border border-gold/40 border-l-4 border-l-gold bg-accentLight px-6 py-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-widest text-royal">{TYPE_LABELS[o.type]}</p>
          <h1 className="mt-1 break-words font-serif text-3xl font-semibold text-ink">{o.name}</h1>
          <p className="mt-1 text-sm text-ink/80">{o.provider}</p>
          <div className="mt-5 flex flex-wrap items-start gap-3">
            <a
              href={o.applyUrl ?? o.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-md bg-royal px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
            >
              {o.applyUrl ? "Apply on the official site" : "Go to the official page"}
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
            {signedIn ? (
              <>
                <SaveButton opportunitySlug={o.slug} initiallySaved={saved} available={available} />
                <Link href={`/ask?${new URLSearchParams({ opportunity: o.slug })}`} className="inline-flex items-center gap-2 rounded-md border border-border bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Ask about this opportunity
                </Link>
              </>
            ) : (
              <Link href={signInHref} className="inline-flex items-center gap-2 rounded-md border border-border bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2">
                Sign in to save or ask about this
              </Link>
            )}
          </div>
        </header>

        <section className="rounded-2xl border border-border bg-white/80 px-6 py-6 shadow-sm backdrop-blur-sm">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-semibold text-ink">Official source</h2>
            <Provenance kind="verified" />
          </div>
          <p className="text-sm text-ink/90">
            <a href={o.officialUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-royal underline underline-offset-2">{o.sourceName}</a>
            {" "}· Official page checked and reachable on {o.checkedAt}.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-white/80 px-6 py-6 shadow-sm backdrop-blur-sm">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-semibold text-ink">Application dates</h2>
            <Provenance kind={o.cycle ? "verified" : "unverified"} />
          </div>
          {o.cycle ? (
            <dl>
              <Row label="Cycle">{o.cycle}</Row>
              <Row label="Opens">{o.opensAt ?? "Not announced"}</Row>
              <Row label="Deadline">{o.deadline ?? "Not announced"}</Row>
              <Row label="Status">{STATUS_LABELS[status]}</Row>
            </dl>
          ) : (
            <p className="text-sm leading-relaxed text-ink/90">
              <strong className="font-semibold">Dates change each year.</strong> We haven&apos;t confirmed the current application cycle, so please check the official page for when applications open and close. There&apos;s no rush; many programmes run every year.
            </p>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-white/80 px-6 py-6 shadow-sm backdrop-blur-sm">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-semibold text-ink">At a glance</h2>
            <Provenance kind="unverified" />
          </div>
          <p className="mb-3 text-sm leading-relaxed text-ink/90">{o.summary}</p>
          <dl>
            <Row label="Where">{o.scope.join(" · ")}</Row>
            <Row label="Study levels">{o.levels.map((l) => LEVEL_LABELS[l]).join(", ")}</Row>
            <Row label="Fields">{o.fields.join(", ")}</Row>
            <Row label="Funding">{FUNDING_LABELS[o.funding]}</Row>
            <Row label="Who can apply">{ELIGIBILITY_LABELS[o.eligibility]}</Row>
          </dl>
          <p className="mt-3 text-xs text-ink/70">
            This is L&apos;Après&apos;s short summary, not yet checked against the current cycle. Eligibility, funding and requirements can change, so the official page is the final word.
          </p>
        </section>

        <section className="rounded-2xl border border-border bg-white/80 px-6 py-6 shadow-sm backdrop-blur-sm">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-semibold text-ink">Application requirements</h2>
            <Provenance kind="unverified" />
          </div>
          <p className="text-sm leading-relaxed text-ink/90">
            We haven&apos;t confirmed the requirements yet. The{" "}
            <a href={o.officialUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-royal underline underline-offset-2">official page</a>{" "}
            lists the documents and criteria for the current cycle.
          </p>
        </section>
      </article>
    </main>
  );
}
