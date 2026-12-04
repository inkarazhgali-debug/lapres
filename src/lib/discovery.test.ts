import { describe, expect, it } from "vitest";

import { findDiscipline } from "@/lib/data/disciplines";
import { DISCOVERY_QUESTIONS, NOT_SURE, suggestDisciplines, toggleDiscoveryAnswer } from "./discovery";

describe("discovery questions", () => {
  it("only point to fields that exist in the taxonomy", () => {
    for (const q of DISCOVERY_QUESTIONS) {
      for (const o of q.options) {
        for (const field of o.fields) expect(findDiscipline(field), `${o.id} -> ${field}`).toBeDefined();
      }
    }
  });

  it("use friendly wording and unique option ids", () => {
    for (const q of DISCOVERY_QUESTIONS) {
      expect(q.prompt).toMatch(/\?$/);
      const ids = q.options.map((o) => o.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids).not.toContain(NOT_SURE);
    }
  });
});

describe("toggleDiscoveryAnswer", () => {
  it("adds and removes answers", () => {
    expect(toggleDiscoveryAnswer([], "biology")).toEqual(["biology"]);
    expect(toggleDiscoveryAnswer(["biology", "maths"], "biology")).toEqual(["maths"]);
  });

  it("keeps 'not sure' and real answers mutually exclusive", () => {
    expect(toggleDiscoveryAnswer(["biology", "maths"], NOT_SURE)).toEqual([NOT_SURE]);
    expect(toggleDiscoveryAnswer([NOT_SURE], "biology")).toEqual(["biology"]);
    expect(toggleDiscoveryAnswer([NOT_SURE], NOT_SURE)).toEqual([]);
  });
});

describe("suggestDisciplines", () => {
  it("returns nothing when the student hasn't chosen anything or is unsure everywhere", () => {
    expect(suggestDisciplines({})).toEqual([]);
    expect(suggestDisciplines({ subjects: [NOT_SURE], activities: [NOT_SURE], values: [NOT_SURE] })).toEqual([]);
  });

  it("ranks fields that several answers point to, with a reason from those answers", () => {
    const out = suggestDisciplines({ subjects: ["biology"], activities: ["lab"], values: ["health"] });
    expect(out.length).toBeGreaterThan(0);
    expect(out.length).toBeLessThanOrEqual(5);
    const names = out.map((s) => s.discipline.name);
    expect(names).toEqual(expect.arrayContaining(["Biotechnology"]));
    const bio = out.find((s) => s.discipline.name === "Biotechnology")!;
    expect(bio.reason).toContain("you've enjoyed biology");
    expect(bio.reason).toContain("you like experimenting in a lab");
    expect(bio.reason).toContain(bio.discipline.focus);
    // Scores are non-increasing.
    for (let i = 1; i < out.length; i++) expect(out[i - 1].score).toBeGreaterThanOrEqual(out[i].score);
  });

  it("works with a single answer from one question (others skipped)", () => {
    const out = suggestDisciplines({ values: ["planet"] });
    expect(out.map((s) => s.discipline.name)).toEqual(
      expect.arrayContaining(["Environmental Engineering", "Renewable Energy Engineering"])
    );
  });

  it("ignores unknown option ids", () => {
    expect(suggestDisciplines({ subjects: ["not-a-real-option"] })).toEqual([]);
  });

  it("never sounds like a verdict", () => {
    const out = suggestDisciplines({ subjects: ["computing"], activities: ["coding"] });
    for (const s of out) expect(s.reason).toMatch(/^This could fit because /);
  });
});
