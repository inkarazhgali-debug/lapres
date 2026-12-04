import { cn } from "@/lib/utils";

export type ProvenanceKind = "verified" | "community" | "ai" | "unverified";

const LABELS: Record<ProvenanceKind, string> = {
  verified: "Verified",
  community: "Community-sourced",
  ai: "AI guidance",
  unverified: "Not yet verified",
};

const STYLES: Record<ProvenanceKind, string> = {
  verified: "border-royal/40 bg-royal/10 text-royal",
  community: "border-mist/60 bg-white text-ink/80",
  ai: "border-gold/50 bg-accentLight text-ink",
  unverified: "border-border bg-cream text-ink/70",
};

/**
 * The label every piece of information carries (discovery spec, trust model):
 * where it came from, so students can tell facts from suggestions.
 */
export default function Provenance({ kind, className }: { kind: ProvenanceKind; className?: string }) {
  return (
    <span
      data-provenance={kind}
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider",
        STYLES[kind],
        className
      )}
    >
      {LABELS[kind]}
    </span>
  );
}
