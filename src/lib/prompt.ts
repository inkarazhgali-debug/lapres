import type { AllAnswers } from "@/lib/schemas";
import { findDiscipline } from "@/lib/data/disciplines";

/**
 * Field-specific guidance so recommendations match the student's actual
 * discipline instead of a broader or neighbouring one.
 */
export function buildFieldGuidance(fieldOfStudy: string): string {
  const field = fieldOfStudy.trim();
  const d = findDiscipline(field);

  const shared =
    "- In each rationale, name one concrete opportunity tied to this field at that institution or in that country (a research group or institute, an industry sector or employer cluster, a placement, or a scholarship). Only name real institutions and programmes; if you are not sure a specific lab exists, describe the type of opportunity instead.";

  if (!d) {
    return [
      `Field guidance for "${field}" (entered by the student):`,
      "- Recommend programmes that specifically match this field. Do not fall back to a broader, generic field.",
      shared,
    ].join("\n");
  }

  const lines = [
    `Field guidance for "${d.name}" (${d.group}):`,
    `- This field covers ${d.focus}.`,
    `- Recommend programmes in this field, with titles such as: ${d.programmeTitles.join(", ")}.`,
  ];
  if (d.combines?.length) {
    lines.push(
      `- This is an interdisciplinary field combining ${d.combines.join(" and ")}; each recommended programme must genuinely cover both, not just one.`
    );
  }
  if (d.distinctFrom?.length) {
    lines.push(
      `- It is distinct from ${d.distinctFrom.join(", ")}. Do not substitute those programmes unless the rationale explains the specific overlap.`
    );
  }
  lines.push(shared);
  return lines.join("\n");
}

/**
 * Builds the structured counseling prompt sent to the model from a student's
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

${buildFieldGuidance(answers.fieldOfStudy)}
`.trim();
}
