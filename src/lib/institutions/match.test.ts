import { describe, expect, it } from "vitest";

import { countryMatches, normaliseName, pickInstitution, type Candidate } from "./match";

const c = (over: Partial<Candidate>): Candidate => ({
  id: "Q1",
  label: "KU Leuven",
  aliases: ["Katholieke Universiteit Leuven"],
  description: "university in Leuven, Belgium",
  instanceOf: ["Q3918"],
  countryNames: ["Belgium"],
  ...over,
});

describe("institution matching", () => {
  it("accepts the same name, same country, higher-education item", () => {
    expect(pickInstitution({ institution: "KU Leuven", country: "Belgium" }, [c({})])?.id).toBe("Q1");
  });

  it("matches through aliases and accents", () => {
    const eth = c({ id: "Q11942", label: "ETH Zurich", aliases: ["Eidgenössische Technische Hochschule Zürich"], countryNames: ["Switzerland"] });
    expect(pickInstitution({ institution: "Eidgenossische Technische Hochschule Zurich", country: "Switzerland" }, [eth])?.id).toBe("Q11942");
  });

  it("rejects a same-named institution in another country", () => {
    expect(pickInstitution({ institution: "KU Leuven", country: "Netherlands" }, [c({})])).toBeNull();
  });

  it("rejects things that aren't higher-education institutions", () => {
    const town = c({ label: "Leuven", aliases: [], description: "city in Flemish Brabant, Belgium", instanceOf: ["Q515"] });
    expect(pickInstitution({ institution: "Leuven", country: "Belgium" }, [town])).toBeNull();
  });

  it("rejects loosely similar names rather than guessing", () => {
    const other = c({ label: "University of Amsterdam", aliases: [], countryNames: ["Netherlands"] });
    expect(pickInstitution({ institution: "Vrije Universiteit Amsterdam", country: "Netherlands" }, [other])).toBeNull();
  });

  it("prefers the closest name when several qualify", () => {
    const a = c({ id: "QA", label: "University of Toronto", aliases: [], countryNames: ["Canada"] });
    const b = c({ id: "QB", label: "University of Toronto Scarborough", aliases: [], countryNames: ["Canada"] });
    expect(pickInstitution({ institution: "University of Toronto", country: "Canada" }, [b, a])?.id).toBe("QA");
  });

  it("understands common country name variants", () => {
    expect(countryMatches("United States", ["United States of America"])).toBe(true);
    expect(countryMatches("UK", ["United Kingdom"])).toBe(true);
    expect(countryMatches("Turkey", ["Türkiye"])).toBe(true);
    expect(countryMatches("Austria", ["Australia"])).toBe(false);
  });

  it("normalises names for comparison", () => {
    expect(normaliseName("The University of São Paulo")).toBe("university sao paulo");
  });
});
