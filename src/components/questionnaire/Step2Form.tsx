"use client"

import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { step2Schema, SPHERES, type Step2Answers } from "@/lib/schemas"
import { useQuestionnaire } from "@/stores/questionnaire"
import { type z } from "zod"

// Use the schema's inferred input type for the form so zodResolver types align.
// dreamJob has a default so its input is string | undefined; we coerce on save.
type Step2FormValues = z.input<typeof step2Schema>

import PillSelector from "@/components/questionnaire/PillSelector"
import { Textarea } from "@/components/ui/textarea"

const SPHERE_OPTIONS = SPHERES.map((s) => ({ label: s, value: s }))

interface Step2FormProps {
  onBack: () => void;
  onNext: () => void;
}

/**
 * Step 2 — What Moves You?
 * Multi-select sphere grid + optional dream job textarea.
 */
export default function Step2Form({ onBack, onNext }: Step2FormProps) {
  const { answers, setAnswers } = useQuestionnaire()

  const {
    control,
    register,
    watch,
    trigger,
    formState: { errors },
  } = useForm<Step2FormValues>({
    resolver: zodResolver(step2Schema),
    defaultValues: {
      spheresOfInterest: (answers.spheresOfInterest as Step2Answers["spheresOfInterest"]) ?? [],
      dreamJob: answers.dreamJob ?? "",
    },
  })

  const watched = watch()

  async function handleNext() {
    const valid = await trigger()
    if (!valid) return
    setAnswers({
      spheresOfInterest: watched.spheresOfInterest,
      dreamJob: watched.dreamJob ?? "",
    })
    onNext()
  }

  return (
    <div className="space-y-6">

      {/* Spheres of Interest */}
      <div>
        <label className="mb-2 block text-sm font-medium text-ink">
          Spheres of Interest <span className="text-red-500">*</span>
        </label>
        <p className="mb-3 text-xs text-muted-foreground">
          Select all that apply.
        </p>
        <Controller
          name="spheresOfInterest"
          control={control}
          render={({ field }) => (
            <PillSelector
              options={SPHERE_OPTIONS}
              value={field.value ?? []}
              onChange={field.onChange}
              multi
              className="grid grid-cols-3 gap-2 sm:grid-cols-3"
            />
          )}
        />
        {errors.spheresOfInterest && (
          <p className="mt-1 text-xs text-red-500">
            {errors.spheresOfInterest.message}
          </p>
        )}
      </div>

      {/* Dream Job */}
      <div>
        <label htmlFor="dreamJob" className="mb-2 block text-sm font-medium text-ink">
          Dream Job / Career Aspiration
        </label>
        <Textarea
          id="dreamJob"
          placeholder="e.g. Product designer at a sustainable architecture firm…"
          className="resize-none"
          rows={3}
          {...register("dreamJob")}
        />
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={onBack}
          className="rounded-md border border-border bg-white px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleNext}
          className="rounded-md bg-royal px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
        >
          Next
        </button>
      </div>
    </div>
  )
}
