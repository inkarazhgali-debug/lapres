import { describe, expect, it } from "vitest";

import { DISCIPLINES, DISCIPLINE_GROUPS, findDiscipline } from "./disciplines";

const REQUIRED = [
  "Bioengineering", "Biomedical Engineering", "Biotechnology", "Computational Biology",
  "Synthetic Biology", "Genetic Engineering", "Neuroscience", "Biomedical Sciences",
  "Bioinformatics", "Environmental Engineering", "Renewable Energy Engineering", "Robotics",
  "Artificial Intelligence", "Data Science", "Materials Science", "Nanotechnology",
  "Chemical Engineering", "Aerospace Engineering", "Cognitive Science", "Public Health",
  "Pharmaceutical Sciences",
];

// The previous picker options; saved answers may contain any of these.
const PREVIOUS = [
  "Architecture", "Art & Design", "Biology", "Business Administration", "Chemistry",
  "Civil Engineering", "Computer Science", "Data Science", "Economics", "Education",
  "Electrical Engineering", "Environmental Science", "Finance", "History",
  "International Relations", "Journalism", "Law", "Linguistics", "Mathematics",
  "Mechanical Engineering", "Medicine", "Music", "Nursing", "Philosophy", "Physics",
  "Political Science", "Psychology", "Public Health", "Sociology", "Urban Planning",
];

const names = DISCIPLINES.map((d) => d.name);

describe("discipline taxonomy", () => {
  it("includes every required discipline as its own entry", () => {
    for (const name of REQUIRED) expect(names).toContain(name);
  });

  it("keeps every previous option, so saved answers still match", () => {
    for (const name of PREVIOUS) expect(names).toContain(name);
  });

  it("has unique names, a known group, a focus and programme titles for each entry", () => {
    expect(new Set(names).size).toBe(names.length);
    for (const d of DISCIPLINES) {
      expect(DISCIPLINE_GROUPS).toContain(d.group);
      expect(d.focus.length).toBeGreaterThan(5);
      expect(d.programmeTitles.length).toBeGreaterThan(0);
    }
  });

  it("only references real entries in distinctFrom and combines", () => {
    for (const d of DISCIPLINES) {
      for (const other of [...(d.distinctFrom ?? []), ...(d.combines ?? [])]) {
        expect(names, `${d.name} -> ${other}`).toContain(other);
        expect(other).not.toBe(d.name);
      }
    }
  });

  it("keeps closely related fields separate and explicitly distinguished", () => {
    const pairs: [string, string][] = [
      ["Bioinformatics", "Computational Biology"],
      ["Synthetic Biology", "Genetic Engineering"],
      ["Bioengineering", "Biomedical Engineering"],
      ["Neuroscience", "Cognitive Science"],
      ["Materials Science", "Nanotechnology"],
      ["Artificial Intelligence", "Data Science"],
      ["Biomedical Sciences", "Medicine"],
      ["Environmental Engineering", "Environmental Science"],
    ];
    for (const [a, b] of pairs) {
      expect(findDiscipline(a)?.distinctFrom, `${a} vs ${b}`).toContain(b);
    }
  });

  it("includes interdisciplinary combinations of two existing fields", () => {
    const combos = DISCIPLINES.filter((d) => d.group === "Interdisciplinary");
    expect(combos.length).toBeGreaterThanOrEqual(5);
    for (const d of combos) expect(d.combines?.length).toBe(2);
  });

  it("finds disciplines by name or alias regardless of case, spacing or '&'", () => {
    expect(findDiscipline("  synthetic   biology ")?.name).toBe("Synthetic Biology");
    expect(findDiscipline("AI")?.name).toBe("Artificial Intelligence");
    expect(findDiscipline("machine learning")?.name).toBe("Artificial Intelligence");
    expect(findDiscipline("bme")?.name).toBe("Biomedical Engineering");
    expect(findDiscipline("Art and Design")?.name).toBe("Art & Design");
    expect(findDiscipline("Underwater Basket Weaving")).toBeUndefined();
  });
});
