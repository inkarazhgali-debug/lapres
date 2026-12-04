import { NextResponse } from "next/server";

import { getDisciplineGroupPhotos } from "@/lib/media/images";

// Resolved per request (and cached by the CDN header below), so a slow
// Wikimedia response during a build can't freeze an empty result.
export const dynamic = "force-dynamic";

/**
 * GET /api/media/disciplines: one illustrative, attributed Wikimedia Commons
 * photo per discipline group. Public metadata only; cached for a week.
 */
export async function GET() {
  const groups = await getDisciplineGroupPhotos().catch(() => ({}));
  return NextResponse.json(
    { groups },
    { headers: { "Cache-Control": "public, s-maxage=604800, stale-while-revalidate=86400" } }
  );
}
