import type { AllAnswers } from "@/lib/schemas";

/**
 * Builds the structured counseling prompt sent to GPT-4o from a student's
 * completed questionnaire answers.
 */
export function buildPrompt(answers: AllAnswers): string {
  return `
You are an expert international education counselor. A student has completed a self-assessment.
Respond ONLY with valid JSON in this exact shape:
{ "narrative": "...", "recommendations": [ { "country": "...", "institution": "...", "program": "...", "rationale": "...", "annualCost": "..." } ] }
Include 3–5 recommendations. The narrative must be 2–3 sentences.

Student profile:
- Education level: ${answers.educationLevel}
- Field of study: ${answers.fieldOfStudy}
- Current country: ${answers.currentCountry}
- Graduation year: ${answers.graduationYear}
- Spheres of interest: ${answers.spheresOfInterest.join(", ")}
- Dream job: ${answers.dreamJob}
- Annual budget: ${answers.budgetTier}
- Language skills: ${answers.languageSkills.map((l) => `${l.language} (${l.proficiency})`).join(", ")}
- Preferred regions: ${answers.preferredRegions.join(", ")}
- Must-haves: ${answers.mustHaves || "none"}
- Deal-breakers: ${answers.dealBreakers || "none"}
`.trim();
}
