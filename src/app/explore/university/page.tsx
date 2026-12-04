import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ExternalLink, MessageCircle } from "lucide-react";

import { askAboutUniversityPath, parseExploreQuery } from "@/lib/explore";
import { resolveInstitution } from "@/lib/institutions/resolve";
import Provenance, { type ProvenanceKind } from "@/components/recommendation/Provenance";
import PhotoGallery from "@/components/recommendation/PhotoGallery";

export const metadata: Metadata = {
  title: "University profile — L'Après",
};

function Section({ title, provenance, children }: { title: string; provenance: ProvenanceKind; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-white/80 px-6 py-6 shadow-sm backdrop-blur-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-serif text-lg font-semibold text-ink">{title}</h2>
        <Provenance kind={provenance} />
      </div>
      <div className="space-y-3 text-sm leading-relaxed text-ink/90">{children}</div>
    </section>
  );
}

/**
 * /explore/university?name=&country=: public university profile.
 * Facts are community-sourced (Wikidata, Wikipedia, Wikimedia Commons) and
 * labelled; programmes, fees, requirements and deadlines are never filled in.
 */
export default async function ExploreUniversityPage({
  searchParams,
}: {
  searchParams: { name?: string | string[]; country?: string | string[] };
}) {
  const query = parseExploreQuery(searchParams);
  if (!query) redirect("/explore?empty=1");

  const record = await resolveInstitution(query.name, query.country).catch(() => null);
  const officialHint = record?.officialWebsite ? (
    <p>
      We haven&apos;t confirmed this yet. The{" "}
      <a href={record.officialWebsite} target="_blank" rel="noopener noreferrer" className="font-medium text-royal underline underline-offset-2">
        official website
      </a>{" "}
      lists current programmes and how to apply.
    </p>
  ) : (
    <p>We haven&apos;t confirmed this yet. The university&apos;s official website will have current details.</p>
  );

  return (
    <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-10">
      <Link href="/explore" className="mb-6 inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-royal hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Explore another university
      </Link>

      {!record ? (
        <section className="rounded-2xl border border-border border-l-4 border-l-royal bg-white/80 px-6 py-6 shadow-sm">
          <h1 className="font-serif text-2xl font-semibold text-ink">We haven&apos;t found the right match yet</h1>
          <p className="mt-2 text-sm text-ink/85">
            We couldn&apos;t confidently find &ldquo;{query.name}&rdquo; in {query.country}, so we&apos;d rather not show details that might belong to a different place. That&apos;s okay. Try the university&apos;s full official name, or check the country.
          </p>
        </section>
      ) : (
        <article className="space-y-6">
          <header className="overflow-hidden rounded-2xl border border-gold/40 border-l-4 border-l-gold bg-accentLight shadow-sm">
            {record.image && (
              <figure>
                <Image src={record.image.src} alt={record.name} width={record.image.width} height={record.image.height} sizes="(min-width: 768px) 768px, 100vw" className="h-56 w-full object-cover sm:h-72" priority />
                <figcaption className="bg-ink/70 px-3 py-1 text-[11px] text-white">
                  Photo:{" "}
                  <a href={record.image.pageUrl} target="_blank" rel="noopener noreferrer" className="underline">
                    {record.image.author ?? "Wikimedia Commons"}
                  </a>
                  {record.image.licence ? ` · ${record.image.licence}` : ""} · via Wikimedia Commons
                </figcaption>
              </figure>
            )}
            <div className="p-6">
              <p className="text-xs font-semibold uppercase tracking-widest text-royal">
                {record.location ? `${record.location} · ${query.country}` : query.country}
              </p>
              <h1 className="mt-1 break-words font-serif text-3xl font-semibold text-ink">{record.name}</h1>
              {record.foundedYear && <p className="mt-1 text-sm text-ink/80">Founded {record.foundedYear}</p>}
              <div className="mt-4 flex flex-wrap gap-3">
                {record.officialWebsite && (
                  <a href={record.officialWebsite} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-md border border-border bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2">
                    Official website
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
                <Link href={askAboutUniversityPath(query.name, query.country)} className="inline-flex items-center gap-2 rounded-md bg-royal px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2">
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Ask about this university
                </Link>
              </div>
            </div>
          </header>

          <Section title="About the university" provenance={record.summary || record.description ? "community" : "unverified"}>
            {record.summary ? <p>{record.summary.text}</p> : record.description ? <p>{record.description}</p> : <p>We don&apos;t have an overview for this university yet.</p>}
            <p className="text-xs text-ink/70">
              From{" "}
              {record.summary && (
                <>
                  <a href={record.summary.url} target="_blank" rel="noopener noreferrer" className="underline">Wikipedia</a> (CC BY-SA) and{" "}
                </>
              )}
              <a href={record.wikidataUrl} target="_blank" rel="noopener noreferrer" className="underline">Wikidata</a>, community-maintained sources refreshed weekly. Not an official university source.
            </p>
          </Section>

          {record.gallery.length > 1 && <PhotoGallery photos={record.gallery.slice(1)} name={record.name} />}

          <Section title="Programmes" provenance="unverified">{officialHint}</Section>
          <Section title="Admissions, costs and deadlines" provenance="unverified">
            {officialHint}
            <p className="text-xs text-ink/70">There&apos;s no rush. Take your time comparing places.</p>
          </Section>
        </article>
      )}
    </main>
  );
}
