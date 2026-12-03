import Link from "next/link";

import type { AllAnswers } from "@/lib/schemas";
import StartFreshButton from "@/components/dashboard/StartFreshButton";

interface ProfileSummaryProps {
  answers: AllAnswers;
}

/**
 * Brief, human-readable summary of the user's current answers, with
 * "Update Answers" and "Start Fresh" actions (Requirements 10.3, 10.9).
 */
export default function ProfileSummary({ answers }: ProfileSummaryProps) {
  const rows: [string, string][] = [
    ["Studies", `${answers.educationLevel} in ${answers.fieldOfStudy}`],
    ["Based in", answers.currentCountry],
    ["Graduating", String(answers.graduationYear)],
    ["Interests", answers.spheresOfInterest.join(", ")],
    ["Annual budget", answers.budgetTier],
    ["Preferred regions", answers.preferredRegions.join(", ")],
  ];
  if (answers.languageSkills.length > 0) {
    rows.push([
      "Languages",
      answers.languageSkills
        .map((l) => `${l.language} (${l.proficiency})`)
        .join(", "),
    ]);
  }

  return (
    <div className="min-w-0 break-words rounded-2xl border border-border bg-white/80 p-6 shadow-sm backdrop-blur-sm">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-ink/70">{label}</dt>
            <dd className="mb-1 min-w-0 text-ink sm:mb-0">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 flex flex-wrap items-start gap-3">
        <Link
          href="/questionnaire"
          className="rounded-md bg-royal px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-royal/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2"
        >
          Update Answers
        </Link>
        <StartFreshButton />
      </div>
    </div>
  );
}
