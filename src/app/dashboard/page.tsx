import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { Compass, ScrollText } from "lucide-react";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { allAnswersSchema } from "@/lib/schemas";
import { logSupabaseError } from "@/lib/log-supabase-error";
import { opportunitySnapshotSchema, recommendationSnapshotSchema, type OpportunitySnapshot } from "@/lib/saved-items";
import { resolveInstitution } from "@/lib/institutions/resolve";
import MyListSection, { type MyListItem } from "@/components/dashboard/MyListSection";
import JourneyProgress from "@/components/dashboard/JourneyProgress";

import EmptyState from "@/components/dashboard/EmptyState";
import ProfileSummary from "@/components/dashboard/ProfileSummary";
import SessionListItem from "@/components/dashboard/SessionListItem";
import StartFreshButton from "@/components/dashboard/StartFreshButton";

export const metadata: Metadata = {
  title: "Dashboard — L'Après",
};

/** The columns the list needs; full answers and recommendations aren't fetched here. */
const sessionListRowSchema = z.object({
  id: z.string().min(1),
  created_at: z.string().min(1),
  narrative: z.string(),
});

/** The user's display name from their auth metadata, falling back to their email. */
function displayNameOf(user: { email?: string; user_metadata?: Record<string, unknown> }): string {
  const meta = user.user_metadata ?? {};
  for (const key of ["full_name", "name"]) {
    const value = meta[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return user.email ?? "there";
}

/**
 * /dashboard: greeting, current answers, and past sessions.
 * Server Component. Ownership comes from the authenticated user (getUser),
 * enforced again by row-level security; nothing here trusts client input.
 * Database failures are thrown to the segment's error boundary.
 *
 * Requirements: 10.1–10.6, 10.9
 */
/** How many My List cards get a photo lookup (keeps first loads quick). */
const MY_LIST_PHOTO_LIMIT = 6;

/**
 * Loads My List and, for the first few items, each university's own photo.
 * Runs alongside the other dashboard queries. Photo lookups use the
 * resolver's 4-second timeout and fall back to null on any failure; My List
 * itself is optional, so a failure here never breaks the dashboard (for
 * example before migration 003 is applied).
 */
async function loadMyList(
  supabase: ReturnType<typeof createClient>,
  userId: string
): Promise<{ available: boolean; items: MyListItem[]; opportunities: OpportunitySnapshot[] }> {
  const { data, error } = await supabase
    .from("saved_items")
    .select("kind, ref, snapshot, created_at")
    .eq("user_id", userId)
    .in("kind", ["recommendation", "opportunity"])
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    logSupabaseError("dashboard.loadMyList", error);
    return { available: false, items: [], opportunities: [] };
  }

  const rows = data ?? [];
  const opportunities = rows.flatMap((row) => {
    if (row.kind !== "opportunity") return [];
    const parsed = opportunitySnapshotSchema.safeParse(row.snapshot);
    return parsed.success ? [parsed.data] : [];
  });
  const snapshots = rows.flatMap((row) => {
    if (row.kind && row.kind !== "recommendation") return [];
    const parsed = recommendationSnapshotSchema.safeParse(row.snapshot);
    return parsed.success ? [parsed.data] : [];
  });
  const photos = await Promise.all(
    snapshots.slice(0, MY_LIST_PHOTO_LIMIT).map(({ recommendation }) =>
      resolveInstitution(recommendation.institution, recommendation.country)
        .then((record) => record?.image ?? null)
        .catch(() => null)
    )
  );
  return { available: true, items: snapshots.map((s, i) => ({ ...s, photo: photos[i] ?? null })), opportunities };
}

export default async function DashboardPage() {
  const supabase = createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  // The middleware already guards this route; this is defence in depth.
  if (authError || !user) redirect("/auth");

  const [profileResult, sessionsResult, myList, askedResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("answers")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("sessions")
      .select("id, created_at, narrative")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    loadMyList(supabase, user.id),
    // Only whether Ask was ever used; message contents are never stored.
    supabase.from("assistant_usage").select("day").eq("user_id", user.id).limit(1),
  ]);
  const savedItems = myList.items;

  // The real cause is logged server-side (code and message only); users only
  // ever see the generic error boundary.
  if (profileResult.error) {
    logSupabaseError("dashboard.loadProfile", profileResult.error);
    throw new Error("Failed to load profile.");
  }
  if (sessionsResult.error) {
    logSupabaseError("dashboard.loadSessions", sessionsResult.error);
    throw new Error("Failed to load sessions.");
  }

  const storedAnswers = profileResult.data?.answers ?? null;
  const parsedAnswers =
    storedAnswers === null ? null : allAnswersSchema.safeParse(storedAnswers);

  const rows = sessionsResult.data ?? [];
  const sessions = rows.flatMap((row) => {
    const parsed = sessionListRowSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
  const unreadableSessions = rows.length - sessions.length;

  return (
    <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-12">
      <header className="mb-10">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-royal">
          Your dashboard
        </p>
        <h1 className="break-words font-serif text-3xl font-semibold text-ink">
          Welcome, {displayNameOf(user)}
        </h1>
      </header>

      <JourneyProgress
        hasAnswers={!!parsedAnswers?.success}
        sessionCount={sessions.length}
        savedCount={savedItems.length}
        hasAsked={!askedResult.error && (askedResult.data?.length ?? 0) > 0}
      />

      <section aria-labelledby="answers-heading" className="mb-12">
        <h2 id="answers-heading" className="mb-4 font-serif text-xl font-semibold text-ink">
          Your answers
        </h2>
        {parsedAnswers === null ? (
          <EmptyState
            icon={Compass}
            title="Begin your assessment"
            description="Answer four short steps about your studies, interests, budget, and destinations to receive personalised recommendations."
            action={{ href: "/questionnaire", label: "Begin Assessment" }}
          />
        ) : parsedAnswers.success ? (
          <ProfileSummary answers={parsedAnswers.data} />
        ) : (
          <div className="rounded-2xl border border-border border-l-4 border-l-royal bg-white/80 p-6 shadow-sm backdrop-blur-sm">
            <p className="text-sm text-ink">
              We couldn&apos;t read your saved answers. You can update them or start fresh.
            </p>
            <div className="mt-4 flex flex-wrap items-start gap-3">
              <Link
                href="/questionnaire"
                className="rounded-md bg-royal px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
              >
                Update Answers
              </Link>
              <StartFreshButton />
            </div>
          </div>
        )}
      </section>

      <MyListSection items={savedItems} opportunities={myList.opportunities} available={myList.available} />

      <section aria-labelledby="sessions-heading">
        <h2 id="sessions-heading" className="mb-4 font-serif text-xl font-semibold text-ink">
          Past sessions
        </h2>
        {sessions.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title="Your past sessions will appear here"
            description="Each time you receive recommendations, a snapshot is saved here so you can see how your thinking evolves."
          />
        ) : (
          <ul className="space-y-3">
            {sessions.map((s) => (
              <SessionListItem key={s.id} {...s} />
            ))}
          </ul>
        )}
        {unreadableSessions > 0 && (
          <p className="mt-3 text-sm text-ink/70">
            {unreadableSessions === 1
              ? "One session couldn't be displayed."
              : `${unreadableSessions} sessions couldn't be displayed.`}
          </p>
        )}
      </section>
    </main>
  );
}
