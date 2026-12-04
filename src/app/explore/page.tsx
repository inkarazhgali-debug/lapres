import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";

import DestinationGrid, { DestinationGridSkeleton } from "@/components/explore/DestinationGrid";
import UniversityCard, { UniversityCardSkeleton } from "@/components/explore/UniversityCard";
import { COUNTRIES } from "@/lib/data/countries";
import { exploreUniversityPath } from "@/lib/explore";
import { recommendationResultSchema } from "@/lib/recommendation-stream";
import { recommendationSnapshotSchema } from "@/lib/saved-items";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Explore — L'Après",
  description: "Explore universities and study destinations around the world, with photos and links to official websites.",
};

const field =
  "h-10 w-full rounded-md border border-input bg-white px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2";

type JourneyUniversity = { institution: string; country: string; program: string };

/** Saved options first, then the latest recommendations; no duplicates. */
async function loadJourneyUniversities(): Promise<JourneyUniversity[]> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return [];
    const [saved, session] = await Promise.all([
      supabase.from("saved_items").select("snapshot").eq("user_id", user.id).eq("kind", "recommendation").order("created_at", { ascending: false }).limit(6),
      supabase.from("sessions").select("recommendations").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const list: JourneyUniversity[] = [];
    for (const row of saved.data ?? []) {
      const s = recommendationSnapshotSchema.safeParse(row.snapshot);
      if (s.success) list.push(s.data.recommendation);
    }
    const recs = recommendationResultSchema.shape.recommendations.safeParse(session.data?.recommendations);
    if (recs.success) list.push(...recs.data);
    const seen = new Set<string>();
    return list
      .filter((u) => {
        const key = `${u.institution}|${u.country}`.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 6);
  } catch {
    return [];
  }
}

async function JourneyUniversities() {
  const universities = await loadJourneyUniversities();
  if (universities.length === 0) return null;
  return (
    <section aria-labelledby="journey-heading" className="mt-10">
      <h2 id="journey-heading" className="mb-1 font-serif text-xl font-semibold text-ink">From your journey</h2>
      <p className="mb-4 text-sm text-ink/75">Universities you&apos;ve saved or been recommended, ready for a closer look.</p>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {universities.map((u) => (
          <li key={`${u.institution}|${u.country}`}>
            <Suspense fallback={<UniversityCardSkeleton />}>
              <UniversityCard institution={u.institution} country={u.country} detail={u.program} href={exploreUniversityPath(u.institution, u.country)} />
            </Suspense>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** /explore: public university and destination discovery (no account needed). */
export default function ExplorePage({ searchParams }: { searchParams: { empty?: string; country?: string } }) {
  const preset = typeof searchParams.country === "string" && COUNTRIES.includes(searchParams.country) ? searchParams.country : "";
  return (
    <main className="relative z-10 mx-auto w-full max-w-5xl px-4 py-12">
      <header className="mx-auto mb-8 max-w-2xl text-center">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-royal">Explore</p>
        <h1 className="font-serif text-3xl font-semibold text-ink">Look around, at your own pace</h1>
        <p className="mt-2 text-sm text-ink/80">
          Wander through destinations, or look up a university you&apos;ve heard of. Every photo is credited, and every detail is labelled by where it came from.
        </p>
      </header>

      <form
        action="/explore/university"
        method="get"
        className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-border bg-white/80 px-6 py-6 shadow-sm backdrop-blur-sm sm:grid sm:grid-cols-[1fr_14rem_auto] sm:items-end sm:gap-4 sm:space-y-0"
      >
        <div>
          <label htmlFor="explore-name" className="mb-1.5 block text-sm font-medium text-ink">University name</label>
          <input id="explore-name" name="name" required maxLength={120} placeholder="e.g. University of Toronto" className={field} />
        </div>
        <div>
          <label htmlFor="explore-country" className="mb-1.5 block text-sm font-medium text-ink">Country</label>
          <select id="explore-country" name="country" required defaultValue={preset} className={field}>
            <option value="" disabled>Choose a country</option>
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="h-10 rounded-md bg-royal px-6 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2">
          Explore
        </button>
        {searchParams.empty && (
          <p role="status" className="text-sm text-ink/80 sm:col-span-3">
            Please add both a university name and a country, and we&apos;ll take a look.
          </p>
        )}
      </form>

      <Suspense fallback={null}>
        <JourneyUniversities />
      </Suspense>

      <section aria-labelledby="destinations-heading" className="mt-10">
        <h2 id="destinations-heading" className="mb-1 font-serif text-xl font-semibold text-ink">Destinations to explore</h2>
        <p className="mb-4 text-sm text-ink/75">A few places students often consider, from every part of the world. None of them is the &ldquo;right&rdquo; one.</p>
        <Suspense fallback={<DestinationGridSkeleton />}>
          <DestinationGrid />
        </Suspense>
      </section>

      <section className="mx-auto mt-10 max-w-3xl rounded-2xl border border-gold/40 border-l-4 border-l-gold bg-accentLight px-6 py-5 text-sm text-ink/85">
        <p className="font-serif text-base font-semibold text-ink">Not sure where to start?</p>
        <p className="mt-1">
          That&apos;s completely normal.{" "}
          <Link href="/questionnaire" className="font-medium text-royal underline underline-offset-2">Discover</Link>{" "}
          asks a few gentle questions, and{" "}
          <Link href="/ask" className="font-medium text-royal underline underline-offset-2">Ask</Link>{" "}
          is there for anything you&apos;re wondering about.
        </p>
      </section>
    </main>
  );
}
