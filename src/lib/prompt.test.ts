import { describe, expect, it } from "vitest";
import fc from "fast-check";

import { buildFieldGuidance, buildPrompt } from "@/lib/prompt";
import {
  BUDGET_TIERS,
  PROFICIENCIES,
  REGIONS,
  SPHERES,
  type AllAnswers,
} from "@/lib/schemas";

const nonEmptyText = fc
  .string({ minLength: 1, maxLength: 60 })
  .filter((value) => value.trim().length > 0);

const optionalText = fc.oneof(fc.constant(""), nonEmptyText);

const allAnswersArbitrary: fc.Arbitrary<AllAnswers> = fc.record({
  educationLevel: fc.constantFrom("High School", "Bachelor's", "Master's"),
  fieldOfStudy: nonEmptyText,
  currentCountry: nonEmptyText,
  graduationYear: fc.integer({ min: 2024, max: 2030 }),
  spheresOfInterest: fc.uniqueArray(fc.constantFrom(...SPHERES), {
    minLength: 1,
    maxLength: SPHERES.length,
  }),
  dreamJob: optionalText,
  budgetTier: fc.constantFrom(...BUDGET_TIERS),
  languageSkills: fc.array(
    fc.record({
      language: nonEmptyText,
      proficiency: fc.constantFrom(...PROFICIENCIES),
    }),
    { maxLength: 5 }
  ),
  preferredRegions: fc.uniqueArray(fc.constantFrom(...REGIONS), {
    minLength: 1,
    maxLength: REGIONS.length,
  }),
  mustHaves: optionalText,
  dealBreakers: optionalText,
});

describe("buildPrompt", () => {
  it("returns a non-empty prompt containing the JSON schema instructions for a known fixture", () => {
    const fixture: AllAnswers = {
      educationLevel: "Bachelor's",
      fieldOfStudy: "Computer Science",
      currentCountry: "France",
      graduationYear: 2026,
      spheresOfInterest: ["Technology", "Design"],
      dreamJob: "Product Engineer",
      budgetTier: "$10–20k",
      languageSkills: [
        { language: "French", proficiency: "Native" },
        { language: "English", proficiency: "Fluent" },
      ],
      preferredRegions: ["Europe", "North America"],
      mustHaves: "English-taught courses",
      dealBreakers: "None",
    };

    const prompt = buildPrompt(fixture);

    expect(prompt.length).toBeGreaterThan(0);
    expect(prompt).toContain('"narrative"');
    expect(prompt).toContain('"recommendations"');
    expect(prompt).toContain("Computer Science");
    expect(prompt).toContain("French (Native), English (Fluent)");
  });

  describe("field guidance", () => {
    it("steers a specific discipline to matching programmes and away from neighbours", () => {
      const g = buildFieldGuidance("Synthetic Biology");
      expect(g).toContain('Field guidance for "Synthetic Biology" (Life Sciences & Bioengineering)');
      expect(g).toContain("genetic circuits");
      expect(g).toContain("Synthetic Biology, Synthetic and Systems Biology");
      expect(g).toContain("distinct from Genetic Engineering, Biotechnology");
      expect(g).toContain("concrete opportunity");
    });

    it("keeps related fields apart (Bioinformatics vs Computational Biology)", () => {
      expect(buildFieldGuidance("Bioinformatics")).toContain("distinct from Computational Biology");
      expect(buildFieldGuidance("Computational Biology")).toContain("distinct from Bioinformatics");
      expect(buildFieldGuidance("Bioinformatics")).toContain("omics data");
      expect(buildFieldGuidance("Computational Biology")).toContain("mathematical and computational models");
    });

    it("requires interdisciplinary programmes to cover both fields", () => {
      const g = buildFieldGuidance("Neuroengineering");
      expect(g).toContain("combining Neuroscience and Biomedical Engineering");
      expect(g).toContain("must genuinely cover both");
    });

    it("resolves aliases to the canonical discipline", () => {
      expect(buildFieldGuidance("AI")).toContain('Field guidance for "Artificial Intelligence"');
    });

    it("handles free-typed fields without inventing a profile", () => {
      const g = buildFieldGuidance("Viticulture");
      expect(g).toContain('Field guidance for "Viticulture" (entered by the student)');
      expect(g).toContain("Do not fall back to a broader, generic field");
      expect(g).not.toContain("distinct from");
    });

    it("is included in the full prompt after the student profile", () => {
      const prompt = buildPrompt({
        educationLevel: "Master's",
        fieldOfStudy: "Renewable Energy Engineering",
        currentCountry: "Kazakhstan",
        graduationYear: 2027,
        spheresOfInterest: ["Technology"],
        dreamJob: "",
        budgetTier: BUDGET_TIERS[0],
        languageSkills: [],
        preferredRegions: ["Europe"],
        mustHaves: "",
        dealBreakers: "",
      });
      expect(prompt.indexOf("Student profile:")).toBeLessThan(prompt.indexOf("Field guidance"));
      expect(prompt).toContain("solar, wind, storage");
      expect(prompt).toContain('"recommendations"');
    });
  });

  // Feature: lapres, Property 10: Prompt construction includes all answer values
  it("includes all scalar, list, and optional answer values for any valid AllAnswers", () => {
    fc.assert(
      fc.property(allAnswersArbitrary, (answers) => {
        const prompt = buildPrompt(answers);

        expect(prompt).toContain(answers.educationLevel);
        expect(prompt).toContain(answers.fieldOfStudy);
        expect(prompt).toContain(answers.currentCountry);
        expect(prompt).toContain(String(answers.graduationYear));
        expect(prompt).toContain(answers.budgetTier);

        for (const sphere of answers.spheresOfInterest) {
          expect(prompt).toContain(sphere);
        }

        for (const region of answers.preferredRegions) {
          expect(prompt).toContain(region);
        }

        for (const skill of answers.languageSkills) {
          expect(prompt).toContain(`${skill.language} (${skill.proficiency})`);
        }

        if (answers.dreamJob) {
          expect(prompt).toContain(answers.dreamJob);
        }
        if (answers.mustHaves) {
          expect(prompt).toContain(answers.mustHaves);
        }
        if (answers.dealBreakers.trim()) {
          expect(prompt).toContain(answers.dealBreakers.trim());
        }
      }),
      { numRuns: 100 }
    );
  });
});
