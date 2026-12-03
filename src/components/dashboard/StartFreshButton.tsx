"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { clearAnswers } from "@/lib/actions";
import { useQuestionnaire } from "@/stores/questionnaire";

const CLEAR_ERROR = "We couldn't clear your answers. Please try again.";

/**
 * "Start Fresh" (Requirement 10.9) with an inline Confirm/Cancel step.
 * Clears profiles.answers on the server; past sessions are kept. The local
 * questionnaire store is reset only after the server confirms success.
 */
export default function StartFreshButton() {
  const router = useRouter();
  const [stage, setStage] = useState<"idle" | "confirm" | "pending">("idle");
  const [error, setError] = useState<string | null>(null);
  const pendingRef = useRef(false);

  async function handleConfirm() {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setStage("pending");
    setError(null);

    try {
      const result = await clearAnswers();
      if (result.error) {
        console.error("clearAnswers failed:", result.error);
        setError(CLEAR_ERROR);
        setStage("confirm");
        return;
      }
      useQuestionnaire.getState().reset();
      router.refresh();
      setStage("idle");
    } catch (err) {
      console.error("clearAnswers threw:", err);
      setError(CLEAR_ERROR);
      setStage("confirm");
    } finally {
      pendingRef.current = false;
    }
  }

  if (stage === "idle") {
    return (
      <button
        type="button"
        onClick={() => setStage("confirm")}
        className="rounded-md border border-border bg-white px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
      >
        Start Fresh
      </button>
    );
  }

  const pending = stage === "pending";
  return (
    <div
      role="group"
      aria-label="Confirm Start Fresh"
      className="w-full rounded-lg border border-border border-l-4 border-l-royal bg-white px-4 py-3"
    >
      <p className="text-sm text-ink">
        Clear your saved answers? Your past sessions will be kept.
      </p>
      {error && (
        <p role="alert" className="mt-1 text-sm text-ink/80">
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={pending}
          aria-busy={pending}
          className="rounded-md bg-royal px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {pending ? "Clearing…" : "Confirm"}
        </button>
        <button
          type="button"
          onClick={() => {
            setStage("idle");
            setError(null);
          }}
          disabled={pending}
          className="rounded-md border border-border bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
