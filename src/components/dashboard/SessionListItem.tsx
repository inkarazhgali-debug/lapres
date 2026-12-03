import Link from "next/link";

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** Formats a session timestamp as a UTC date, e.g. "3 December 2026". */
export function formatSessionDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "Unknown date" : DATE_FORMAT.format(date);
}

interface SessionListItemProps {
  id: string;
  created_at: string;
  narrative: string;
}

/** One past session in the dashboard list, linking to /sessions/[id]. */
export default function SessionListItem({
  id,
  created_at,
  narrative,
}: SessionListItemProps) {
  return (
    <li>
      <Link
        href={`/sessions/${encodeURIComponent(id)}`}
        className="block min-w-0 break-words rounded-xl border border-border bg-white/80 p-5 shadow-sm backdrop-blur-sm transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
      >
        <time
          dateTime={created_at}
          className="text-xs font-semibold uppercase tracking-widest text-royal"
        >
          {formatSessionDate(created_at)}
        </time>
        <p className="mt-2 line-clamp-2 font-serif text-base leading-relaxed text-ink">
          {narrative}
        </p>
        <span className="mt-3 inline-block text-sm font-medium text-royal">
          View session <span aria-hidden="true">→</span>
        </span>
      </Link>
    </li>
  );
}
