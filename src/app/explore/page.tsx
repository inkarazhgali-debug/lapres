import Link from "next/link";
import type { Metadata } from "next";

import { COUNTRIES } from "@/lib/data/countries";

export const metadata: Metadata = {
  title: "Explore — L'Après",
  description: "Explore universities around the world, with photos and links to official websites.",
};

const field =
  "h-10 w-full rounded-md border border-input bg-white px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2";

/** /explore: public university search (no account needed). */
export default function ExplorePage({ searchParams }: { searchParams: { empty?: string } }) {
  return (
    <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-12">
      <header className="mb-8 text-center">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-royal">Explore</p>
        <h1 className="font-serif text-3xl font-semibold text-ink">Look around, at your own pace</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-ink/80">
          Search for a university you&apos;ve heard of, or one from your recommendations. We&apos;ll show photos, a short overview and the official website, with every detail labelled by where it came from.
        </p>
      </header>

      <form
        action="/explore/university"
        method="get"
        className="space-y-4 rounded-2xl border border-border bg-white/80 px-6 py-6 shadow-sm backdrop-blur-sm"
      >
        <div>
          <label htmlFor="explore-name" className="mb-1.5 block text-sm font-medium text-ink">
            University name
          </label>
          <input id="explore-name" name="name" required maxLength={120} placeholder="e.g. University of Toronto" className={field} />
        </div>
        <div>
          <label htmlFor="explore-country" className="mb-1.5 block text-sm font-medium text-ink">
            Country
          </label>
          <select id="explore-country" name="country" required defaultValue="" className={field}>
            <option value="" disabled>
              Choose a country
            </option>
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        {searchParams.empty && (
          <p role="status" className="text-sm text-ink/80">
            Please add both a university name and a country, and we&apos;ll take a look.
          </p>
        )}
        <button
          type="submit"
          className="rounded-md bg-royal px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
        >
          Explore this university
        </button>
      </form>

      <section className="mt-8 rounded-2xl border border-gold/40 border-l-4 border-l-gold bg-accentLight px-6 py-5 text-sm text-ink/85">
        <p className="font-serif text-base font-semibold text-ink">Not sure where to start?</p>
        <p className="mt-1">
          That&apos;s completely normal.{" "}
          <Link href="/questionnaire" className="font-medium text-royal underline underline-offset-2">
            Discover
          </Link>{" "}
          asks a few gentle questions and suggests universities and fields you might enjoy exploring.
        </p>
      </section>
    </main>
  );
}
