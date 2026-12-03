// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fc from "fast-check";

import {
  downloadSessionJSON,
  sessionExportFilename,
  type ExportableSession,
} from "@/lib/export";
import {
  BUDGET_TIERS,
  PROFICIENCIES,
  REGIONS,
  SPHERES,
  type AllAnswers,
} from "@/lib/schemas";

const answersArb: fc.Arbitrary<AllAnswers> = fc.record({
  educationLevel: fc.constantFrom("High School", "Bachelor's", "Master's"),
  fieldOfStudy: fc.string({ minLength: 1 }),
  currentCountry: fc.string({ minLength: 1 }),
  graduationYear: fc.integer({ min: 2000, max: 2100 }),
  spheresOfInterest: fc.uniqueArray(fc.constantFrom(...SPHERES), { minLength: 1 }),
  dreamJob: fc.string(),
  budgetTier: fc.constantFrom(...BUDGET_TIERS),
  languageSkills: fc.array(
    fc.record({
      language: fc.string({ minLength: 1 }),
      proficiency: fc.constantFrom(...PROFICIENCIES),
    })
  ),
  preferredRegions: fc.uniqueArray(fc.constantFrom(...REGIONS), { minLength: 1 }),
  mustHaves: fc.string(),
  dealBreakers: fc.string(),
});

const sessionArb: fc.Arbitrary<ExportableSession> = fc.record({
  id: fc.uuid(),
  created_at: fc
    .date({ min: new Date("2020-01-01T00:00:00Z"), max: new Date("2100-01-01T00:00:00Z"), noInvalidDate: true })
    .map((d) => d.toISOString()),
  answers: answersArb,
  narrative: fc.string({ minLength: 1 }),
  recommendations: fc.array(
    fc.record({
      country: fc.string({ minLength: 1 }),
      institution: fc.string({ minLength: 1 }),
      program: fc.string({ minLength: 1 }),
      rationale: fc.string({ minLength: 1 }),
      annualCost: fc.string({ minLength: 1 }),
    }),
    { minLength: 1, maxLength: 5 }
  ),
});

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

let blobs: Blob[];
let downloads: string[];

beforeEach(() => {
  blobs = [];
  downloads = [];
  // jsdom implements neither object URLs nor download navigation.
  URL.createObjectURL = vi.fn((b: Blob) => {
    blobs.push(b);
    return `blob:test/${blobs.length}`;
  }) as typeof URL.createObjectURL;
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push(this.download);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("downloadSessionJSON", () => {
  // Feature: lapres, Property 12: JSON export contains all required fields
  it("Property 12: the exported JSON contains id, created_at, answers, narrative and recommendations", async () => {
    await fc.assert(
      fc.asyncProperty(sessionArb, async (session) => {
        blobs = [];
        downloads = [];
        downloadSessionJSON(session);

        expect(blobs).toHaveLength(1);
        expect(blobs[0].type).toBe("application/json");
        const parsed = JSON.parse(await readBlob(blobs[0]));

        for (const key of ["id", "created_at", "answers", "narrative", "recommendations"]) {
          expect(parsed[key]).not.toBeNull();
          expect(parsed[key]).not.toBeUndefined();
        }
        expect(parsed).toEqual({
          id: session.id,
          created_at: session.created_at,
          answers: session.answers,
          narrative: session.narrative,
          recommendations: session.recommendations,
        });
        expect(downloads).toEqual([sessionExportFilename(session.id)]);
        expect(downloads[0]).toContain(session.id);
      }),
      { numRuns: 100 }
    );
  });

  it("exports only the documented fields (no user_id)", async () => {
    const session = fc.sample(sessionArb, 1)[0];
    downloadSessionJSON({ ...session, user_id: "secret-user" } as ExportableSession);
    const parsed = JSON.parse(await readBlob(blobs[0]));
    expect(Object.keys(parsed).sort()).toEqual(
      ["answers", "created_at", "id", "narrative", "recommendations"]
    );
  });

  it("names the file after the session id", () => {
    expect(sessionExportFilename("0b4c2f6e-1a2b-4c3d-8e9f-001122334455")).toBe(
      "lapres-session-0b4c2f6e-1a2b-4c3d-8e9f-001122334455.json"
    );
  });

  it("refuses to export incomplete session data", () => {
    const session = fc.sample(sessionArb, 1)[0];
    for (const field of ["id", "created_at", "answers", "narrative", "recommendations"] as const) {
      expect(() => downloadSessionJSON({ ...session, [field]: null } as unknown as ExportableSession)).toThrow(/incomplete/);
    }
    expect(blobs).toHaveLength(0);
    expect(downloads).toHaveLength(0);
  });

  it("revokes the object URL after the download starts", () => {
    vi.useFakeTimers();
    downloadSessionJSON(fc.sample(sessionArb, 1)[0]);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:test/1");
    expect(document.querySelectorAll("a[download]")).toHaveLength(0);
  });
});
