import type { ZodSchema } from "zod";
import {
  step1Schema,
  step2Schema,
  step3Schema,
  step4Schema,
} from "@/lib/schemas";

// ─────────────────────────────────────────────
// Step definition type
// ─────────────────────────────────────────────

export interface StepDefinition {
  step: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  schema: ZodSchema;
}

// ─────────────────────────────────────────────
// Step definitions
// ─────────────────────────────────────────────

export const STEPS: StepDefinition[] = [
  {
    step: 1,
    title: "A little about you",
    subtitle: "Tell us a little about yourself. There are no wrong answers, and you can change anything later.",
    schema: step1Schema,
  },
  {
    step: 2,
    title: "What interests you",
    subtitle: "Share what you're curious about. It's fine if your future plans are still taking shape.",
    schema: step2Schema,
  },
  {
    step: 3,
    title: "Practical things",
    subtitle: "A rough idea of your budget and languages helps us suggest realistic options.",
    schema: step3Schema,
  },
  {
    step: 4,
    title: "Where you might like to be",
    subtitle: "Choose places you'd consider, and anything that matters to you. Choose No Preference if you're open to anywhere.",
    schema: step4Schema,
  },
];
