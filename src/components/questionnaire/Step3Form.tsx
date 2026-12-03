"use client"

import { useForm, Controller, useFieldArray } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Plus } from "lucide-react"
import { type z } from "zod"

import { step3Schema, type Step3Answers, type Proficiency } from "@/lib/schemas"
import { useQuestionnaire } from "@/stores/questionnaire"

import BudgetSlider from "@/components/questionnaire/BudgetSlider"
import LanguageSkillRow from "@/components/questionnaire/LanguageSkillRow"

// Use the schema's input type so the resolver generic aligns with Zod v4
// (languageSkills has .default([]) which makes the input type include undefined)
type Step3FormValues = z.input<typeof step3Schema>

interface Step3FormProps {
  onBack: () => void;
  onNext: () => void;
}

/**
 * Step 3 — Practical Realities
 * Budget slider + dynamic list of language skill rows.
 */
export default function Step3Form({ onBack, onNext }: Step3FormProps) {
  const { answers, setAnswers } = useQuestionnaire()

  const {
    control,
    watch,
    trigger,
    setValue,
    formState: { errors },
  } = useForm<Step3FormValues>({
    resolver: zodResolver(step3Schema),
    defaultValues: {
      budgetTier: (answers.budgetTier as Step3Answers["budgetTier"]) ?? undefined,
      languageSkills: answers.languageSkills ?? [],
    },
  })

  const { fields, append, remove } = useFieldArray({
    control,
    name: "languageSkills",
  })

  const watched = watch()

  async function handleNext() {
    const valid = await trigger()
    if (!valid) return
    setAnswers({
      budgetTier: watched.budgetTier as Step3Answers["budgetTier"],
      languageSkills: (watched.languageSkills ?? []).filter(
        (s) => s.language && s.proficiency
      ) as Step3Answers["languageSkills"],
    })
    onNext()
  }

  function addLanguage() {
    append({ language: "", proficiency: "Basic" })
  }

  return (
    <div className="space-y-8">

      {/* Budget */}
      <div>
        <label className="mb-2 block text-sm font-medium text-ink">
          Annual Budget <span className="text-red-500">*</span>
        </label>
        <p className="mb-4 text-xs text-muted-foreground">
          Approximate total cost per year including tuition and living expenses.
        </p>
        <Controller
          name="budgetTier"
          control={control}
          render={({ field }) => (
            <BudgetSlider
              value={field.value as Step3Answers["budgetTier"] | undefined}
              onChange={field.onChange}
            />
          )}
        />
        {errors.budgetTier && (
          <p className="mt-2 text-xs text-red-500">{errors.budgetTier.message}</p>
        )}
      </div>

      {/* Language Skills */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <label className="text-sm font-medium text-ink">
            Language Skills
          </label>
          <button
            type="button"
            onClick={addLanguage}
            className="flex items-center gap-1 rounded-md border border-border bg-white px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Language
          </button>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">
          Add any languages you speak and your proficiency level.
        </p>

        {fields.length === 0 && (
          <p className="rounded-lg border border-dashed border-mist/60 py-6 text-center text-sm text-muted-foreground">
            No languages added yet.
          </p>
        )}

        <div className="space-y-3">
          {fields.map((field, index) => (
            <LanguageSkillRow
              key={field.id}
              index={index}
              language={watched.languageSkills?.[index]?.language ?? ""}
              proficiency={(watched.languageSkills?.[index]?.proficiency ?? "") as Proficiency | ""}
              onLanguageChange={(val) =>
                setValue(`languageSkills.${index}.language`, val, {
                  shouldValidate: true,
                })
              }
              onProficiencyChange={(val) =>
                setValue(`languageSkills.${index}.proficiency`, val, {
                  shouldValidate: true,
                })
              }
              onRemove={() => remove(index)}
            />
          ))}
        </div>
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
