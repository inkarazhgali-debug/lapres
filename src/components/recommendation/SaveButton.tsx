"use client";

import { useState, useTransition } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";

import {
  removeSavedOpportunity,
  removeSavedRecommendation,
  saveOpportunity,
  saveRecommendation,
} from "@/lib/saved-actions";
import { recommendationRef } from "@/lib/saved-items";
import { cn } from "@/lib/utils";

type Target = { sessionId: string; index: number; opportunitySlug?: never } | { opportunitySlug: string; sessionId?: never; index?: never };

type SaveButtonProps = Target & {
  initiallySaved: boolean;
  /** False when My List can't be reached (e.g. storage not set up yet). */
  available?: boolean;
  compact?: boolean;
};

/** Save to My List / Saved toggle. The server decides what is stored. */
export default function SaveButton(props: SaveButtonProps) {
  const { initiallySaved, available = true, compact = false } = props;
  const [saved, setSaved] = useState(initiallySaved);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!available) {
    return (
      <p className="text-sm text-ink/70" role="status">
        Saving isn&apos;t available just yet. Your recommendations are still kept in this session.
      </p>
    );
  }

  function toggle() {
    setError(null);
    startTransition(async () => {
      const result =
        props.opportunitySlug !== undefined
          ? saved
            ? await removeSavedOpportunity(props.opportunitySlug)
            : await saveOpportunity(props.opportunitySlug)
          : saved
            ? await removeSavedRecommendation(recommendationRef(props.sessionId!, props.index!))
            : await saveRecommendation(props.sessionId!, props.index!);
      setSaved(result.saved);
      if (result.error) setError(result.error);
    });
  }

  const Icon = saved ? BookmarkCheck : Bookmark;
  const label = saved ? (compact ? "Remove" : "Saved to My List") : "Save to My List";

  return (
    <div className="flex flex-col items-start gap-1.5">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={saved}
        className={cn(
          "inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-royal focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60",
          saved
            ? "border-royal bg-royal text-white hover:bg-royal/90"
            : "border-border bg-white text-ink hover:bg-accentLight"
        )}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
        {pending ? (saved ? "Removing…" : "Saving…") : label}
      </button>
      {error && (
        <p role="alert" className="text-xs text-ink/80">
          {error}
        </p>
      )}
    </div>
  );
}
