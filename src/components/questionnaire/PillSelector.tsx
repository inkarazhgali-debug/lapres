"use client"

import { cn } from "@/lib/utils"

interface PillOption {
  label: string;
  value: string;
}

interface PillSelectorProps {
  options: PillOption[];
  value: string[];
  onChange: (value: string[]) => void;
  /** When false (default) only one option can be selected at a time. */
  multi?: boolean;
  className?: string;
}

/**
 * Reusable grid of toggleable pill/card buttons.
 * Used for Education Level, Graduation Year (single-select)
 * and Spheres of Interest, Preferred Regions (multi-select).
 */
export default function PillSelector({
  options,
  value,
  onChange,
  multi = false,
  className,
}: PillSelectorProps) {
  function handleToggle(optionValue: string) {
    if (multi) {
      if (value.includes(optionValue)) {
        onChange(value.filter((v) => v !== optionValue))
      } else {
        onChange([...value, optionValue])
      }
    } else {
      // Single-select: selecting the already-selected item deselects it
      onChange(value.includes(optionValue) ? [] : [optionValue])
    }
  }

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {options.map((option) => {
        const selected = value.includes(option.value)
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => handleToggle(option.value)}
            aria-pressed={selected}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2",
              selected
                ? "border-royal bg-royal text-white"
                : "border-border bg-white text-ink hover:border-royal hover:bg-accentLight"
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
