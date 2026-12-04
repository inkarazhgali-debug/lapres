import { z } from "zod";

import { recommendationResultSchema } from "@/lib/recommendation-stream";

/** Shared helpers for saved items (usable from server and client code). */

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const MAX_RECOMMENDATIONS = 20;

export function recommendationRef(sessionId: string, index: number): string {
  return `session:${sessionId.toLowerCase()}:${index}`;
}

/** Parses "session:<uuid>:<index>"; null for anything else. */
export function parseRecommendationRef(ref: string): { sessionId: string; index: number } | null {
  const m = /^session:([0-9a-f-]{36}):(\d{1,2})$/i.exec(ref);
  if (!m || !UUID_RE.test(m[1])) return null;
  const index = Number(m[2]);
  return index < MAX_RECOMMENDATIONS ? { sessionId: m[1].toLowerCase(), index } : null;
}

/** Parses a URL index segment ("0", "3") into a safe integer, or null. */
export function parseIndex(value: string): number | null {
  if (!/^\d{1,2}$/.test(value)) return null;
  const n = Number(value);
  return n < MAX_RECOMMENDATIONS ? n : null;
}

export function recommendationPath(sessionId: string, index: number): string {
  return `/sessions/${sessionId}/recommendations/${index}`;
}

const recommendationSchema = recommendationResultSchema.shape.recommendations.element;

/** What a saved recommendation stores, validated whenever it's read back. */
export const recommendationSnapshotSchema = z.object({
  sessionId: z.string().regex(UUID_RE),
  index: z.number().int().min(0).max(MAX_RECOMMENDATIONS - 1),
  recommendation: recommendationSchema,
});

export type RecommendationSnapshot = z.infer<typeof recommendationSnapshotSchema>;
