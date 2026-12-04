// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { buildPrompt } from "@/lib/prompt";
import { STEPS } from "@/lib/steps";
import { AUTH_ERROR_MESSAGES } from "@/lib/safe-redirect";
import type { AllAnswers } from "@/lib/schemas";

const SRC = path.resolve(__dirname, "..");

/** All user-facing source files (tests excluded). */
function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(tsx?|css)$/.test(entry.name) && !/\.test\./.test(entry.name) ? [full] : [];
  });
}

// Common French UI words. The brand name "L'Après" and "fleur-de-lis" are
// intentional and allowed; country names like "São Tomé" are proper nouns.
const FRENCH_UI_WORDS =
  /\b(bonjour|bonsoir|bienvenue|merci|au revoir|salut|voilà|allons-y|félicitations|bonne chance|à bientôt|suivant|précédent|retour|valider|enregistrer|connexion|déconnexion|se connecter|inscription|mot de passe|tableau de bord|chargement|rechercher|réessayer|erreur|commencer|terminer)\b/i;

describe("default user-facing language is English", () => {
  it("declares English on the <html> element", () => {
    const layout = fs.readFileSync(path.join(SRC, "app", "layout.tsx"), "utf8");
    expect(layout).toMatch(/<html\s+lang="en"/);
  });

  it("has no French UI words in any user-facing source file", () => {
    const offenders = sourceFiles(SRC).flatMap((file) =>
      fs
        .readFileSync(file, "utf8")
        .split("\n")
        .map((line, i) => ({ file: path.relative(SRC, file), line: i + 1, text: line }))
        .filter(({ text }) => FRENCH_UI_WORDS.test(text))
    );
    expect(offenders).toEqual([]);
  });

  it("uses English step titles and auth messages", () => {
    for (const step of STEPS) {
      expect(step.title).not.toMatch(FRENCH_UI_WORDS);
      expect(step.subtitle).not.toMatch(FRENCH_UI_WORDS);
    }
    for (const message of Object.values(AUTH_ERROR_MESSAGES)) {
      expect(message).toMatch(/^[A-Z][\x20-\x7E’]+$/);
    }
  });
});

describe("recommendation prompt is internationally neutral", () => {
  const answers: AllAnswers = {
    educationLevel: "Bachelor's",
    fieldOfStudy: "Bioengineering",
    currentCountry: "Kazakhstan",
    graduationYear: 2026,
    spheresOfInterest: ["Sciences"],
    dreamJob: "",
    budgetTier: "$10–20k",
    languageSkills: [{ language: "English", proficiency: "Fluent" }],
    preferredRegions: ["Asia", "North America"],
    mustHaves: "",
    dealBreakers: "",
  };

  it("does not mention France or French unless the student's answers do", () => {
    const prompt = buildPrompt(answers);
    expect(prompt).not.toMatch(/France|French|Paris/i);
    expect(prompt).toContain("Kazakhstan");
    expect(prompt).toContain("Asia, North America");
  });

  it("includes France only when the student chose it", () => {
    expect(buildPrompt({ ...answers, currentCountry: "France" })).toContain("France");
  });
});
