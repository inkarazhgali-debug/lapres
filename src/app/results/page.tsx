"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";

import { createClient } from "@/lib/supabase/client";
import { saveSession } from "@/lib/actions";
import { allAnswersSchema, type AllAnswers } from "@/lib/schemas";
import { useQuestionnaire } from "@/stores/questionnaire";
import { useRecommendationStream } from "@/lib/use-recommendation-stream";

import FleurMark from "@/components/brand/FleurMark";
import NarrativeStream from "@/components/results/NarrativeStream";
import RecommendationCard from "@/components/results/RecommendationCard";
import ExportJsonButton from "@/components/results/ExportJsonButton";
import type { ExportableSession } from "@/lib/export";

/**
 * Resolves the answers to send to the AI.
 * 1. The in-memory Zustand store, if it holds a complete, valid set.
 * 2. Otherwise the saved profiles.answers row (e.g. after a page refresh).
 * Returns null when neither source has complete answers.
 */
async function resolveAnswers(): Promise<AllAnswers | null> {
  const fromStore = allAnswersSchema.safeParse(
    useQuestionnaire.getState().answers
  );
  if (fromStore.success) return fromStore.data;

  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data } = await supabase
      .from("profiles")
      .select("answers")
      .eq("user_id", user.id)
      .maybeSingle();

    const fromProfile = allAnswersSchema.safeParse(data?.answers);
    return fromProfile.success ? fromProfile.data : null;
  } catch {
    return null;
  }
}

/**
 * /results — streams the AI narrative, then renders recommendation cards and
 * saves a session snapshot.
 *
 * Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6
 */
export default function ResultsPage() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const { status, narrative, result, error, start, abort } =
    useRecommendationStream();

  const [resolving, setResolving] = useState(true);
  const [saveFailed, setSaveFailed] = useState(false);
  // The session as saved: the database-generated id and created_at plus
  // the answers and result that were sent. Null until the save succeeds.
  const [savedSession, setSavedSession] = useState<ExportableSession | null>(
    null
  );
  const answersRef = useRef<AllAnswers | null>(null);

  /**
   * Runs one generation and saves the session if it succeeds.
   * `start` returns a result at most once per executed run and null for
   * failed, aborted, or locked-out calls, so a session is saved at most once
   * per successful run.
   */
  const run = useCallback(async () => {
    const answers = answersRef.current;
    if (!answers) return;

    setSaveFailed(false);
    setSavedSession(null);
    const outcome = await start(answers);
    if (!outcome) return;

    try {
      const saved = await saveSession({
        answers,
        narrative: outcome.narrative,
        recommendations: outcome.recommendations,
      });
      if (saved.error || !saved.id || !saved.created_at) {
        setSaveFailed(true);
      } else {
        setSavedSession({
          id: saved.id,
          created_at: saved.created_at,
          answers,
          narrative: outcome.narrative,
          recommendations: outcome.recommendations,
        });
      }
    } catch {
      setSaveFailed(true);
    }
  }, [start]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // Yield one microtask. React Strict Mode runs mount, cleanup, mount in
      // one synchronous pass, so the first run is cancelled before it can
      // send a request, and only the second run proceeds.
      await Promise.resolve();
      if (cancelled) return;

      const answers = await resolveAnswers();
      if (cancelled) return;

      if (!answers) {
        router.replace("/questionnaire");
        return;
      }

      answersRef.current = answers;
      setResolving(false);
      await run();
    })();

    return () => {
      cancelled = true;
      abort();
    };
    // Run once on mount only; `run`, `abort`, and `router` are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isStreaming = status === "streaming";
  const showNarrative = isStreaming || status === "done";

  return (
    <main className="relative min-h-screen">

      <div className="relative z-10 mx-auto w-full max-w-3xl px-4 py-12">
        <header className="mb-8 text-center">
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-royal">
            Your results
          </p>
          <h1 className="font-serif text-3xl font-semibold text-ink">
            Your Study-Abroad Recommendations
          </h1>
        </header>

        {resolving && (
          <p
            role="status"
            className="animate-pulse text-center text-sm text-muted-foreground"
          >
            Taking a careful look at your answers…
          </p>
        )}

        {showNarrative && (
          <section
            className={`break-words rounded-2xl border border-border bg-white/80 px-8 py-8 shadow-sm backdrop-blur-sm ${
              // Reserve roughly the height of a finished narrative while it
              // streams, so the navigation below doesn't move with each line.
              isStreaming ? "min-h-[26rem] sm:min-h-[13rem]" : ""
            }`}
          >
            <NarrativeStream text={narrative} isLoading={isStreaming} />
          </section>
        )}

        {status === "done" && result && (
          <>
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              className="my-8 flex justify-center"
            >
              <FleurMark size={96} />
            </motion.div>

            <h2 className="mb-4 text-center font-serif text-xl font-semibold text-ink">
              Here are a few possibilities worth exploring
            </h2>
            <p className="mb-6 text-center text-sm text-ink/75">
              You don&apos;t need to have everything figured out yet.{" "}
              {savedSession
                ? "Open any option to learn more, or save it to come back to later."
                : "We're saving this run so you can open each option in a moment."}
            </p>

            <section
              aria-label="Recommendations"
              className="grid gap-4 sm:grid-cols-1"
            >
              {result.recommendations.map((recommendation, index) => (
                // Staggered fade-in after the stream completes. The wrapper is
                // the grid item, so it carries min-w-0 to keep long text from
                // widening the grid.
                <motion.div
                  key={`${recommendation.institution}-${index}`}
                  className="min-w-0"
                  initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, ease: "easeOut", delay: 0.2 + index * 0.12 }}
                >
                  <RecommendationCard
                    recommendation={recommendation}
                    href={
                      savedSession
                        ? `/sessions/${savedSession.id}/recommendations/${index}`
                        : undefined
                    }
                  />
                </motion.div>
              ))}
            </section>

            {saveFailed && (
              <p
                role="status"
                className="mt-6 rounded-md bg-accentLight px-4 py-3 text-center text-sm text-ink/80"
              >
                We couldn&apos;t save this run to your history, so the options
                can&apos;t be opened or saved yet. Your results are still shown
                above.
              </p>
            )}

            <div className="mt-6 flex justify-center">
              <ExportJsonButton
                session={savedSession}
                unavailableReason={
                  saveFailed
                    ? "Export is unavailable because this run wasn't saved."
                    : "Saving to your history…"
                }
              />
            </div>
          </>
        )}

        {status === "error" && error && (
          <section
            role="alert"
            className="rounded-2xl border border-border border-l-4 border-l-royal bg-white/80 px-6 py-6 text-center shadow-sm backdrop-blur-sm"
          >
            <h2 className="font-serif text-lg font-semibold text-ink">
              We couldn&apos;t finish your recommendations this time
            </h2>
            <p className="mt-1 text-sm text-ink/80">{error.message}</p>
            {error.kind === "unauthorized" && (
              <button
                type="button"
                onClick={() => router.push("/auth?redirectedFrom=%2Fresults")}
                className="mt-4 rounded-md bg-royal px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
              >
                Sign in again
              </button>
            )}
            {error.kind !== "invalid-answers" && error.kind !== "unauthorized" && (
              <button
                type="button"
                onClick={run}
                className="mt-4 rounded-md bg-royal px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
              >
                Try Again
              </button>
            )}
          </section>
        )}

        <nav
          aria-label="Next steps"
          className="mt-10 flex flex-wrap items-center justify-center gap-3"
        >
          <button
            type="button"
            onClick={() => router.push("/questionnaire")}
            className="rounded-md border border-border bg-white px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
          >
            Refine Answers
          </button>
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="rounded-md border border-border bg-white px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
          >
            Go to Dashboard
          </button>
        </nav>
      </div>
    </main>
  );
}
