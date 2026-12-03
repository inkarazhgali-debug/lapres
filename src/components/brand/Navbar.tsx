"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";
import { useQuestionnaire } from "@/stores/questionnaire";
import FleurMark from "@/components/brand/FleurMark";

const linkClass =
  "rounded-md px-3 py-2 text-sm font-medium text-ink transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2";

/**
 * Top navigation bar with the gold fleur-de-lis brand mark (Requirement 12.4).
 * On the sign-in page only the brand is shown; elsewhere (all signed-in
 * routes) it adds Dashboard and Sign out.
 */
export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState(false);
  const onAuthPage = pathname === "/auth" || pathname.startsWith("/auth/");

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setError(false);
    try {
      const { error } = await createClient().auth.signOut();
      if (error) throw error;
      // Clear in-memory answers so the next person on this device starts fresh.
      useQuestionnaire.getState().reset();
      router.replace("/auth");
      router.refresh();
    } catch (err) {
      console.error("Sign out failed:", err);
      setError(true);
      setSigningOut(false);
    }
  }

  return (
    <header className="relative z-20 border-b border-border/70 bg-cream/80 backdrop-blur-sm">
      <nav
        aria-label="Main"
        className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-3 px-4"
      >
        <Link
          href={onAuthPage ? "/auth" : "/dashboard"}
          className="flex items-center gap-2 rounded-md px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
        >
          <FleurMark size={32} />
          <span className="font-serif text-lg font-semibold text-ink">L&apos;Après</span>
        </Link>

        {!onAuthPage && (
          <div className="flex items-center gap-1">
            {error && (
              <span role="alert" className="mr-1 hidden text-xs text-red-600 sm:inline">
                Couldn&apos;t sign out. Try again.
              </span>
            )}
            <Link href="/dashboard" className={linkClass}>
              Dashboard
            </Link>
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              className={`${linkClass} disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {signingOut ? "Signing out…" : "Sign out"}
            </button>
          </div>
        )}
      </nav>
      {error && (
        <p role="alert" className="px-4 pb-2 text-right text-xs text-red-600 sm:hidden">
          Couldn&apos;t sign out. Try again.
        </p>
      )}
    </header>
  );
}
