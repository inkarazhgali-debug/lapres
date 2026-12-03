"use client"

import { useRef, useState } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { type z } from "zod"

import { step4Schema, REGIONS, type Step4Answers } from "@/lib/schemas"
import { useQuestionnaire } from "@/stores/questionnaire"

import PillSelector from "@/components/questionnaire/PillSelector"
import { Textarea } from "@/components/ui/textarea"

type Step4FormValues = z.input<typeof step4Schema>

const REGION_OPTIONS = REGIONS.map((r) => ({ label: r, value: r }))

const UNEXPECTED_ERROR = "Something went wrong. Please try again."

interface Step4FormProps {
  onBack: () => void;
  /**
   * Called after this step validates and its answers are stored. Persists the
   * answers and navigates on success. Resolves to null on success, or to a
   * user-facing error message on failure. The form stays on this step with
   * every value intact when a message is returned, so the user can retry.
   */
  onSubmit: () => Promise<string | null>;
}

/**
 * Step 4 — Where in the World?
 * Region multi-select + optional must-haves and deal-breakers textareas.
 * This is the final step; the Next button label is "Get Recommendations".
 */
export default function Step4Form({ onBack, onSubmit }: Step4FormProps) {
  const { answers, setAnswers } = useQuestionnaire()
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  // A ref, not state, so two rapid clicks cannot both pass the guard before
  // React re-renders.
  const submittingRef = useRef(false)

  const {
    control,
    register,
    watch,
    trigger,
    formState: { errors },
  } = useForm<Step4FormValues>({
    resolver: zodResolver(step4Schema),
    defaultValues: {
      preferredRegions: (answers.preferredRegions as Step4Answers["preferredRegions"]) ?? [],
      mustHaves: answers.mustHaves ?? "",
      dealBreakers: answers.dealBreakers ?? "",
    },
  })

  const watched = watch()

  async function handleSubmit() {
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitError(null)

    // On success the page navigates away, so the lock stays held until then.
    let release = true
    try {
      const valid = await trigger()
      if (!valid) return

      setSubmitting(true)
      // Stored before saving, so every answer survives a failed save.
      setAnswers({
        preferredRegions: watched.preferredRegions as Step4Answers["preferredRegions"],
        mustHaves: watched.mustHaves ?? "",
        dealBreakers: watched.dealBreakers ?? "",
      })

      const message = await onSubmit()
      if (message) {
        setSubmitError(message)
      } else {
        release = false
      }
    } catch (err) {
      // Backstop: the page handler reports its own failures as messages.
      console.error("Step 4 submit failed:", err)
      setSubmitError(UNEXPECTED_ERROR)
    } finally {
      if (release) {
        submittingRef.current = false
        setSubmitting(false)
      }
    }
  }

  return (
    <div className="space-y-6">

      {/* Preferred Regions */}
      <div>
        <label className="mb-2 block text-sm font-medium text-ink">
          Preferred Regions <span className="text-red-500">*</span>
        </label>
        <p className="mb-3 text-xs text-muted-foreground">
          Select all regions you would consider studying in.
        </p>
        <Controller
          name="preferredRegions"
          control={control}
          render={({ field }) => (
            <PillSelector
              options={REGION_OPTIONS}
              value={field.value ?? []}
              onChange={field.onChange}
              multi
            />
          )}
        />
        {errors.preferredRegions && (
          <p className="mt-1 text-xs text-red-500">
            {errors.preferredRegions.message}
          </p>
        )}
      </div>

      {/* Must-Haves */}
      <div>
        <label htmlFor="mustHaves" className="mb-2 block text-sm font-medium text-ink">
          Must-Haves
          <span className="ml-1 text-xs font-normal text-muted-foreground">(optional)</span>
        </label>
        <Textarea
          id="mustHaves"
          placeholder="e.g. English-taught programmes, affordable cost of living, warm climate…"
          className="resize-none"
          rows={3}
          {...register("mustHaves")}
        />
      </div>

      {/* Deal-Breakers */}
      <div>
        <label htmlFor="dealBreakers" className="mb-2 block text-sm font-medium text-ink">
          Deal-Breakers
          <span className="ml-1 text-xs font-normal text-muted-foreground">(optional)</span>
        </label>
        <Textarea
          id="dealBreakers"
          placeholder="e.g. No countries with extreme winters, no programmes longer than 2 years…"
          className="resize-none"
          rows={3}
          {...register("dealBreakers")}
        />
      </div>

      {/* Save error */}
      {submitError && (
        <p
          role="alert"
          className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600"
        >
          {submitError}
        </p>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className="rounded-md border border-border bg-white px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Back
        </button>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          aria-busy={submitting}
          className="rounded-md bg-gold px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-gold/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Saving…" : "Get Recommendations"}
        </button>
      </div>
    </div>
  )
}
