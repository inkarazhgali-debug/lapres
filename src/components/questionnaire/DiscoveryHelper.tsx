"use client"

import { useEffect, useState } from "react"

import PillSelector from "@/components/questionnaire/PillSelector"
import CardImage from "@/components/media/CardImage"
import type { DisciplineGroup } from "@/lib/data/disciplines"
import type { Photo } from "@/lib/institutions/resolve"
import {
  DISCOVERY_QUESTIONS,
  NOT_SURE,
  suggestDisciplines,
  toggleDiscoveryAnswer,
  type DiscoveryAnswers,
} from "@/lib/discovery"
import { cn } from "@/lib/utils"

interface DiscoveryHelperProps {
  /** Currently chosen field, so the matching card shows as chosen. */
  selected: string
  onChoose: (field: string) => void
  onClose: () => void
}

/**
 * "I'm not sure yet" path for Step 1: a few gentle questions that point to
 * fields worth exploring. Everything is optional, and the student can pick,
 * compare and change their mind at any time.
 */
export default function DiscoveryHelper({ selected, onChoose, onClose }: DiscoveryHelperProps) {
  const [answers, setAnswers] = useState<DiscoveryAnswers>({})
  const [showResults, setShowResults] = useState(false)
  const [groupPhotos, setGroupPhotos] = useState<Partial<Record<DisciplineGroup, Photo>>>({})

  // Illustrative field photos; the cards work fine without them.
  useEffect(() => {
    let active = true
    fetch("/api/media/disciplines")
      .then((r) => (r.ok ? r.json() : { groups: {} }))
      .then((d: { groups?: Partial<Record<DisciplineGroup, Photo>> }) => active && setGroupPhotos(d.groups ?? {}))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const suggestions = suggestDisciplines(answers)
  const answeredAnything = DISCOVERY_QUESTIONS.some((q) =>
    (answers[q.id] ?? []).some((id) => id !== NOT_SURE)
  )

  return (
    <section
      aria-labelledby="discovery-heading"
      className="mt-3 space-y-6 rounded-xl border border-gold/40 bg-accentLight/60 p-5"
    >
      <div>
        <h3 id="discovery-heading" className="font-serif text-lg font-semibold text-ink">
          Let&apos;s explore together
        </h3>
        <p className="mt-1 text-sm text-ink/80">
          You don&apos;t need to know what you want to study yet. Answer whatever feels easy, skip the rest, and we&apos;ll suggest a few fields worth a look.
        </p>
      </div>

      {DISCOVERY_QUESTIONS.map((question) => (
        <fieldset key={question.id}>
          <legend className="text-sm font-medium text-ink">{question.prompt}</legend>
          <p className="mb-2 mt-0.5 text-xs text-muted-foreground">{question.hint}</p>
          <PillSelector
            multi
            options={[
              ...question.options.map((o) => ({ label: o.label, value: o.id })),
              { label: "I'm not sure", value: NOT_SURE },
            ]}
            value={answers[question.id] ?? []}
            onChange={(next) => {
              // PillSelector adds/removes one value per click; find which one.
              const current = answers[question.id] ?? []
              const changed =
                next.find((v) => !current.includes(v)) ?? current.find((v) => !next.includes(v))
              if (!changed) return
              setAnswers({ ...answers, [question.id]: toggleDiscoveryAnswer(current, changed) })
              setShowResults(false)
            }}
          />
        </fieldset>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => setShowResults(true)}
          className="rounded-md bg-royal px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
        >
          Show fields worth exploring
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md px-3 py-2 text-sm font-medium text-ink/80 hover:bg-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal"
        >
          I&apos;d rather pick from the list
        </button>
      </div>

      {showResults && (
        <div aria-live="polite" className="space-y-3">
          {!answeredAnything || suggestions.length === 0 ? (
            <p className="rounded-md bg-white/80 px-4 py-3 text-sm text-ink/80">
              We haven&apos;t found the right matches yet. That&apos;s okay. Try choosing one or two things you&apos;ve enjoyed, or browse the full list of fields above.
            </p>
          ) : (
            <>
              <p className="text-sm text-ink/80">
                Here are a few possibilities worth exploring. These are suggestions from your answers, not a test or a verdict. Choose one to continue, and you can change it any time.
              </p>
              <ul className="grid gap-3 sm:grid-cols-2">
                {suggestions.map(({ discipline, reason }) => {
                  const chosen = selected === discipline.name
                  return (
                    <li
                      key={discipline.name}
                      className={cn(
                        "flex flex-col overflow-hidden rounded-lg border bg-white shadow-sm",
                        chosen ? "border-royal ring-1 ring-royal" : "border-border"
                      )}
                    >
                      <CardImage
                        photo={groupPhotos[discipline.group]}
                        alt={groupPhotos[discipline.group]?.caption ?? discipline.group}
                        label={groupPhotos[discipline.group] ? "Illustration" : undefined}
                        className="[&_img]:h-24 [&>div]:h-16"
                      />
                      <div className="flex flex-1 flex-col p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-royal">{discipline.group}</p>
                      <p className="mt-0.5 font-serif text-base font-semibold text-ink">{discipline.name}</p>
                      <p className="mt-1.5 flex-1 text-sm text-ink/85">{reason}</p>
                      {discipline.programmeTitles.length > 0 && (
                        <p className="mt-2 text-xs text-ink/70">
                          Often studied as: {discipline.programmeTitles.slice(0, 3).join(", ")}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => onChoose(discipline.name)}
                        aria-pressed={chosen}
                        className={cn(
                          "mt-3 self-start rounded-md border px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2",
                          chosen ? "border-royal bg-royal text-white" : "border-border bg-white text-ink hover:bg-accentLight"
                        )}
                      >
                        {chosen ? "Chosen" : `Explore ${discipline.name}`}
                      </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  )
}
