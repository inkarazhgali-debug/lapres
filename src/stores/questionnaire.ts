import { create } from "zustand";
import type { AllAnswers } from "@/lib/schemas";

// ─────────────────────────────────────────────
// State interface
// ─────────────────────────────────────────────

interface QuestionnaireState {
  currentStep: 1 | 2 | 3 | 4;
  answers: Partial<AllAnswers>;

  /**
   * Navigate to a specific step.
   * Does not validate — validation is the responsibility of each step form.
   */
  setStep(step: 1 | 2 | 3 | 4): void;

  /**
   * Merge a partial answers object into the store.
   * Prior-step answers are preserved; only the provided keys are updated.
   */
  setAnswers(partial: Partial<AllAnswers>): void;

  /**
   * Reset the store to its initial state.
   * Called by the "Start Fresh" action on the dashboard.
   */
  reset(): void;

  /**
   * Populate the store from a saved profile row.
   * Called on questionnaire mount when the user has existing answers.
   */
  hydrateFromProfile(answers: AllAnswers): void;
}

// ─────────────────────────────────────────────
// Initial state
// ─────────────────────────────────────────────

const initialState: Pick<QuestionnaireState, "currentStep" | "answers"> = {
  currentStep: 1,
  answers: {},
};

// ─────────────────────────────────────────────
// Store
// ─────────────────────────────────────────────

export const useQuestionnaire = create<QuestionnaireState>()((set) => ({
  ...initialState,

  setStep(step) {
    set({ currentStep: step });
  },

  setAnswers(partial) {
    set((state) => ({
      answers: { ...state.answers, ...partial },
    }));
  },

  reset() {
    set({ ...initialState, answers: {} });
  },

  hydrateFromProfile(answers) {
    set({ answers, currentStep: 1 });
  },
}));
