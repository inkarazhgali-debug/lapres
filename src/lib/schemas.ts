import { z } from "zod";

// ─────────────────────────────────────────────
// Enum types
// ─────────────────────────────────────────────

export const SPHERES = [
  "Arts",
  "Sciences",
  "Technology",
  "Business",
  "Humanities",
  "Medicine",
  "Law",
  "Design",
  "Engineering",
] as const;

export const BUDGET_TIERS = [
  "Under $10k",
  "$10–20k",
  "$20–35k",
  "$35–50k",
  "$50k+",
] as const;

export const REGIONS = [
  "Europe",
  "North America",
  "Asia",
  "Australia/NZ",
  "Middle East",
  "No Preference",
] as const;

export const PROFICIENCIES = [
  "Basic",
  "Conversational",
  "Fluent",
  "Native",
] as const;

export type Sphere = (typeof SPHERES)[number];
export type BudgetTier = (typeof BUDGET_TIERS)[number];
export type Region = (typeof REGIONS)[number];
export type Proficiency = (typeof PROFICIENCIES)[number];

// ─────────────────────────────────────────────
// Composite types
// ─────────────────────────────────────────────

export interface LanguageSkill {
  language: string;
  proficiency: Proficiency;
}

// ─────────────────────────────────────────────
// Step answer types
// ─────────────────────────────────────────────

export interface Step1Answers {
  educationLevel: "High School" | "Bachelor's" | "Master's";
  fieldOfStudy: string;
  currentCountry: string;
  graduationYear: number;
}

export interface Step2Answers {
  spheresOfInterest: Sphere[];
  dreamJob: string;
}

export interface Step3Answers {
  budgetTier: BudgetTier;
  languageSkills: LanguageSkill[];
}

export interface Step4Answers {
  preferredRegions: Region[];
  mustHaves: string;
  dealBreakers: string;
}

export type AllAnswers = Step1Answers &
  Step2Answers &
  Step3Answers &
  Step4Answers;

// ─────────────────────────────────────────────
// AI output types
// ─────────────────────────────────────────────

export interface Recommendation {
  country: string;
  institution: string;
  program: string;
  rationale: string;
  annualCost: string;
}

export interface SessionRecord {
  id: string;
  user_id: string;
  answers: AllAnswers;
  narrative: string;
  recommendations: Recommendation[];
  created_at: string;
}

// ─────────────────────────────────────────────
// Zod schemas — one per questionnaire step
// ─────────────────────────────────────────────

/**
 * Step 1: Who Are You?
 * Requirement 3.5 — educationLevel and currentCountry are required.
 */
export const step1Schema = z.object({
  educationLevel: z.enum(["High School", "Bachelor's", "Master's"], {
    error: "Please select your education level.",
  }),
  fieldOfStudy: z.string().min(1, "Please enter your field of study."),
  currentCountry: z.string().min(1, "Please select your current country."),
  graduationYear: z.number({
    error: "Please select your graduation year.",
  }),
});

/**
 * Step 2: What Moves You?
 * Requirement 4.4 — at least one sphere of interest required.
 */
export const step2Schema = z.object({
  spheresOfInterest: z
    .array(z.enum(SPHERES))
    .min(1, "Please select at least one sphere of interest."),
  dreamJob: z.string().default(""),
});

/**
 * Step 3: Practical Realities
 * Requirement 5.3 — budgetTier is required.
 */
export const step3Schema = z.object({
  budgetTier: z.enum(BUDGET_TIERS, {
    error: "Please select a budget tier.",
  }),
  languageSkills: z
    .array(
      z.object({
        language: z.string().min(1),
        proficiency: z.enum(PROFICIENCIES),
      })
    )
    .default([]),
});

/**
 * Step 4: Where in the World?
 * Requirement 6.4 — at least one preferred region required.
 */
export const step4Schema = z.object({
  preferredRegions: z
    .array(z.enum(REGIONS))
    .min(1, "Please select at least one preferred region."),
  mustHaves: z.string().default(""),
  dealBreakers: z.string().default(""),
});

/**
 * Combined schema for the full questionnaire.
 * Used when saving answers to the profile after step 4.
 */
export const allAnswersSchema = step1Schema
  .and(step2Schema)
  .and(step3Schema)
  .and(step4Schema);
