import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import postcss from "postcss";
import tailwindcss from "tailwindcss";
import { useState } from "react";

import tailwindConfig from "../../../tailwind.config";
import PillSelector from "@/components/questionnaire/PillSelector";
import Step1Form from "@/components/questionnaire/Step1Form";
import { Command, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { useQuestionnaire } from "@/stores/questionnaire";

// jsdom lacks these browser APIs, which Radix Popover and cmdk call.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  Element.prototype.scrollIntoView ??= vi.fn();
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.releasePointerCapture ??= vi.fn();
});

beforeEach(() => useQuestionnaire.getState().reset());
afterEach(() => {
  cleanup();
  document.head.querySelectorAll("style[data-test-tailwind]").forEach((s) => s.remove());
});

/**
 * Compiles the real Tailwind utilities for the given markup and injects them,
 * so jsdom's getComputedStyle (and user-event's pointer-events check) see the
 * same pointer-events rules a browser would.
 */
async function injectTailwindFor(html: string) {
  const result = await postcss([
    tailwindcss({ ...tailwindConfig, content: [{ raw: html, extension: "html" }] }),
  ]).process("@tailwind utilities;", { from: undefined });
  const style = document.createElement("style");
  style.setAttribute("data-test-tailwind", "");
  style.textContent = result.css;
  document.head.appendChild(style);
}

describe("CommandItem (shared by field, country and language pickers)", () => {
  it("enabled items accept real clicks with the compiled Tailwind styles applied", async () => {
    const onSelect = vi.fn();
    const { container } = render(
      <Command>
        <CommandList>
          <CommandGroup>
            <CommandItem value="France" onSelect={onSelect}>France</CommandItem>
            <CommandItem value="Japan" disabled>Japan</CommandItem>
          </CommandGroup>
        </CommandList>
      </Command>
    );
    await injectTailwindFor(container.innerHTML);

    const france = screen.getByText("France");
    // cmdk 1.x marks enabled items with data-disabled="false".
    expect(france.getAttribute("data-disabled")).toBe("false");
    expect(getComputedStyle(france).pointerEvents).not.toBe("none");

    // user-event throws if pointer-events: none would block the click.
    await userEvent.click(france);
    expect(onSelect).toHaveBeenCalledWith("France");

    // Genuinely disabled items stay unclickable.
    expect(getComputedStyle(screen.getByText("Japan")).pointerEvents).toBe("none");
  });
});

function PillHarness({ multi, initial = [] }: { multi?: boolean; initial?: string[] }) {
  const [value, setValue] = useState<string[]>(initial);
  return (
    <>
      <PillSelector
        multi={multi}
        value={value}
        onChange={setValue}
        options={["Arts", "Sciences", "Technology"].map((v) => ({ label: v, value: v }))}
      />
      <output data-testid="value">{value.join(",")}</output>
    </>
  );
}

describe("PillSelector", () => {
  it("multi-select: selects several options and deselects one", async () => {
    const user = userEvent.setup();
    render(<PillHarness multi />);
    await user.click(screen.getByRole("button", { name: "Arts" }));
    await user.click(screen.getByRole("button", { name: "Technology" }));
    expect(screen.getByTestId("value").textContent).toBe("Arts,Technology");
    expect(screen.getByRole("button", { name: "Arts" }).getAttribute("aria-pressed")).toBe("true");

    await user.click(screen.getByRole("button", { name: "Arts" }));
    expect(screen.getByTestId("value").textContent).toBe("Technology");
    expect(screen.getByRole("button", { name: "Arts" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("single-select: picking another option replaces the choice; re-clicking clears it", async () => {
    const user = userEvent.setup();
    render(<PillHarness />);
    await user.click(screen.getByRole("button", { name: "Arts" }));
    await user.click(screen.getByRole("button", { name: "Sciences" }));
    expect(screen.getByTestId("value").textContent).toBe("Sciences");
    await user.click(screen.getByRole("button", { name: "Sciences" }));
    expect(screen.getByTestId("value").textContent).toBe("");
  });
});

/** Opens a Step 1 combobox by its label and returns the open listbox. */
async function openPicker(user: ReturnType<typeof userEvent.setup>, label: string) {
  const trigger = screen.getByText(label).parentElement!.querySelector("button[aria-expanded]")!;
  await user.click(trigger as HTMLElement);
  return { trigger: trigger as HTMLElement, list: await screen.findByRole("listbox") };
}

describe("Step1Form selection", () => {
  it("selects a new discipline and a country, and keeps them after Next", async () => {
    const user = userEvent.setup();
    const onNext = vi.fn();
    render(<Step1Form onNext={onNext} />);

    await user.click(screen.getByRole("button", { name: "Bachelor's" }));

    const field = await openPicker(user, "What would you like to study?");
    await user.click(within(field.list).getByRole("option", { name: "Synthetic Biology" }));
    expect(field.trigger.textContent).toContain("Synthetic Biology");
    expect(screen.queryByRole("listbox")).toBeNull();

    const country = await openPicker(user, "Where are you living now?");
    await user.type(screen.getByPlaceholderText("Search countries…"), "Fra");
    await user.click(within(country.list).getByRole("option", { name: "France" }));
    expect(country.trigger.textContent).toContain("France");

    const year = String(new Date().getFullYear() + 1);
    await user.click(screen.getByRole("button", { name: year }));
    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(onNext).toHaveBeenCalledTimes(1);
    const saved = useQuestionnaire.getState().answers;
    expect(saved.fieldOfStudy).toBe("Synthetic Biology");
    expect(saved.currentCountry).toBe("France");
    expect(saved.educationLevel).toBe("Bachelor's");

    // Coming back to Step 1 (a remount) shows the stored selections.
    cleanup();
    render(<Step1Form onNext={onNext} />);
    expect(screen.getByText("Synthetic Biology")).toBeTruthy();
    expect(screen.getByText("France")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Bachelor's" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("finds disciplines by alias and lets the student change their choice", async () => {
    const user = userEvent.setup();
    render(<Step1Form onNext={vi.fn()} />);

    let field = await openPicker(user, "What would you like to study?");
    await user.type(screen.getByPlaceholderText("Search or type a field…"), "AI");
    await user.click(within(field.list).getByRole("option", { name: "Artificial Intelligence" }));
    expect(field.trigger.textContent).toContain("Artificial Intelligence");

    field = await openPicker(user, "What would you like to study?");
    await user.click(within(field.list).getByRole("option", { name: "Neuroscience" }));
    expect(field.trigger.textContent).toContain("Neuroscience");
  });

  it("lets an unsure student discover, compare and change a field, then continue", async () => {
    const user = userEvent.setup();
    const onNext = vi.fn();
    render(<Step1Form onNext={onNext} />);

    await user.click(screen.getByRole("button", { name: "Not sure yet? Let's explore together" }));
    expect(screen.getByRole("heading", { name: "Let's explore together" })).toBeTruthy();

    // Nothing chosen yet: a gentle message, no suggestions.
    await user.click(screen.getByRole("button", { name: "Show fields worth exploring" }));
    expect(screen.getByText(/We haven't found the right matches yet/)).toBeTruthy();

    // "I'm not sure" is offered for every question; real answers replace it.
    expect(screen.getAllByRole("button", { name: "I'm not sure" })).toHaveLength(3);
    await user.click(screen.getByRole("button", { name: "Biology" }));
    await user.click(screen.getByRole("button", { name: "Experimenting in a lab" }));
    await user.click(screen.getByRole("button", { name: "People's health" }));
    await user.click(screen.getByRole("button", { name: "Show fields worth exploring" }));

    expect(screen.getByText(/not a test or a verdict/)).toBeTruthy();
    const choose = screen.getByRole("button", { name: "Explore Biotechnology" });
    await user.click(choose);
    expect(screen.getByRole("button", { name: "Chosen" }).getAttribute("aria-pressed")).toBe("true");

    // Changing their mind is fine.
    const other = screen.getAllByRole("button", { name: /^Explore / })[0];
    const otherName = other.textContent!.replace(/^Explore /, "");
    await user.click(other);
    const trigger = screen.getByText("What would you like to study?").parentElement!.querySelector("button[aria-expanded]")!;
    expect(trigger.textContent).toContain(otherName);

    await user.click(screen.getByRole("button", { name: "Bachelor's" }));
    await openPicker(user, "Where are you living now?");
    await user.type(screen.getByPlaceholderText("Search countries…"), "Ken");
    await user.click(within(screen.getByRole("listbox")).getByRole("option", { name: "Kenya" }));
    await user.click(screen.getByRole("button", { name: String(new Date().getFullYear() + 1) }));
    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(onNext).toHaveBeenCalledTimes(1);
    expect(useQuestionnaire.getState().answers.fieldOfStudy).toBe(otherName);
  });

  it("keeps the direct path: closing discovery leaves the field picker as before", async () => {
    const user = userEvent.setup();
    render(<Step1Form onNext={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Not sure yet? Let's explore together" }));
    await user.click(screen.getByRole("button", { name: "I'd rather pick from the list" }));
    expect(screen.queryByRole("heading", { name: "Let's explore together" })).toBeNull();
    const field = await openPicker(user, "What would you like to study?");
    await user.click(within(field.list).getByRole("option", { name: "Robotics" }));
    expect(field.trigger.textContent).toContain("Robotics");
  });

  it("shows the required new disciplines as selectable options", async () => {
    const user = userEvent.setup();
    render(<Step1Form onNext={vi.fn()} />);
    const { list } = await openPicker(user, "What would you like to study?");
    for (const name of [
      "Bioengineering", "Biomedical Engineering", "Biotechnology", "Computational Biology",
      "Synthetic Biology", "Genetic Engineering", "Neuroscience", "Biomedical Sciences",
      "Bioinformatics", "Environmental Engineering", "Renewable Energy Engineering", "Robotics",
      "Artificial Intelligence", "Data Science", "Materials Science", "Nanotechnology",
      "Chemical Engineering", "Aerospace Engineering", "Cognitive Science", "Public Health",
      "Pharmaceutical Sciences",
    ]) {
      expect(within(list).getByRole("option", { name })).toBeTruthy();
    }
  });
});
