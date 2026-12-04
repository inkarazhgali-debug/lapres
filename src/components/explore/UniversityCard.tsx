import Link from "next/link";

import CardImage from "@/components/media/CardImage";
import { resolveInstitution } from "@/lib/institutions/resolve";

/**
 * A university card with its own main photo (Wikidata P18) when the
 * institution is confidently matched; otherwise the branded fallback.
 */
export default async function UniversityCard({
  institution,
  country,
  detail,
  href,
}: {
  institution: string;
  country: string;
  detail?: string;
  href: string;
}) {
  const record = await resolveInstitution(institution, country).catch(() => null);
  return (
    <Link
      href={href}
      className="group block h-full overflow-hidden rounded-xl border border-gold/40 bg-white shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
    >
      <CardImage photo={record?.image} alt={record?.name ?? institution} label={record?.image ? "University" : undefined} />
      <div className="px-4 py-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-royal">
          {record?.location ? `${record.location} · ${country}` : country}
        </p>
        <p className="break-words font-serif text-base font-semibold text-ink group-hover:text-royal">{institution}</p>
        {detail && <p className="mt-0.5 break-words text-sm text-ink/75">{detail}</p>}
      </div>
    </Link>
  );
}

export function UniversityCardSkeleton() {
  return <div aria-hidden="true" className="h-[13.5rem] animate-pulse rounded-xl border border-border bg-accentLight/60" />;
}
