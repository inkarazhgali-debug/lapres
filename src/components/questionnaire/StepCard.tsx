"use client"

import { AnimatePresence, motion } from "framer-motion"
import ProgressBar from "@/components/questionnaire/ProgressBar"

interface StepCardProps {
  currentStep: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  onBack?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  children: React.ReactNode;
}

/**
 * Full-width centred card wrapping each questionnaire step.
 * Applies a framer-motion fade+slide transition when the step changes.
 * Back/Next buttons are rendered here so each step form only owns its fields.
 */
export default function StepCard({
  currentStep,
  title,
  subtitle,
  onBack,
  onNext,
  nextLabel = "Next",
  nextDisabled = false,
  children,
}: StepCardProps) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-10">
      {/* Progress indicator */}
      <div className="mb-8">
        <ProgressBar currentStep={currentStep} />
      </div>

      {/* Animated step content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentStep}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          transition={{ duration: 0.25, ease: "easeInOut" }}
          className="rounded-2xl border border-border bg-white/80 px-8 py-10 shadow-sm backdrop-blur-sm"
        >
          {/* Step heading */}
          <div className="mb-6">
            <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-mist">
              Step {currentStep} of 4
            </p>
            <h2 className="font-serif text-2xl font-semibold text-ink">
              {title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
          </div>

          {/* Step form fields */}
          <div className="space-y-6">{children}</div>

          {/* Navigation buttons */}
          <div className="mt-8 flex items-center justify-between gap-4">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                className="rounded-md border border-border bg-white px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
              >
                Back
              </button>
            ) : (
              <div />
            )}

            {onNext && (
              <button
                type="button"
                onClick={onNext}
                disabled={nextDisabled}
                className="rounded-md bg-royal px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {nextLabel}
              </button>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
