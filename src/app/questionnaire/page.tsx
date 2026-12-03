"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";
import { saveAnswers } from "@/lib/actions";
import { useQuestionnaire } from "@/stores/questionnaire";
import { allAnswersSchema, type AllAnswers } from "@/lib/schemas";
import { STEPS } from "@/lib/steps";

import StepCard from "@/components/questionnaire/StepCard";
import Step1Form from "@/components/questionnaire/Step1Form";
import Step2Form from "@/components/questionnaire/Step2Form";
import Step3Form from "@/components/questionnaire/Step3Form";
import Step4Form from "@/components/questionnaire/Step4Form";

/** How long to wait for the saved profile before letting the user continue. */
const PROFILE_LOAD_TIMEOUT_MS = 8000;

const PROFILE_LOAD_NOTICE =
  "We couldn't load your saved answers. You can still complete the questionnaire.";
const SAVE_ERROR =
  "We couldn't save your answers. Please check your connection and try again. If this keeps happening, try signing in again.";
const INCOMPLETE_ERROR =
  "Some answers are missing. Please go back and review each step.";

type ProfileResult =
  | { status: "none" }
  | { status: "loaded"; answers: AllAnswers }
  | { status: "failed" };

/**
 * Reads the signed-in user's saved answers from profiles (RLS applies; this
 * uses the browser anon-key client). Never throws: every failure, thrown or
 * returned, is reported as { status: "failed" } and logged for developers.
 */
async function fetchProfileAnswers(): Promise<ProfileResult> {
  try {
    const supabase = createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) {
      console.error("Profile load: no signed-in user.", userError?.message);
      return { status: "failed" };
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("answers")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) {
      console.error("Profile load failed:", error.message);
      return { status: "failed" };
    }

    // No row yet, or a profile that was never filled in or was cleared.
    if (!data || data.answers == null) return { status: "none" };

    const parsed = allAnswersSchema.safeParse(data.answers);
    if (!parsed.success) {
      console.error("Profile load: saved answers have an unexpected shape.");
      return { status: "failed" };
    }
    return { status: "loaded", answers: parsed.data };
  } catch (err) {
    console.error("Profile load threw:", err);
    return { status: "failed" };
  }
}

/**
 * /questionnaire — 4-step assessment wizard.
 *
 * On mount: loads the user's saved profile answers and hydrates the Zustand
 * store so returning users see their previous responses. The step forms are
 * not rendered until that load settles (success, failure, or timeout), so
 * Step 1 starts with the hydrated values and a late response can never
 * overwrite what the user is typing.
 *
 * On Step 4 completion: persists answers to Supabase, then navigates to
 * /results. If saving fails, the user stays on Step 4 with everything intact
 * and can retry.
 *
 * Requirements: 2.2, 2.3, 7.1, 7.2, 7.3, 7.4
 */
export default function QuestionnairePage() {
  const router = useRouter();
  const { currentStep, setStep, hydrateFromProfile } = useQuestionnaire();

  const [profileReady, setProfileReady] = useState(false);
  const [profileFailed, setProfileFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    (async () => {
      // Yield one microtask. React Strict Mode runs mount, cleanup, mount in
      // one synchronous pass, so the first run is cancelled before it can send
      // a request and only the second run does the load.
      await Promise.resolve();
      if (cancelled) return;

      const timeout = new Promise<ProfileResult>((resolve) => {
        timer = setTimeout(
          () => resolve({ status: "failed" }),
          PROFILE_LOAD_TIMEOUT_MS
        );
      });

      // Only the first of the two to settle counts. A response that arrives
      // after the timeout is discarded, so it cannot clobber newer answers.
      const result = await Promise.race([fetchProfileAnswers(), timeout]);
      clearTimeout(timer);
      if (cancelled) return;

      if (result.status === "loaded") {
        // Never overwrite answers already in memory (for example, returning
        // from /results to refine them): they are newer than the saved copy.
        if (Object.keys(useQuestionnaire.getState().answers).length === 0) {
          hydrateFromProfile(result.answers);
        }
      } else if (result.status === "failed") {
        setProfileFailed(true);
      }
      setProfileReady(true);
    })();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [hydrateFromProfile]);

  /**
   * Saves the answers, then navigates to /results.
   * Resolves to null on success, or to a user-facing message on failure.
   * Reads the store directly: Step4Form stores its own answers immediately
   * before calling this, so values captured by this component's last render
   * would be missing them.
   */
  async function handleStep4Submit(): Promise<string | null> {
    const parsed = allAnswersSchema.safeParse(
      useQuestionnaire.getState().answers
    );
    if (!parsed.success) return INCOMPLETE_ERROR;

    try {
      const result = await saveAnswers(parsed.data);
      if (result.error) {
        // The raw message may come from the database; keep it out of the UI.
        console.error("saveAnswers failed:", result.error);
        return SAVE_ERROR;
      }
    } catch (err) {
      console.error("saveAnswers threw:", err);
      return SAVE_ERROR;
    }

    router.push("/results");
    return null;
  }

  const stepDef = STEPS[currentStep - 1];

  return (
    <main className="relative min-h-screen">
      <div className="relative z-10">
        {!profileReady ? (
          <p
            role="status"
            className="animate-pulse py-24 text-center text-sm text-muted-foreground"
          >
            Loading your saved answers…
          </p>
        ) : (
          <>
            {profileFailed && (
              <div className="mx-auto w-full max-w-2xl px-4 pt-8">
                <p
                  role="status"
                  className="rounded-md bg-accentLight px-4 py-3 text-sm text-ink/80"
                >
                  {PROFILE_LOAD_NOTICE}
                </p>
              </div>
            )}
            <StepCard
              currentStep={currentStep}
              title={stepDef.title}
              subtitle={stepDef.subtitle}
            >
              {currentStep === 1 && <Step1Form onNext={() => setStep(2)} />}
              {currentStep === 2 && (
                <Step2Form
                  onBack={() => setStep(1)}
                  onNext={() => setStep(3)}
                />
              )}
              {currentStep === 3 && (
                <Step3Form
                  onBack={() => setStep(2)}
                  onNext={() => setStep(4)}
                />
              )}
              {currentStep === 4 && (
                <Step4Form
                  onBack={() => setStep(3)}
                  onSubmit={handleStep4Submit}
                />
              )}
            </StepCard>
          </>
        )}
      </div>
    </main>
  );
}
