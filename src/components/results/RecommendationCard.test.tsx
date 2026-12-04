import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import RecommendationCard from "./RecommendationCard";

const REC = { country: "Japan", institution: "Kyoto University", program: "MSc Bioengineering", rationale: "Lab access.", annualCost: "¥535,800" };

afterEach(cleanup);

describe("RecommendationCard", () => {
  it("links the whole card to its detail page with an accessible name", () => {
    render(<RecommendationCard recommendation={REC} href="/sessions/abc/recommendations/2" />);
    const link = screen.getByRole("link", { name: "Explore Kyoto University: MSc Bioengineering" });
    expect(link.getAttribute("href")).toBe("/sessions/abc/recommendations/2");
    expect(link.className).toContain("focus-visible:ring-royal");
  });

  it("renders without a link before the session is saved", () => {
    render(<RecommendationCard recommendation={REC} />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText("Kyoto University")).toBeTruthy();
  });

  it("labels the cost as an AI estimate", () => {
    render(<RecommendationCard recommendation={REC} />);
    expect(screen.getByText("Estimated annual cost (AI estimate)")).toBeTruthy();
  });
});
