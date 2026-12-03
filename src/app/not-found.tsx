import Link from "next/link";

/** Branded 404 page for unknown routes and missing or inaccessible sessions. */
export default function NotFound() {
  return (
    <main className="relative z-10 mx-auto w-full max-w-xl px-4 py-20 text-center">
      <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-royal">
        Page not found
      </p>
      <h1 className="font-serif text-3xl font-semibold text-ink">
        We couldn&apos;t find that page
      </h1>
      <p className="mt-3 text-sm text-ink/70">
        It may have moved, or the link may be incorrect.
      </p>
      <Link
        href="/dashboard"
        className="mt-6 inline-block rounded-md bg-royal px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
      >
        Go to Dashboard
      </Link>
    </main>
  );
}
