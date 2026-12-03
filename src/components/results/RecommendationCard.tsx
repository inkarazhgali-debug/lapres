import type { Recommendation } from "@/lib/schemas";

interface RecommendationCardProps {
  recommendation: Recommendation;
}

/**
 * One university recommendation.
 * Shows country, institution, program, fit rationale, and annual cost on an
 * accent-light card with a gold accent border (Requirement 9.3).
 */
export default function RecommendationCard({
  recommendation,
}: RecommendationCardProps) {
  const { country, institution, program, rationale, annualCost } =
    recommendation;

  return (
    <article className="min-w-0 break-words rounded-xl border border-gold/40 border-l-4 border-l-gold bg-accentLight p-6 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-widest text-royal">
        {country}
      </p>
      <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
        {institution}
      </h3>
      <p className="mt-0.5 text-sm font-medium text-ink/80">{program}</p>

      <p className="mt-4 text-sm leading-relaxed text-ink/90">{rationale}</p>

      <dl className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 border-t border-gold/30 pt-3 text-sm">
        <dt className="text-ink/70">Estimated annual cost</dt>
        <dd className="font-semibold text-royal">{annualCost}</dd>
      </dl>
    </article>
  );
}
