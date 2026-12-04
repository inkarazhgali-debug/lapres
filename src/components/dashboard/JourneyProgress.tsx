import Link from "next/link";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

export interface JourneyState {
  hasAnswers: boolean;
  sessionCount: number;
  savedCount: number;
  hasAsked: boolean;
}

/** The steps, in a gentle order that students are free to skip around. */
export function journeySteps(s: JourneyState) {
  return [
    { label: "Tell us about yourself", done: s.hasAnswers, href: "/questionnaire" },
    { label: "Explore possibilities", done: s.sessionCount > 0, href: "/questionnaire" },
    { label: "Save options you like", done: s.savedCount > 0, href: "/explore" },
    { label: "Ask your questions", done: s.hasAsked, href: "/ask" },
  ];
}

/** A calm "so far" indicator: no percentages, no deadlines, no pressure. */
export default function JourneyProgress(state: JourneyState) {
  const steps = journeySteps(state);
  const done = steps.filter((s) => s.done).length;
  return (
    <section aria-labelledby="journey-progress-heading" className="mb-10 rounded-2xl border border-gold/40 bg-white/80 px-6 py-5 shadow-sm backdrop-blur-sm">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="journey-progress-heading" className="font-serif text-lg font-semibold text-ink">Your journey so far</h2>
        <p className="text-xs text-ink/70">
          {done === 0 ? "Start wherever feels comfortable." : "Go at your own pace. There's no order or deadline."}
        </p>
      </div>
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-accentLight" aria-hidden="true">
        <div className="h-full rounded-full bg-gradient-to-r from-gold to-royal transition-all" style={{ width: `${(done / steps.length) * 100}%` }} />
      </div>
      <ol className="grid gap-2 sm:grid-cols-4">
        {steps.map((step) => (
          <li key={step.label}>
            <Link
              href={step.href}
              className={cn(
                "flex h-full items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal",
                step.done ? "border-gold/50 bg-accentLight text-ink" : "border-border bg-white text-ink/75 hover:bg-accentLight"
              )}
            >
              <span
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                  step.done ? "border-gold bg-gold text-white" : "border-border bg-white"
                )}
              >
                {step.done && <Check className="h-3 w-3" aria-hidden="true" />}
              </span>
              <span>
                {step.label}
                <span className="sr-only">{step.done ? " (done)" : " (not yet)"}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
