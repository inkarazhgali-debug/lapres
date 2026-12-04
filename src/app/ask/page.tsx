import { redirect } from "next/navigation";
import type { Metadata } from "next";

import AskChat from "@/components/ask/AskChat";
import { ASK_DAILY_LIMIT, utcDay } from "@/lib/ask";
import { getOpportunity } from "@/lib/data/opportunities";
import { parseExploreQuery } from "@/lib/explore";
import { logSupabaseError } from "@/lib/log-supabase-error";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Ask — L'Après",
};

const GENERAL_STARTERS = [
  "I'm not sure what to study yet. Where could I start?",
  "Can you explain my recommendations in simple terms?",
  "What's the difference between Bioinformatics and Computational Biology?",
  "How can I compare universities in different countries?",
];

const OPPORTUNITY_STARTERS = [
  "Could I be eligible for this, and how can I check?",
  "What should I prepare before applying?",
  "Does this support international students?",
  "What should I look for on the official application page?",
];

function universityStarters(name: string) {
  return [
    `What is it usually like to study at ${name}?`,
    `What should I look for on ${name}'s website before applying?`,
    `How could I tell whether ${name} suits me?`,
    "What questions could I ask current students?",
  ];
}

/**
 * /ask: the study guidance assistant (signed-in students only; the
 * middleware also protects this route). Reads today's usage to show the
 * remaining allowance; the limit itself is enforced in /api/ask.
 */
export default async function AskPage({
  searchParams,
}: {
  searchParams: { university?: string | string[]; country?: string | string[]; opportunity?: string | string[] };
}) {
  const supabase = createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) redirect("/auth?redirectedFrom=%2Fask");

  const { data: usage, error: usageError } = await supabase
    .from("assistant_usage")
    .select("messages")
    .eq("user_id", user.id)
    .eq("day", utcDay())
    .maybeSingle();
  if (usageError) logSupabaseError("ask.readUsage", usageError);
  const remaining = usageError ? null : Math.max(0, ASK_DAILY_LIMIT - (usage?.messages ?? 0));

  const query = parseExploreQuery({ name: searchParams.university, country: searchParams.country });
  const opportunity = typeof searchParams.opportunity === "string" ? getOpportunity(searchParams.opportunity) : undefined;

  return (
    <main className="relative z-10 mx-auto w-full max-w-3xl px-4 py-8">
      <header className="mb-6 text-center">
        <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-royal">Ask</p>
        <h1 className="font-serif text-3xl font-semibold text-ink">Think it through, together</h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-ink/80">
          A patient guide for questions about what to study, where, and what comes next.
          {opportunity
            ? ` We'll keep ${opportunity.name} in mind.`
            : query
              ? ` We'll keep ${query.name} in mind.`
              : " It knows your answers and saved options, so you don't have to repeat yourself."}
        </p>
      </header>
      <AskChat
        initialRemaining={remaining}
        university={!opportunity && query ? { name: query.name, country: query.country } : null}
        opportunity={opportunity ? { slug: opportunity.slug, name: opportunity.name } : null}
        starters={opportunity ? OPPORTUNITY_STARTERS : query ? universityStarters(query.name) : GENERAL_STARTERS}
      />
    </main>
  );
}
