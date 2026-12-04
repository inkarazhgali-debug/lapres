"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";
import { useQuestionnaire } from "@/stores/questionnaire";
import FleurMark from "@/components/brand/FleurMark";
import { cn } from "@/lib/utils";

const linkClass =
  "whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2";

/** Main sections. `href: null` marks a section that isn't built yet. */
export const NAV_ITEMS: { label: string; href: string | null; match?: string[]; soon?: string }[] = [
  { label: "Discover", href: "/questionnaire", match: ["/questionnaire", "/results"] },
  { label: "Explore", href: "/explore", match: ["/explore"] },
  { label: "Ask", href: "/ask", match: ["/ask"] },
  {
    label: "Opportunities",
    href: null,
    soon: "Coming soon: internships, scholarships and graduate opportunities",
  },
  { label: "My Journey", href: "/dashboard", match: ["/dashboard", "/sessions"] },
];

/**
 * Top navigation with the gold fleur-de-lis brand mark (Requirement 12.4).
 * Sections that aren't built yet are shown as "Soon", not as links, so
 * nothing pretends to work. On the sign-in page only the brand is shown.
 */
export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState(false);
  const onAuthPage = pathname === "/auth" || pathname.startsWith("/auth/");

  useEffect(() => {
    let active = true;
    createClient()
      .auth.getUser()
      .then(({ data }) => active && setSignedIn(!!data.user))
      .catch(() => active && setSignedIn(false));
    return () => {
      active = false;
    };
  }, [pathname]);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setError(false);
    try {
      const { error } = await createClient().auth.signOut();
      if (error) throw error;
      // Clear in-memory answers so the next person on this device starts fresh.
      useQuestionnaire.getState().reset();
      setSignedIn(false);
      router.replace("/auth");
      router.refresh();
    } catch (err) {
      console.error("Sign out failed:", err);
      setError(true);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="relative z-20 border-b border-border/70 bg-cream/80 backdrop-blur-sm">
      <nav aria-label="Main" className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-3 px-4 py-2 sm:h-16 sm:flex-nowrap sm:py-0">
        <Link
          href={signedIn ? "/dashboard" : "/explore"}
          className="flex items-center gap-2 rounded-md px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
        >
          <FleurMark size={32} />
          <span className="font-serif text-lg font-semibold text-ink">L&apos;Après</span>
        </Link>

        {!onAuthPage && (
          <div className="order-last -mx-1 flex w-full items-center gap-1 overflow-x-auto pb-1 sm:order-none sm:mx-0 sm:w-auto sm:pb-0">
            {NAV_ITEMS.map((item) =>
              item.href ? (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={item.match?.some((m) => pathname.startsWith(m)) ? "page" : undefined}
                  className={cn(linkClass, item.match?.some((m) => pathname.startsWith(m)) && "bg-accentLight text-royal")}
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  key={item.label}
                  aria-disabled="true"
                  title={item.soon}
                  className="group relative inline-flex cursor-default items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium text-ink/50"
                >
                  {item.label}
                  <span className="rounded-full border border-gold/50 bg-accentLight px-1.5 text-[10px] font-semibold uppercase tracking-wider text-ink/70">Soon</span>
                  <span className="sr-only">: {item.soon}</span>
                </span>
              )
            )}
          </div>
        )}

        {!onAuthPage && signedIn !== null && (
          <div className="flex items-center gap-1">
            {error && (
              <span role="alert" className="mr-1 text-xs text-red-600">
                Couldn&apos;t sign out. Try again.
              </span>
            )}
            {signedIn ? (
              <button type="button" onClick={signOut} disabled={signingOut} className={`${linkClass} disabled:cursor-not-allowed disabled:opacity-50`}>
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            ) : (
              <Link href="/auth" className={`${linkClass} border border-border bg-white`}>
                Sign in
              </Link>
            )}
          </div>
        )}
      </nav>
    </header>
  );
}
