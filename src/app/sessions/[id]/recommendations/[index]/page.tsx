import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ExternalLink, MessageCircle } from "lucide-react";

import { askAboutUniversityPath } from "@/lib/explore";

import { createClient } from "@/lib/supabase/server";
import { recommendationResultSchema } from "@/lib/recommendation-stream";
import { resolveInstitution, type InstitutionRecord } from "@/lib/institutions/resolve";
import { logSupabaseError } from "@/lib/log-supabase-error";
import { UUID_RE, parseIndex, recommendationRef } from "@/lib/saved-items";

import Provenance, { type ProvenanceKind } from "@/components/recommendation/Provenance";
import SaveButton from "@/components/recommendation/SaveButton";
import PhotoGallery from "@/components/recommendation/PhotoGallery";

export const metadata: Metadata = {
  title: "Explore this option — L'Après",
};

const recommendationsSchema = recommendationResultSchema.shape.recommendations;

const linkButton =
  "inline-flex items-center gap-2 rounded-md border border-border bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2";

function Section({
  title,
  provenance,
  children,
}: {
  title: string;
  provenance: ProvenanceKind;
  children: React.ReactNode;
}) {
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

function OfficialSiteHint({ record }: { record: InstitutionRecord | null }) {
  return record?.officialWebsite ? (
    <p>
      We haven&apos;t confirmed this yet. The{" "}
      <a href={record.officialWebsite} target="_blank" rel="noopener noreferrer" className="font-medium text-royal underline underline-offset-2">
        official website
      </a>{" "}
      will have the latest details.
    </p>
  ) : (
    <p>
      We haven&apos;t confirmed this yet. The university&apos;s official website will have the latest details.
    </p>
  );
}

/**
 * /sessions/[id]/recommendations/[index]: one recommendation in depth.
 *
 * Works for every saved session, old or new: it reads the stored
 * recommendation as-is. Facts about the university come only from
 * community-sourced records (Wikidata, Wikipedia, Wikimedia Commons) and are
 * labelled as such; the AI's rationale and cost are labelled AI guidance; fees,
 * requirements and deadlines are never filled in from AI output.
 */
export default async function RecommendationDetailPage({
  params,
}: {
  params: { id: string; index: string };
}) {
  const index = parseIndex(params.index);
  if (!UUID_RE.test(params.id) || index === null) notFound();
  const sessionId = params.id.toLowerCase();

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) redirect("/auth");

  const { data, error } = await supabase
    .from("sessions")
    .select("id, recommendations")
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw new Error("Failed to load session.");
  if (!data) notFound();

  const parsed = recommendationsSchema.safeParse(data.recommendations);
  const recommendation = parsed.success ? parsed.data[index] : undefined;
  if (!recommendation) notFound();

  const [record, savedResult] = await Promise.all([
    resolveInstitution(recommendation.institution, recommendation.country).catch(() => null),
    supabase
      .from("saved_items")
      .select("id")
      .eq("user_id", user.id)
      .eq("kind", "recommendation")
      .eq("ref", recommendationRef(sessionId, index))
      .maybeSingle(),
  ]);

  if (savedResult.error) logSupabaseError("myList.loadSavedState", savedResult.error);
  const saveAvailable = !savedResult.error;
  const isSaved = !!savedResult.data;

  return (
    <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-10">
      <Link href={`/sessions/${sessionId}`} className="mb-6 inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-royal hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to your recommendations
      </Link>

      <article className="space-y-6">
        <header className="overflow-hidden rounded-2xl border border-gold/40 border-l-4 border-l-gold bg-accentLight shadow-sm">
          {record?.image && (
            <figure className="relative">
              <Image
                src={record.image.src}
                alt={`${record.name}`}
                width={record.image.width}
                height={record.image.height}
                sizes="(min-width: 768px) 768px, 100vw"
                className="h-56 w-full object-cover sm:h-72"
                priority
              />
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
              {record?.location ? `${record.location} · ${recommendation.country}` : recommendation.country}
            </p>
            <h1 className="mt-1 break-words font-serif text-3xl font-semibold text-ink">{recommendation.institution}</h1>
            <p className="mt-1 text-base font-medium text-ink/80">{recommendation.program}</p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <SaveButton sessionId={sessionId} index={index} initiallySaved={isSaved} available={saveAvailable} />
              {record?.officialWebsite && (
                <a href={record.officialWebsite} target="_blank" rel="noopener noreferrer" className={linkButton}>
                  Official website
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              )}
              <Link href={askAboutUniversityPath(recommendation.institution, recommendation.country)} className={linkButton}>
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Ask about this option
              </Link>
            </div>
          </div>
        </header>

        <p className="text-center text-sm text-ink/75">
          You don&apos;t need to have everything figured out yet. Take what&apos;s useful here and leave the rest.
        </p>

        {record && record.gallery.length > 1 && <PhotoGallery photos={record.gallery.slice(1)} name={record.name} />}

        <Section title="Why this could suit you" provenance="ai">
          <p>{recommendation.rationale}</p>
          <p className="text-xs text-ink/70">
            Written by AI from your answers. It may be inaccurate, so treat it as a starting point.
          </p>
        </Section>

        <Section title="About the university" provenance={record?.summary || record?.description ? "community" : "unverified"}>
          {record ? (
            <>
              {record.summary ? <p>{record.summary.text}</p> : record.description && <p>{record.description}</p>}
              {record.foundedYear && <p>Founded: {record.foundedYear}</p>}
              <p className="text-xs text-ink/70">
                From{" "}
                {record.summary && (
                  <>
                    <a href={record.summary.url} target="_blank" rel="noopener noreferrer" className="underline">Wikipedia</a> (CC BY-SA) and{" "}
                  </>
                )}
                <a href={record.wikidataUrl} target="_blank" rel="noopener noreferrer" className="underline">Wikidata</a>, community-maintained sources refreshed weekly. Not an official university source.
              </p>
            </>
          ) : (
            <p>
              We couldn&apos;t confidently match this suggestion to a university record, so we&apos;re only showing what the AI suggested. It&apos;s worth searching for the university&apos;s official website before relying on any details.
            </p>
          )}
        </Section>

        <Section title="Costs" provenance="ai">
          <dl className="flex flex-wrap items-baseline gap-x-2">
            <dt className="text-ink/70">Estimated annual cost:</dt>
            <dd className="font-semibold text-royal">{recommendation.annualCost}</dd>
          </dl>
          <p className="text-xs text-ink/70">
            This is an AI estimate, not an official fee. Tuition and living costs change by programme and year.
          </p>
          <OfficialSiteHint record={record} />
        </Section>

        <Section title="Admission and language requirements" provenance="unverified">
          <OfficialSiteHint record={record} />
        </Section>

        <Section title="Application dates and deadlines" provenance="unverified">
          <OfficialSiteHint record={record} />
          <p className="text-xs text-ink/70">There&apos;s no rush. Deadlines usually come round every year.</p>
        </Section>

        <Section title="Scholarships and career opportunities" provenance="unverified">
          <OfficialSiteHint record={record} />
        </Section>
      </article>
    </main>
  );
}
