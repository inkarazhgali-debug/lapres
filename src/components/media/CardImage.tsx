import Image from "next/image";

import FleurMark from "@/components/brand/FleurMark";
import type { Photo } from "@/lib/institutions/resolve";
import { cn } from "@/lib/utils";

/**
 * Card header image with a compact credit line. Without a photo it shows a
 * soft branded fallback, never a stand-in photo.
 */
export default function CardImage({
  photo,
  alt,
  label,
  className,
}: {
  photo: Photo | null | undefined;
  alt: string;
  /** What the image represents, e.g. "Capital city" or "University". */
  label?: string;
  className?: string;
}) {
  if (!photo) {
    return (
      <div aria-hidden="true" className={cn("flex h-36 items-center justify-center bg-gradient-to-br from-accentLight via-cream to-gold/20", className)}>
        <FleurMark size={40} />
      </div>
    );
  }
  return (
    <figure className={cn("relative", className)}>
      <Image src={photo.src} alt={alt} width={photo.width} height={photo.height} sizes="(min-width: 768px) 320px, 100vw" className="h-36 w-full object-cover" />
      {label && (
        <span className="absolute left-2 top-2 rounded-full bg-ink/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
          {label}
        </span>
      )}
      <figcaption className="truncate bg-ink/75 px-2 py-0.5 text-[10px] text-white">
        <a href={photo.pageUrl} target="_blank" rel="noopener noreferrer" className="underline">
          {photo.author ?? "Wikimedia Commons"}
        </a>
        {photo.licence ? ` · ${photo.licence}` : ""} · Wikimedia Commons
      </figcaption>
    </figure>
  );
}
