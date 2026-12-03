import { cn } from "@/lib/utils";

interface NarrativeStreamProps {
  /** The narrative text received so far (or the full saved narrative). */
  text: string;
  /**
   * True while text is still arriving: shows a blinking cursor.
   * Omit or pass false for a static, fully loaded narrative.
   */
  isLoading?: boolean;
  className?: string;
}

/**
 * Serif narrative text with a blinking cursor while streaming.
 * Used live on /results and in static mode on the session detail page.
 */
export default function NarrativeStream({
  text,
  isLoading = false,
  className,
}: NarrativeStreamProps) {
  return (
    <p
      aria-live="polite"
      aria-busy={isLoading}
      className={cn(
        "whitespace-pre-wrap font-serif text-lg leading-relaxed text-ink",
        className
      )}
    >
      {text}
      {isLoading && (
        <span
          aria-hidden="true"
          className="ml-0.5 inline-block h-[1.1em] w-[2px] translate-y-[0.2em] animate-pulse bg-royal motion-reduce:animate-none"
        />
      )}
    </p>
  );
}
