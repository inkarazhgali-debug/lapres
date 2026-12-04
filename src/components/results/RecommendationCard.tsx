import Link from "next/link";
import { ArrowRight } from "lucide-react";

import type { Recommendation } from "@/lib/schemas";

interface RecommendationCardProps {
  recommendation: Recommendation;
  /** Detail page for this recommendation. Omitted until the session is saved. */
  href?: string;
}

/**
 * One university recommendation.
 * Shows country, institution, program, fit rationale, and annual cost on an
 * accent-light card with a gold accent border (Requirement 9.3). With `href`
 * the whole card opens its detail page (discovery spec, Requirement 1).
 */
export default function RecommendationCard({
  recommendation,
  href,
}: RecommendationCardProps) {
  const { country, institution, program, rationale, annualCost } =
    recommendation;

  const body = (
    <>
      <p className="text-xs font-semibold uppercase tracking-widest text-royal">
        {country}
      </p>
      <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
        {institution}
      </h3>
      <p className="mt-0.5 text-sm font-medium text-ink/80">{program}</p>

      <p className="mt-4 text-sm leading-relaxed text-ink/90">{rationale}</p>

      <dl className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 border-t border-gold/30 pt-3 text-sm">
        <dt className="text-ink/70">Estimated annual cost (AI estimate)</dt>
        <dd className="font-semibold text-royal">{annualCost}</dd>
      </dl>

      {href && (
        <p className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-royal">
          Explore this option
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </p>
      )}
    </>
  );

  const base =
    "min-w-0 break-words rounded-xl border border-gold/40 border-l-4 border-l-gold bg-accentLight p-6 shadow-sm";

  if (!href) return <article className={base}>{body}</article>;

  return (
    <article className="min-w-0">
      <Link
        href={href}
        aria-label={`Explore ${institution}: ${program}`}
        className={`group block ${base} transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2`}
      >
        {body}
      </Link>
    </article>
  );
}
