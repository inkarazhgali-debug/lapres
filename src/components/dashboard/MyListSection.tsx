import Link from "next/link";
import { Bookmark } from "lucide-react";

import EmptyState from "@/components/dashboard/EmptyState";
import CardImage from "@/components/media/CardImage";
import SaveButton from "@/components/recommendation/SaveButton";
import type { Photo } from "@/lib/institutions/resolve";
import { recommendationPath, type OpportunitySnapshot, type RecommendationSnapshot } from "@/lib/saved-items";

/** A saved recommendation plus the university's own photo, if one was found. */
export type MyListItem = RecommendationSnapshot & { photo: Photo | null };

interface MyListSectionProps {
  items: MyListItem[];
  /** Saved opportunities from the curated catalogue. */
  opportunities?: OpportunitySnapshot[];
  /** False when saved items couldn't be loaded. */
  available: boolean;
}

/**
 * Dashboard "My List": recommendations the student chose to keep. Photos are
 * resolved by the page beforehand; without one, the card shows the branded
 * fallback rather than any stand-in image.
 */
export default function MyListSection({ items, opportunities = [], available }: MyListSectionProps) {
  return (
    <section aria-labelledby="my-list-heading" className="mb-12">
      <h2 id="my-list-heading" className="mb-4 font-serif text-xl font-semibold text-ink">
        My List
      </h2>

      {!available ? (
        <p role="status" className="rounded-md bg-accentLight px-4 py-3 text-sm text-ink/80">
          My List isn&apos;t available just yet. Your recommendations are still safe in your past sessions below.
        </p>
      ) : items.length === 0 && opportunities.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="Nothing saved yet, and that's fine"
          description="When an option feels worth a second look, open it and choose Save to My List. It will wait for you here."
          action={{ href: "/explore", label: "Browse Explore" }}
        />
      ) : (
        <>
        {opportunities.length > 0 && (
          <ul aria-label="Saved opportunities" className="mb-4 grid gap-3 sm:grid-cols-2">
            {opportunities.map((o) => (
              <li key={o.slug} className="flex flex-col gap-3 rounded-xl border border-gold/40 border-t-4 border-t-gold bg-white p-4 shadow-sm">
                <Link href={`/opportunities/${o.slug}`} className="min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2">
                  <p className="text-xs font-semibold uppercase tracking-widest text-royal">Opportunity</p>
                  <p className="break-words font-serif text-lg font-semibold text-ink hover:text-royal">{o.name}</p>
                  <p className="break-words text-sm text-ink/80">{o.provider}</p>
                </Link>
                <div className="mt-auto">
                  <SaveButton opportunitySlug={o.slug} initiallySaved compact />
                </div>
              </li>
            ))}
          </ul>
        )}
        {items.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2">
          {items.map(({ sessionId, index, recommendation, photo }) => (
            <li key={`${sessionId}:${index}`} className="flex flex-col overflow-hidden rounded-xl border border-gold/40 bg-white shadow-sm">
              <CardImage photo={photo} alt={recommendation.institution} label={photo ? "University" : undefined} />
              <div className="flex flex-1 flex-col gap-3 p-4">
                <Link
                  href={recommendationPath(sessionId, index)}
                  className="min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
                >
                  <p className="text-xs font-semibold uppercase tracking-widest text-royal">{recommendation.country}</p>
                  <p className="break-words font-serif text-lg font-semibold text-ink hover:text-royal">{recommendation.institution}</p>
                  <p className="break-words text-sm text-ink/80">{recommendation.program}</p>
                </Link>
                <div className="mt-auto">
                  <SaveButton sessionId={sessionId} index={index} initiallySaved compact />
                </div>
              </div>
            </li>
          ))}
        </ul>
        )}
        </>
      )}
    </section>
  );
}
