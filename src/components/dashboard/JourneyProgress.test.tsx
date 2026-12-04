import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

import JourneyProgress, { journeySteps } from "./JourneyProgress";
import CardImage from "@/components/media/CardImage";

afterEach(cleanup);

describe("JourneyProgress", () => {
  it("marks completed steps from real activity", () => {
    const steps = journeySteps({ hasAnswers: true, sessionCount: 2, savedCount: 0, hasAsked: false });
    expect(steps.map((s) => s.done)).toEqual([true, true, false, false]);
  });

  it("is calm: no percentages or deadlines, and accessible status for each step", () => {
    render(<JourneyProgress hasAnswers sessionCount={1} savedCount={0} hasAsked={false} />);
    expect(screen.getByText("Go at your own pace. There's no order or deadline.")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/%|behind|hurry|deadline approaching/i);
    const first = screen.getByText("Tell us about yourself").closest("a")!;
    expect(first.textContent).toContain("(done)");
    const ask = screen.getByText("Ask your questions").closest("a")!;
    expect(ask.getAttribute("href")).toBe("/ask");
    expect(ask.textContent).toContain("(not yet)");
  });

  it("encourages a first step when nothing is done yet", () => {
    render(<JourneyProgress hasAnswers={false} sessionCount={0} savedCount={0} hasAsked={false} />);
    expect(screen.getByText("Start wherever feels comfortable.")).toBeTruthy();
  });
});

describe("CardImage", () => {
  it("shows a branded fallback, never a stand-in photo, when there's no image", () => {
    const { container } = render(<CardImage photo={null} alt="KU Leuven" />);
    expect(container.querySelector("img")).toBeNull();
  });

  it("credits the author and licence and labels what the image shows", () => {
    render(
      <CardImage
        alt="Berlin"
        label="Capital · Berlin"
        photo={{ src: "https://upload.wikimedia.org/x.jpg", width: 1200, height: 800, pageUrl: "https://commons.wikimedia.org/wiki/File:X.jpg", author: "Thomas Wolf", licence: "CC BY-SA 3.0", subject: "location", caption: null }}
      />
    );
    expect(screen.getByText("Capital · Berlin")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Thomas Wolf" }).getAttribute("href")).toBe("https://commons.wikimedia.org/wiki/File:X.jpg");
    expect(document.body.textContent).toContain("CC BY-SA 3.0");
  });
});
