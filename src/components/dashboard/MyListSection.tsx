import Link from "next/link";
import { Bookmark } from "lucide-react";

import EmptyState from "@/components/dashboard/EmptyState";
import SaveButton from "@/components/recommendation/SaveButton";
import { recommendationPath, type RecommendationSnapshot } from "@/lib/saved-items";

interface MyListSectionProps {
  items: RecommendationSnapshot[];
  /** False when saved items couldn't be loaded. */
  available: boolean;
}

/** Dashboard "My List": recommendations the student chose to keep. */
export default function MyListSection({ items, available }: MyListSectionProps) {
  return (
    <section aria-labelledby="my-list-heading" className="mb-12">
      <h2 id="my-list-heading" className="mb-4 font-serif text-xl font-semibold text-ink">
        My List
      </h2>

      {!available ? (
        <p role="status" className="rounded-md bg-accentLight px-4 py-3 text-sm text-ink/80">
          My List isn&apos;t available just yet. Your recommendations are still safe in your past sessions below.
        </p>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="Nothing saved yet, and that's fine"
          description="When an option feels worth a second look, open it and choose Save to My List. It will wait for you here."
        />
      ) : (
        <ul className="space-y-3">
          {items.map(({ sessionId, index, recommendation }) => (
            <li
              key={`${sessionId}:${index}`}
              className="flex flex-col gap-3 rounded-xl border border-gold/40 border-l-4 border-l-gold bg-accentLight p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <Link
                href={recommendationPath(sessionId, index)}
                className="min-w-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
              >
                <p className="text-xs font-semibold uppercase tracking-widest text-royal">{recommendation.country}</p>
                <p className="break-words font-serif text-lg font-semibold text-ink">{recommendation.institution}</p>
                <p className="break-words text-sm text-ink/80">{recommendation.program}</p>
              </Link>
              <SaveButton sessionId={sessionId} index={index} initiallySaved compact />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
