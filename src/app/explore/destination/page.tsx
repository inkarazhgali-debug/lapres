import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";

import Provenance from "@/components/recommendation/Provenance";
import PhotoGallery from "@/components/recommendation/PhotoGallery";
import { findDestination } from "@/lib/data/destinations";
import { getDestinationMedia, getWikipediaSummary } from "@/lib/media/images";

export const metadata: Metadata = {
  title: "Destination — L'Après",
};

/**
 * /explore/destination?country=: a featured destination with capital and
 * country photos (labelled) and a community-sourced overview. Costs, visas
 * and study rules are not filled in; they need official sources.
 */
export default async function DestinationPage({ searchParams }: { searchParams: { country?: string | string[] } }) {
  const destination = typeof searchParams.country === "string" ? findDestination(searchParams.country) : undefined;
  if (!destination) redirect("/explore");

  const media = (await getDestinationMedia([destination]).catch(() => new Map())).get(destination.name);
  const summary = media?.enwikiTitle ? await getWikipediaSummary(media.enwikiTitle).catch(() => null) : null;
  const hero = media?.capitalPhoto ?? media?.countryPhoto ?? null;
  const more = [media?.countryPhoto, media?.capitalPhoto].filter((p) => p && p !== hero) as NonNullable<typeof hero>[];

  return (
    <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-10">
      <Link href="/explore" className="mb-6 inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-royal hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Explore
      </Link>

      <article className="space-y-6">
        <header className="overflow-hidden rounded-2xl border border-gold/40 border-l-4 border-l-gold bg-accentLight shadow-sm">
          {hero && (
            <figure>
              <Image src={hero.src} alt={hero.caption ?? destination.name} width={hero.width} height={hero.height} sizes="(min-width: 768px) 768px, 100vw" className="h-56 w-full object-cover sm:h-72" priority />
              <figcaption className="bg-ink/70 px-3 py-1 text-[11px] text-white">
                {hero.caption ? `${hero.caption} · ` : ""}
                <a href={hero.pageUrl} target="_blank" rel="noopener noreferrer" className="underline">{hero.author ?? "Wikimedia Commons"}</a>
                {hero.licence ? ` · ${hero.licence}` : ""} · via Wikimedia Commons
              </figcaption>
            </figure>
          )}
          <div className="p-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-royal">{destination.region}</p>
            <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">Studying in {destination.name}</h1>
            {media?.capital && <p className="mt-1 text-sm text-ink/80">Capital: {media.capital}</p>}
          </div>
        </header>

        <section className="rounded-2xl border border-border bg-white/80 px-6 py-6 shadow-sm backdrop-blur-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-semibold text-ink">About {destination.name}</h2>
            <Provenance kind={summary ? "community" : "unverified"} />
          </div>
          <div className="space-y-3 text-sm leading-relaxed text-ink/90">
            {summary ? (
              <>
                <p>{summary.text}</p>
                <p className="text-xs text-ink/70">
                  From <a href={summary.url} target="_blank" rel="noopener noreferrer" className="underline">Wikipedia</a> (CC BY-SA), a community-maintained source refreshed weekly.
                </p>
              </>
            ) : (
              <p>We don&apos;t have an overview for {destination.name} just yet.</p>
            )}
          </div>
        </section>

        {more.length > 0 && <PhotoGallery photos={more} name={destination.name} locationLabel={`In ${destination.name}`} />}

        <section className="rounded-2xl border border-border bg-white/80 px-6 py-6 shadow-sm backdrop-blur-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-semibold text-ink">Costs, visas and studying here</h2>
            <Provenance kind="unverified" />
          </div>
          <p className="text-sm leading-relaxed text-ink/90">
            We haven&apos;t confirmed this yet. Living costs, student visas and work rules change often, so the government&apos;s official study and immigration websites are the best place to check.
          </p>
        </section>

        <section className="rounded-2xl border border-gold/40 bg-accentLight px-6 py-5">
          <h2 className="font-serif text-lg font-semibold text-ink">Universities in {destination.name}</h2>
          <form action="/explore/university" method="get" className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input type="hidden" name="country" value={destination.name} />
            <label htmlFor="dest-uni" className="sr-only">University name</label>
            <input id="dest-uni" name="name" required maxLength={120} placeholder="Search a university by name" className="h-10 flex-1 rounded-md border border-input bg-white px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal" />
            <button type="submit" className="h-10 rounded-md bg-royal px-5 text-sm font-medium text-white hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2">
              Explore
            </button>
          </form>
        </section>
      </article>
    </main>
  );
}
