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
    title: "Who Are You?",
    subtitle: "Tell us about your educational background and where you're based.",
    schema: step1Schema,
  },
  {
    step: 2,
    title: "What Moves You?",
    subtitle: "Share the fields that excite you and the career you're working towards.",
    schema: step2Schema,
  },
  {
    step: 3,
    title: "Practical Realities",
    subtitle: "Help us understand your budget and the languages you speak.",
    schema: step3Schema,
  },
  {
    step: 4,
    title: "Where in the World?",
    subtitle: "Pick your preferred regions and any hard constraints.",
    schema: step4Schema,
  },
];
