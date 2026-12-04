import Link from "next/link";

import CardImage from "@/components/media/CardImage";
import { DESTINATIONS } from "@/lib/data/destinations";
import { getDestinationMedia } from "@/lib/media/images";

export function destinationPath(country: string) {
  return `/explore/destination?${new URLSearchParams({ country })}`;
}

/** Destination cards with capital-city photos (server component). */
export default async function DestinationGrid() {
  const media = await getDestinationMedia(DESTINATIONS).catch(() => new Map());
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {DESTINATIONS.map((d) => {
        const m = media.get(d.name);
        return (
          <li key={d.name}>
            <Link
              href={destinationPath(d.name)}
              className="group block overflow-hidden rounded-xl border border-gold/40 bg-white shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
            >
              <CardImage photo={m?.capitalPhoto} alt={m?.capitalPhoto?.caption ?? d.name} label={m?.capital && m.capital !== d.name ? `Capital · ${m.capital}` : undefined} />
              <div className="px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-royal">{d.region}</p>
                <p className="font-serif text-lg font-semibold text-ink group-hover:text-royal">{d.name}</p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function DestinationGridSkeleton() {
  return (
    <ul aria-hidden="true" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="h-[13.5rem] animate-pulse rounded-xl border border-border bg-accentLight/60" />
      ))}
    </ul>
  );
}
