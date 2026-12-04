import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { safeRedirectPath } from "@/lib/safe-redirect";

/** Only sign-up confirmation links are accepted here. */
const ALLOWED_TYPES: ReadonlySet<string> = new Set<EmailOtpType>(["email", "signup"]);

/**
 * GET /auth/confirm?token_hash=…&type=email&next=/dashboard
 *
 * Verifies an email-confirmation link on the server with verifyOtp(). Unlike
 * the PKCE code exchange in /auth/callback, this needs nothing stored in the
 * browser, so the link works in any browser or device (e.g. an email app's
 * built-in browser). The Supabase "Confirm signup" email template must link
 * here; see README.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = safeRedirectPath(searchParams.get("next"));

  if (!tokenHash || !type || !ALLOWED_TYPES.has(type)) {
    return NextResponse.redirect(`${origin}/auth?error=confirm_failed`);
  }

  const cookieStore = cookies();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        },
      },
    }
  );

  const { error } = await supabase.auth.verifyOtp({
    type: type as EmailOtpType,
    token_hash: tokenHash,
  });

  if (error) {
    console.error("verifyOtp failed:", error.code ?? error.name, error.message);
    return NextResponse.redirect(`${origin}/auth?error=confirm_failed`);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
