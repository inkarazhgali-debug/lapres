"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { logSupabaseError } from "@/lib/log-supabase-error";
import { recommendationResultSchema } from "@/lib/recommendation-stream";
import { getOpportunity } from "@/lib/data/opportunities";
import {
  MAX_RECOMMENDATIONS,
  UUID_RE,
  opportunityRef,
  parseRecommendationRef,
  recommendationPath,
  recommendationRef,
} from "@/lib/saved-items";

export type SaveResult = { saved: boolean; error: string | null };

const GENERIC = "We couldn't update My List just now. Please try again in a moment.";

/**
 * Saves one recommendation from the signed-in user's own session to My List.
 *
 * Only ids come from the browser. The snapshot is rebuilt from the session
 * row, which is read with the user's own credentials (RLS plus an explicit
 * user_id filter), so nobody can save content they don't own.
 */
export async function saveRecommendation(sessionId: string, index: number): Promise<SaveResult> {
  if (
    typeof sessionId !== "string" ||
    !UUID_RE.test(sessionId) ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= MAX_RECOMMENDATIONS
  ) {
    return { saved: false, error: GENERIC };
  }

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { saved: false, error: "Please sign in again to save this." };

  const { data: session, error: sessionError } = await supabase
    .from("sessions")
    .select("id, recommendations")
    .eq("id", sessionId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (sessionError) {
    logSupabaseError("myList.loadSession", sessionError);
    return { saved: false, error: GENERIC };
  }
  const parsed = recommendationResultSchema.shape.recommendations.safeParse(session?.recommendations);
  const recommendation = parsed.success ? parsed.data[index] : undefined;
  if (!session || !recommendation) return { saved: false, error: GENERIC };

  const id = sessionId.toLowerCase();
  const { error } = await supabase.from("saved_items").insert({
    user_id: user.id,
    kind: "recommendation",
    ref: recommendationRef(id, index),
    title: recommendation.institution.slice(0, 300),
    snapshot: { sessionId: id, index, recommendation },
  });

  // 23505 = already saved (unique user_id, kind, ref): that's the goal anyway.
  if (error && error.code !== "23505") {
    logSupabaseError("myList.save", error);
    return { saved: false, error: GENERIC };
  }

  revalidatePath("/dashboard");
  revalidatePath(recommendationPath(id, index));
  return { saved: true, error: null };
}

/**
 * Saves a catalogue opportunity to My List (kind 'opportunity', ref
 * "opportunity:<slug>"). Only the slug comes from the browser; the snapshot
 * is built from the curated catalogue.
 */
export async function saveOpportunity(slug: string): Promise<SaveResult> {
  const opportunity = typeof slug === "string" ? getOpportunity(slug) : undefined;
  if (!opportunity) return { saved: false, error: GENERIC };

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { saved: false, error: "Please sign in to save opportunities." };

  const { error } = await supabase.from("saved_items").insert({
    user_id: user.id,
    kind: "opportunity",
    ref: opportunityRef(opportunity.slug),
    title: opportunity.name.slice(0, 300),
    snapshot: { slug: opportunity.slug, name: opportunity.name, provider: opportunity.provider },
  });
  if (error && error.code !== "23505") {
    logSupabaseError("myList.saveOpportunity", error);
    return { saved: false, error: GENERIC };
  }
  revalidatePath("/dashboard");
  revalidatePath(`/opportunities/${opportunity.slug}`);
  return { saved: true, error: null };
}

/** Removes one saved opportunity belonging to the signed-in user. */
export async function removeSavedOpportunity(slug: string): Promise<SaveResult> {
  const opportunity = typeof slug === "string" ? getOpportunity(slug) : undefined;
  if (!opportunity) return { saved: true, error: GENERIC };

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { saved: true, error: "Please sign in again to change My List." };

  const { error } = await supabase
    .from("saved_items")
    .delete()
    .eq("user_id", user.id)
    .eq("kind", "opportunity")
    .eq("ref", opportunityRef(opportunity.slug));
  if (error) {
    logSupabaseError("myList.removeOpportunity", error);
    return { saved: true, error: GENERIC };
  }
  revalidatePath("/dashboard");
  revalidatePath(`/opportunities/${opportunity.slug}`);
  return { saved: false, error: null };
}

/** Removes one saved recommendation belonging to the signed-in user. */
export async function removeSavedRecommendation(ref: string): Promise<SaveResult> {
  const parsedRef = typeof ref === "string" ? parseRecommendationRef(ref) : null;
  if (!parsedRef) return { saved: true, error: GENERIC };

  const supabase = createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) return { saved: true, error: "Please sign in again to change My List." };

  const { error } = await supabase
    .from("saved_items")
    .delete()
    .eq("user_id", user.id)
    .eq("kind", "recommendation")
    .eq("ref", recommendationRef(parsedRef.sessionId, parsedRef.index));

  if (error) {
    logSupabaseError("myList.remove", error);
    return { saved: true, error: GENERIC };
  }

  revalidatePath("/dashboard");
  revalidatePath(recommendationPath(parsedRef.sessionId, parsedRef.index));
  return { saved: false, error: null };
}
