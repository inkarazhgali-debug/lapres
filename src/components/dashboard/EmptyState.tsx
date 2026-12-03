import Link from "next/link";
import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: { href: string; label: string };
}

/** Reusable empty-state block with an icon and an optional call to action. */
export default function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="break-words rounded-2xl border border-dashed border-gold/50 bg-white/70 px-6 py-10 text-center backdrop-blur-sm">
      <Icon aria-hidden="true" className="mx-auto h-8 w-8 text-royal" strokeWidth={1.5} />
      <h3 className="mt-3 font-serif text-lg font-semibold text-ink">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-ink/70">{description}</p>
      {action && (
        <Link
          href={action.href}
          className="mt-5 inline-block rounded-md bg-royal px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
