"use client"

import { useState } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Check, ChevronsUpDown } from "lucide-react"

import { step1Schema, type Step1Answers } from "@/lib/schemas"
import { useQuestionnaire } from "@/stores/questionnaire"
import { COUNTRIES } from "@/lib/data/countries"
import { DISCIPLINES, DISCIPLINE_GROUPS } from "@/lib/data/disciplines"

import PillSelector from "@/components/questionnaire/PillSelector"
import DiscoveryHelper from "@/components/questionnaire/DiscoveryHelper"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { cn } from "@/lib/utils"

const EDUCATION_OPTIONS = [
  { label: "High School", value: "High School" },
  { label: "Bachelor's", value: "Bachelor's" },
  { label: "Master's", value: "Master's" },
]

const FIELD_GROUPS = DISCIPLINE_GROUPS.map((group) => ({
  group,
  fields: DISCIPLINES.filter((d) => d.group === group),
})).filter((g) => g.fields.length > 0)

function getGraduationYears(): number[] {
  const current = new Date().getFullYear()
  return [current - 1, current, current + 1, current + 2]
}

interface Step1FormProps {
  /** Called after successful validation and answer persistence. */
  onNext: () => void;
}

/**
 * Step 1 — Who Are You?
 * Owns its own react-hook-form instance. Validates on Next click,
 * persists to Zustand, then calls onNext.
 */
export default function Step1Form({ onNext }: Step1FormProps) {
  const { answers, setAnswers } = useQuestionnaire()
  const [fieldOpen, setFieldOpen] = useState(false)
  const [countryOpen, setCountryOpen] = useState(false)
  const [discoveryOpen, setDiscoveryOpen] = useState(false)

  const graduationYears = getGraduationYears()

  const {
    control,
    setValue,
    watch,
    trigger,
    formState: { errors },
  } = useForm<Step1Answers>({
    resolver: zodResolver(step1Schema),
    defaultValues: {
      educationLevel: (answers.educationLevel as Step1Answers["educationLevel"]) ?? undefined,
      fieldOfStudy: answers.fieldOfStudy ?? "",
      currentCountry: answers.currentCountry ?? "",
      graduationYear: answers.graduationYear ?? undefined,
    },
  })

  const watched = watch()

  async function handleNext() {
    const valid = await trigger()
    if (!valid) return
    setAnswers({
      educationLevel: watched.educationLevel,
      fieldOfStudy: watched.fieldOfStudy,
      currentCountry: watched.currentCountry,
      graduationYear: watched.graduationYear,
    })
    onNext()
  }

  return (
    <div className="space-y-6">

      {/* Education Level */}
      <div>
        <label className="mb-2 block text-sm font-medium text-ink">
          Where are you in your studies? <span className="text-red-500">*</span>
        </label>
        <Controller
          name="educationLevel"
          control={control}
          render={({ field }) => (
            <PillSelector
              options={EDUCATION_OPTIONS}
              value={field.value ? [field.value] : []}
              onChange={(vals) =>
                field.onChange(
                  (vals[0] as Step1Answers["educationLevel"]) ?? undefined
                )
              }
            />
          )}
        />
        {errors.educationLevel && (
          <p className="mt-1 text-xs text-red-500">{errors.educationLevel.message}</p>
        )}
      </div>

      {/* Field of Study */}
      <div>
        <label className="mb-2 block text-sm font-medium text-ink">
          What would you like to study? <span className="text-red-500">*</span>
        </label>
        <Popover open={fieldOpen} onOpenChange={setFieldOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-expanded={fieldOpen}
              className={cn(
                "flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 hover:bg-accentLight focus-visible:ring-royal focus-visible:ring-offset-2",
                !watched.fieldOfStudy && "text-muted-foreground"
              )}
            >
              {watched.fieldOfStudy || "Select or type your field…"}
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
            <Command>
              <CommandInput
                placeholder="Search or type a field…"
                onValueChange={(val) => {
                  setValue("fieldOfStudy", val, { shouldValidate: true })
                }}
              />
              <CommandList>
                <CommandEmpty>
                  <span className="text-xs text-muted-foreground">
                    No match — your typed value will be used.
                  </span>
                </CommandEmpty>
                {FIELD_GROUPS.map(({ group, fields }) => (
                  <CommandGroup key={group} heading={group}>
                    {fields.map((f) => (
                      <CommandItem
                        key={f.name}
                        value={f.name}
                        keywords={f.aliases}
                        onSelect={(val) => {
                          setValue("fieldOfStudy", val, { shouldValidate: true })
                          setFieldOpen(false)
                        }}
                      >
                        <Check
                          className={cn(
                            "mr-2 h-4 w-4",
                            watched.fieldOfStudy === f.name ? "opacity-100 text-royal" : "opacity-0"
                          )}
                        />
                        {f.name}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                ))}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {errors.fieldOfStudy && (
          <p className="mt-1 text-xs text-red-500">{errors.fieldOfStudy.message}</p>
        )}
        {!discoveryOpen ? (
          <button
            type="button"
            onClick={() => setDiscoveryOpen(true)}
            className="mt-2 rounded-md px-1 py-1 text-sm font-medium text-royal underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal"
          >
            Not sure yet? Let&apos;s explore together
          </button>
        ) : (
          <DiscoveryHelper
            selected={watched.fieldOfStudy}
            onChoose={(field) => setValue("fieldOfStudy", field, { shouldValidate: true })}
            onClose={() => setDiscoveryOpen(false)}
          />
        )}
      </div>

      {/* Current Country */}
      <div>
        <label className="mb-2 block text-sm font-medium text-ink">
          Where are you living now? <span className="text-red-500">*</span>
        </label>
        <Popover open={countryOpen} onOpenChange={setCountryOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-expanded={countryOpen}
              className={cn(
                "flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 hover:bg-accentLight focus-visible:ring-royal focus-visible:ring-offset-2",
                !watched.currentCountry && "text-muted-foreground"
              )}
            >
              {watched.currentCountry || "Search countries…"}
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
            <Command>
              <CommandInput placeholder="Search countries…" />
              <CommandList>
                <CommandEmpty>No country found.</CommandEmpty>
                <CommandGroup>
                  {COUNTRIES.map((country) => (
                    <CommandItem
                      key={country}
                      value={country}
                      onSelect={(val) => {
                        setValue("currentCountry", val, { shouldValidate: true })
                        setCountryOpen(false)
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          watched.currentCountry === country
                            ? "opacity-100 text-royal"
                            : "opacity-0"
                        )}
                      />
                      {country}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {errors.currentCountry && (
          <p className="mt-1 text-xs text-red-500">{errors.currentCountry.message}</p>
        )}
      </div>

      {/* Graduation Year */}
      <div>
        <label className="mb-2 block text-sm font-medium text-ink">
          When do you expect to graduate? <span className="text-red-500">*</span>
        </label>
        <Controller
          name="graduationYear"
          control={control}
          render={({ field }) => (
            <PillSelector
              options={graduationYears.map((y) => ({
                label: String(y),
                value: String(y),
              }))}
              value={field.value ? [String(field.value)] : []}
              onChange={(vals) =>
                field.onChange(vals[0] ? Number(vals[0]) : undefined)
              }
            />
          )}
        />
        {errors.graduationYear && (
          <p className="mt-1 text-xs text-red-500">{errors.graduationYear.message}</p>
        )}
      </div>

      {/* Next button — owned by this form so it can trigger validation */}
      <div className="flex justify-end pt-2">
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
