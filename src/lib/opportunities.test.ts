import { describe, expect, it } from "vitest";

import { OPPORTUNITIES, getOpportunity, opportunitySchema, statusOf, type Opportunity } from "@/lib/data/opportunities";
import { parseFilters, searchOpportunities } from "./opportunities";

const base = parseFilters({});

describe("catalogue integrity", () => {
  it("has about 30 entries with unique, stable slugs", () => {
    expect(OPPORTUNITIES.length).toBeGreaterThanOrEqual(25);
    const slugs = OPPORTUNITIES.map((o) => o.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("links only to https official pages on the provider's own domain, with a check date", () => {
    for (const o of OPPORTUNITIES) {
      const url = new URL(o.officialUrl);
      expect(url.protocol).toBe("https:");
      expect(url.hostname.endsWith(o.sourceName.replace(/^www\./, ""))).toBe(true);
      expect(o.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(o.summary.length).toBeGreaterThan(20);
    }
  });

  it("contains no invented dates: every entry without a confirmed cycle has no dates", () => {
    for (const o of OPPORTUNITIES) {
      if (!o.cycle) {
        expect(o.opensAt).toBeNull();
        expect(o.deadline).toBeNull();
        expect(statusOf(o)).toBe("check-official");
      }
    }
  });

  it("rejects dates that don't belong to a named cycle", () => {
    const bad = { ...OPPORTUNITIES[0], deadline: "2027-01-10", cycle: null };
    expect(opportunitySchema.safeParse(bad).success).toBe(false);
  });
});

describe("statusOf (confirmed dates only)", () => {
  const withDates = (o: Partial<Opportunity>) => ({ ...OPPORTUNITIES[0], cycle: "2027", ...o }) as Opportunity;
  it("derives open, upcoming and closed only from confirmed dates", () => {
    expect(statusOf(withDates({ opensAt: "2027-01-01", deadline: "2027-03-01" }), "2027-02-01")).toBe("open");
    expect(statusOf(withDates({ opensAt: "2027-01-01", deadline: "2027-03-01" }), "2026-12-01")).toBe("upcoming");
    expect(statusOf(withDates({ opensAt: null, deadline: "2027-03-01" }), "2027-04-01")).toBe("closed");
    expect(statusOf({ ...OPPORTUNITIES[0], cycle: null, opensAt: null, deadline: null })).toBe("check-official");
  });
});

describe("search, filters and sorting", () => {
  it("finds by name, provider and keyword (accent-insensitive)", () => {
    expect(searchOpportunities({ ...base, q: "chevening" }).map((o) => o.slug)).toEqual(["chevening-scholarships"]);
    expect(searchOpportunities({ ...base, q: "european commission" }).every((o) => o.provider === "European Commission")).toBe(true);
    expect(searchOpportunities({ ...base, q: "turkiye" }).map((o) => o.slug)).toContain("turkiye-burslari");
  });

  it("filters by type, scope, field and funding", () => {
    expect(searchOpportunities({ ...base, type: "competition" }).every((o) => o.type === "competition")).toBe(true);
    expect(searchOpportunities({ ...base, scope: "Germany" }).every((o) => o.scope.includes("Germany"))).toBe(true);
    const computing = searchOpportunities({ ...base, field: "Computing & Data" });
    expect(computing.every((o) => o.fields.includes("Computing & Data") || o.fields.includes("Any field"))).toBe(true);
    expect(searchOpportunities({ ...base, funding: "paid" }).every((o) => o.funding === "paid")).toBe(true);
  });

  it("deadline filters only match confirmed dates", () => {
    expect(searchOpportunities({ ...base, status: "open" })).toEqual([]);
    expect(searchOpportunities({ ...base, status: "check-official" })).toHaveLength(OPPORTUNITIES.length);
  });

  it("sorts confirmed upcoming deadlines first, soonest first", () => {
    const a = { ...OPPORTUNITIES[0], slug: "a", cycle: "2027", deadline: "2027-05-01" } as Opportunity;
    const b = { ...OPPORTUNITIES[1], slug: "b", cycle: "2027", deadline: "2027-02-01" } as Opportunity;
    const c = { ...OPPORTUNITIES[2], slug: "c" } as Opportunity;
    expect(searchOpportunities({ ...base, sort: "deadline" }, null, "2027-01-01", [c, a, b]).map((o) => o.slug)).toEqual(["b", "a", "c"]);
  });

  it("ranks by the student's field and regions without hiding anything", () => {
    const ranked = searchOpportunities(base, { fieldOfStudy: "Physics", preferredRegions: ["North America"] });
    expect(ranked).toHaveLength(OPPORTUNITIES.length);
    expect(ranked[0].regions.includes("North America") || ranked[0].fields.includes("Physical & Earth Sciences")).toBe(true);
  });

  it("ignores unknown filter values and resetting restores the full catalogue", () => {
    const f = parseFilters({ type: "nonsense", funding: "free money", sort: "random" });
    expect(f.type).toBe("");
    expect(f.funding).toBe("");
    expect(f.sort).toBe("relevance");
    expect(searchOpportunities(parseFilters({}))).toHaveLength(OPPORTUNITIES.length);
  });

  it("looks up entries by slug only", () => {
    expect(getOpportunity("chevening-scholarships")?.name).toBe("Chevening Scholarships");
    expect(getOpportunity("../etc/passwd")).toBeUndefined();
  });
});
