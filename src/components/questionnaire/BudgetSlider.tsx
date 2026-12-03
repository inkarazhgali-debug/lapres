"use client"

import { cn } from "@/lib/utils"
import { BUDGET_TIERS, type BudgetTier } from "@/lib/schemas"

interface BudgetSliderProps {
  value: BudgetTier | undefined;
  onChange: (value: BudgetTier) => void;
  className?: string;
}

/**
 * Styled range slider with five labelled tick marks, one per BudgetTier.
 * The slider index (0–4) maps to the BUDGET_TIERS array.
 */
export default function BudgetSlider({
  value,
  onChange,
  className,
}: BudgetSliderProps) {
  const currentIndex = value ? BUDGET_TIERS.indexOf(value) : -1

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const index = Number(e.target.value)
    onChange(BUDGET_TIERS[index])
  }

  return (
    <div className={cn("space-y-3", className)}>
      {/* Slider track */}
      <div className="relative px-1">
        <input
          type="range"
          min={0}
          max={BUDGET_TIERS.length - 1}
          step={1}
          value={currentIndex === -1 ? 0 : currentIndex}
          onChange={handleChange}
          className="h-2 w-full cursor-pointer appearance-none rounded-full bg-mist/40 accent-royal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
          aria-label="Annual budget"
          aria-valuetext={value ?? "Not selected"}
        />
      </div>

      {/* Tick labels */}
      <div className="flex justify-between px-1">
        {BUDGET_TIERS.map((tier, index) => (
          <button
            key={tier}
            type="button"
            onClick={() => onChange(tier)}
            className={cn(
              "flex flex-col items-center gap-1 rounded-sm px-1 text-xs transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal",
              index === currentIndex
                ? "font-semibold text-royal"
                : "text-mist hover:text-ink"
            )}
          >
            {/* Tick mark */}
            <span
              className={cn(
                "block h-1.5 w-1.5 rounded-full",
                index === currentIndex ? "bg-royal" : "bg-mist/60"
              )}
            />
            {tier}
          </button>
        ))}
      </div>

      {/* Selected value display */}
      {value && (
        <p className="text-center text-sm font-medium text-royal">
          {value} / year
        </p>
      )}
    </div>
  )
}
