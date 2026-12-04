import Image from "next/image";

import type { Photo } from "@/lib/institutions/resolve";
import Provenance from "@/components/recommendation/Provenance";

/**
 * Attributed photos from Wikimedia Commons. Location photos are captioned as
 * the location, never as the university. Renders nothing when there are no
 * photos, so no placeholder is ever shown as if it were the campus.
 */
export default function PhotoGallery({
  photos,
  name,
  locationLabel = "The surrounding area",
}: {
  photos: Photo[];
  name: string;
  /** Label for location photos, e.g. "The destination" on country pages. */
  locationLabel?: string;
}) {
  if (photos.length === 0) return null;

  return (
    <section aria-labelledby="photos-heading" className="rounded-2xl border border-border bg-white/80 px-6 py-6 shadow-sm backdrop-blur-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="photos-heading" className="font-serif text-lg font-semibold text-ink">Photos</h2>
        <Provenance kind="community" />
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {photos.map((photo) => (
          <li key={photo.pageUrl} className="overflow-hidden rounded-lg border border-border bg-cream">
            <Image
              src={photo.src}
              alt={photo.subject === "location" ? (photo.caption ?? "Where the university is located") : (photo.caption ?? name)}
              width={photo.width}
              height={photo.height}
              sizes="(min-width: 640px) 360px, 100vw"
              className="h-48 w-full object-cover"
            />
            <div className="space-y-0.5 px-3 py-2 text-[11px] leading-snug text-ink/75">
              {photo.subject === "location" && (
                <p className="font-semibold uppercase tracking-wider text-royal">{locationLabel}</p>
              )}
              {photo.caption && <p className="line-clamp-2 text-ink/85">{photo.caption}</p>}
              <p>
                <a href={photo.pageUrl} target="_blank" rel="noopener noreferrer" className="underline">
                  {photo.author ?? "Wikimedia Commons"}
                </a>
                {photo.licence ? ` · ${photo.licence}` : ""} · Wikimedia Commons
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
