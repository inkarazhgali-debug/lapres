import { findDiscipline, type Discipline } from "@/lib/data/disciplines";

/**
 * Discovery path for students who don't know what to study yet.
 *
 * Deliberately simple and transparent: each friendly answer points to a few
 * fields from the taxonomy, and suggestions are the fields most answers point
 * to. The "why" is built from the student's own answers. This is a starting
 * point for exploring, not a psychological or career assessment.
 */

export interface DiscoveryOption {
  id: string;
  label: string;
  /** Field names from src/lib/data/disciplines.ts. */
  fields: string[];
}

export interface DiscoveryQuestion {
  id: "subjects" | "activities" | "values";
  prompt: string;
  hint: string;
  /** How the answer reads inside a reason, e.g. "you enjoy {label}". */
  reasonPrefix: string;
  options: DiscoveryOption[];
}

/** Selecting this clears the other answers for that question. */
export const NOT_SURE = "not-sure";

export const DISCOVERY_QUESTIONS: DiscoveryQuestion[] = [
  {
    id: "subjects",
    prompt: "Which subjects have you enjoyed, even a little?",
    hint: "Pick any that feel right. It's fine to choose none.",
    reasonPrefix: "you've enjoyed",
    options: [
      { id: "biology", label: "Biology", fields: ["Biology", "Biotechnology", "Neuroscience", "Biomedical Sciences", "Genetic Engineering"] },
      { id: "chemistry", label: "Chemistry", fields: ["Chemistry", "Chemical Engineering", "Pharmaceutical Sciences", "Materials Science"] },
      { id: "physics", label: "Physics", fields: ["Physics", "Aerospace Engineering", "Nanotechnology", "Electrical Engineering"] },
      { id: "maths", label: "Maths", fields: ["Mathematics", "Data Science", "Physics", "Finance"] },
      { id: "computing", label: "Computing", fields: ["Computer Science", "Artificial Intelligence", "Data Science", "Bioinformatics"] },
      { id: "languages", label: "Languages and literature", fields: ["Linguistics", "Journalism", "Education", "International Relations"] },
      { id: "history", label: "History and politics", fields: ["History", "Political Science", "International Relations", "Law"] },
      { id: "economics", label: "Economics and business", fields: ["Economics", "Business Administration", "Finance"] },
      { id: "art", label: "Art and design", fields: ["Art & Design", "Architecture", "Urban Planning"] },
      { id: "music", label: "Music", fields: ["Music", "Art & Design"] },
      { id: "geography", label: "Geography and the environment", fields: ["Environmental Science", "Environmental Engineering", "Urban Planning", "Environmental Data Science"] },
      { id: "psychology", label: "Psychology", fields: ["Psychology", "Cognitive Science", "Neuroscience"] },
    ],
  },
  {
    id: "activities",
    prompt: "What do you enjoy doing?",
    hint: "Think about school, hobbies or anything you lose track of time doing.",
    reasonPrefix: "you like",
    options: [
      { id: "building", label: "Building or fixing things", fields: ["Mechanical Engineering", "Robotics", "Civil Engineering", "Aerospace Engineering"] },
      { id: "puzzles", label: "Solving puzzles and logic problems", fields: ["Mathematics", "Computer Science", "Physics", "Data Science"] },
      { id: "coding", label: "Coding or making apps", fields: ["Computer Science", "Artificial Intelligence", "Data Science"] },
      { id: "lab", label: "Experimenting in a lab", fields: ["Chemistry", "Biotechnology", "Synthetic Biology", "Bioengineering"] },
      { id: "data", label: "Finding patterns in data", fields: ["Data Science", "Bioinformatics", "Computational Biology", "Economics"] },
      { id: "caring", label: "Helping and caring for people", fields: ["Medicine", "Nursing", "Public Health", "Psychology"] },
      { id: "creating", label: "Creating and designing", fields: ["Art & Design", "Architecture", "Music"] },
      { id: "writing", label: "Writing, debating or explaining ideas", fields: ["Journalism", "Law", "Philosophy", "Education"] },
      { id: "leading", label: "Organising and leading", fields: ["Business Administration", "International Relations", "Political Science"] },
      { id: "outdoors", label: "Being outdoors", fields: ["Environmental Science", "Environmental Engineering", "Renewable Energy Engineering"] },
    ],
  },
  {
    id: "values",
    prompt: "What would you like your work to help with one day?",
    hint: "There are no right answers. Choose what you care about.",
    reasonPrefix: "you care about",
    options: [
      { id: "health", label: "People's health", fields: ["Biomedical Engineering", "Public Health", "Medicine", "Pharmaceutical Sciences", "Biomedical Sciences"] },
      { id: "planet", label: "Protecting the planet", fields: ["Environmental Engineering", "Renewable Energy Engineering", "Environmental Science", "Environmental Data Science"] },
      { id: "justice", label: "Fairness and justice", fields: ["Law", "Political Science", "Sociology", "International Relations"] },
      { id: "technology", label: "New technology", fields: ["Artificial Intelligence", "Robotics", "Nanotechnology", "Computer Science"] },
      { id: "mind", label: "How people think and learn", fields: ["Cognitive Science", "Psychology", "Neuroscience", "Education"] },
      { id: "culture", label: "Creativity and culture", fields: ["Art & Design", "Music", "History", "Architecture"] },
      { id: "life", label: "Understanding life itself", fields: ["Biology", "Genetic Engineering", "Synthetic Biology", "Computational Biology"] },
      { id: "economy", label: "Businesses and the economy", fields: ["Economics", "Finance", "Business Administration"] },
    ],
  },
];

export type DiscoveryAnswers = Partial<Record<DiscoveryQuestion["id"], string[]>>;

export interface DisciplineSuggestion {
  discipline: Discipline;
  /** Plain-language reason built from the student's own answers. */
  reason: string;
  score: number;
}

/** Toggles an answer; "not sure" and real answers are mutually exclusive. */
export function toggleDiscoveryAnswer(current: string[], optionId: string): string[] {
  if (optionId === NOT_SURE) return current.includes(NOT_SURE) ? [] : [NOT_SURE];
  const withoutNotSure = current.filter((id) => id !== NOT_SURE);
  return withoutNotSure.includes(optionId)
    ? withoutNotSure.filter((id) => id !== optionId)
    : [...withoutNotSure, optionId];
}

function joinLabels(labels: string[]): string {
  const lower = labels.map((l) => l.charAt(0).toLowerCase() + l.slice(1));
  if (lower.length <= 1) return lower.join("");
  return `${lower.slice(0, -1).join(", ")} and ${lower[lower.length - 1]}`;
}

/**
 * Returns up to `limit` fields that the most answers point to, each with a
 * reason. Returns [] when the student hasn't chosen anything yet.
 */
export function suggestDisciplines(answers: DiscoveryAnswers, limit = 5): DisciplineSuggestion[] {
  const scores = new Map<string, { score: number; because: Map<DiscoveryQuestion, string[]> }>();

  for (const question of DISCOVERY_QUESTIONS) {
    for (const optionId of answers[question.id] ?? []) {
      const option = question.options.find((o) => o.id === optionId);
      if (!option) continue;
      for (const field of option.fields) {
        const entry = scores.get(field) ?? { score: 0, because: new Map() };
        entry.score += 1;
        entry.because.set(question, [...(entry.because.get(question) ?? []), option.label]);
        scores.set(field, entry);
      }
    }
  }

  return Array.from(scores.entries())
    .map(([name, { score, because }]) => {
      const discipline = findDiscipline(name);
      if (!discipline) return null;
      const parts = Array.from(because.entries()).map(([q, labels]) => `${q.reasonPrefix} ${joinLabels(labels)}`);
      const reason = `This could fit because ${joinLabels(parts)}. It covers ${discipline.focus}.`;
      return { discipline, reason, score };
    })
    .filter((s): s is DisciplineSuggestion => s !== null)
    .sort((a, b) => b.score - a.score || a.discipline.name.localeCompare(b.discipline.name))
    .slice(0, limit);
}
