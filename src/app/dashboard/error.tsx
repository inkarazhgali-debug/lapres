"use client";

import { startTransition, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

/** Error boundary for /dashboard: shown when loading the dashboard data fails. */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error("Dashboard failed to load:", error);
  }, [error]);

  function retry() {
    // Re-fetch the Server Component data, then re-render the segment.
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-12">
      <section
        role="alert"
        className="rounded-2xl border border-border border-l-4 border-l-royal bg-white/80 px-6 py-6 text-center shadow-sm backdrop-blur-sm"
      >
        <h1 className="font-serif text-lg font-semibold text-ink">
          We couldn&apos;t load your dashboard
        </h1>
        <p className="mt-1 text-sm text-ink/80">
          Please check your connection and try again.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={retry}
            className="rounded-md bg-royal px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
          >
            Try Again
          </button>
          <Link
            href="/questionnaire"
            className="rounded-md border border-border bg-white px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
          >
            Go to Questionnaire
          </Link>
        </div>
      </section>
    </main>
  );
}
