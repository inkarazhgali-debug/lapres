import { describe, expect, it } from "vitest";

import { exploreUniversityPath, parseExploreQuery } from "./explore";

describe("parseExploreQuery", () => {
  it("accepts a name and a known country, tidying whitespace", () => {
    expect(parseExploreQuery({ name: "  KU   Leuven ", country: "Belgium" })).toEqual({ name: "KU Leuven", country: "Belgium" });
  });

  it.each([
    [{}],
    [{ name: "KU Leuven" }],
    [{ name: "", country: "Belgium" }],
    [{ name: "KU Leuven", country: "Atlantis" }],
    [{ name: "x".repeat(121), country: "Belgium" }],
    [{ name: ["a", "b"], country: "Belgium" }],
  ])("rejects %o", (params) => {
    expect(parseExploreQuery(params as never)).toBeNull();
  });

  it("builds encoded profile links", () => {
    expect(exploreUniversityPath("École Polytechnique", "France")).toBe(
      "/explore/university?name=%C3%89cole+Polytechnique&country=France"
    );
  });
});
