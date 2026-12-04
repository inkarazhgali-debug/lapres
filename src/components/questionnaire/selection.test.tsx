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

    const field = await openPicker(user, "Field of Study");
    await user.click(within(field.list).getByRole("option", { name: "Synthetic Biology" }));
    expect(field.trigger.textContent).toContain("Synthetic Biology");
    expect(screen.queryByRole("listbox")).toBeNull();

    const country = await openPicker(user, "Current Country");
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

    let field = await openPicker(user, "Field of Study");
    await user.type(screen.getByPlaceholderText("Search or type a field…"), "AI");
    await user.click(within(field.list).getByRole("option", { name: "Artificial Intelligence" }));
    expect(field.trigger.textContent).toContain("Artificial Intelligence");

    field = await openPicker(user, "Field of Study");
    await user.click(within(field.list).getByRole("option", { name: "Neuroscience" }));
    expect(field.trigger.textContent).toContain("Neuroscience");
  });

  it("shows the required new disciplines as selectable options", async () => {
    const user = userEvent.setup();
    render(<Step1Form onNext={vi.fn()} />);
    const { list } = await openPicker(user, "Field of Study");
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
