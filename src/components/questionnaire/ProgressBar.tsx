"use client"

import { cn } from "@/lib/utils"
import { STEPS } from "@/lib/steps"

interface ProgressBarProps {
  currentStep: 1 | 2 | 3 | 4;
}

/**
 * Four-step progress indicator.
 * Completed steps are filled royal blue; the active step is highlighted;
 * upcoming steps are muted.
 */
export default function ProgressBar({ currentStep }: ProgressBarProps) {
  return (
    <nav aria-label="Questionnaire progress" className="w-full">
      <ol className="flex items-center gap-0">
        {STEPS.map((step, index) => {
          const isCompleted = step.step < currentStep
          const isActive = step.step === currentStep
          const isLast = index === STEPS.length - 1

          return (
            <li key={step.step} className="flex flex-1 items-center">
              {/* Step dot */}
              <div className="flex flex-col items-center gap-1">
                <div
                  aria-current={isActive ? "step" : undefined}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors",
                    isCompleted && "border-royal bg-royal text-white",
                    isActive && "border-royal bg-white text-royal",
                    !isCompleted && !isActive && "border-mist bg-white text-mist"
                  )}
                >
                  {isCompleted ? (
                    // Checkmark for completed steps
                    <svg viewBox="0 0 12 12" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}>
                      <polyline points="1.5,6 4.5,9 10.5,3" />
                    </svg>
                  ) : (
                    step.step
                  )}
                </div>
                <span
                  className={cn(
                    "hidden text-xs font-medium sm:block",
                    isActive ? "text-royal" : "text-mist"
                  )}
                >
                  {step.title.split(" ").slice(0, 2).join(" ")}
                </span>
              </div>

              {/* Connector line between steps */}
              {!isLast && (
                <div
                  className={cn(
                    "mx-1 h-0.5 flex-1 transition-colors",
                    isCompleted ? "bg-royal" : "bg-mist/40"
                  )}
                />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
