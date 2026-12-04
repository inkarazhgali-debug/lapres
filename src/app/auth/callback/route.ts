import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import { safeRedirectPath } from "@/lib/safe-redirect";

/**
 * GET /auth/callback
 *
 * Receives the authorization code from Supabase (Google OAuth or an email
 * confirmation link) and exchanges it for a session. On success redirects to
 * the validated `next` path (default /dashboard); on failure redirects to
 * /auth with a fixed error code, never raw provider text.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeRedirectPath(searchParams.get("next"));

  // The provider reports failures (e.g. the user cancelled) via ?error=.
  // Expired or already-used email links arrive as
  // ?error=access_denied&error_code=otp_expired.
  const providerError = searchParams.get("error");
  if (providerError) {
    const errorCode =
      searchParams.get("error_code") === "otp_expired"
        ? "link_expired"
        : providerError === "access_denied"
          ? "access_denied"
          : "oauth";
    return NextResponse.redirect(`${origin}/auth?error=${errorCode}`);
  }

  if (!code) {
    return NextResponse.redirect(`${origin}/auth?error=missing_code`);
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

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("exchangeCodeForSession failed:", error.code ?? error.name, error.message);
    // The PKCE verifier cookie only exists in the browser that called
    // signUp()/signInWithOAuth(). Opening the link anywhere else fails here.
    const errorCode = error.code === "pkce_code_verifier_not_found" ? "verifier_missing" : "oauth";
    return NextResponse.redirect(`${origin}/auth?error=${errorCode}`);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
