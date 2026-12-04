import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Protected page prefixes.
 * Any request whose pathname starts with one of these strings requires
 * an authenticated Supabase session. Unauthenticated requests are redirected
 * to /auth.
 */
const PROTECTED_PAGE_PREFIXES = [
  "/dashboard",
  "/questionnaire",
  "/results",
  "/sessions",
  "/ask",
];

/**
 * Protected API prefixes.
 * Unauthenticated requests get a 401 JSON response (never an HTML redirect),
 * so fetch() callers can handle it programmatically.
 */
const PROTECTED_API_PREFIXES = ["/api/recommend", "/api/ask"];

function matchesAny(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((prefix) => pathname.startsWith(prefix));
}

export async function middleware(request: NextRequest) {
  // Auth state produced by the Supabase client while it validates or refreshes
  // the session. It is collected here instead of being written to a single
  // response, so it can be applied to whichever response is finally returned:
  // pass-through, page redirect, or API 401.
  const authCookies = new Map<
    string,
    { value: string; options: CookieOptions }
  >();
  let authHeaders: Record<string, string> = {};

  // A new client is created for every request. @supabase/ssr delivers the
  // required cache headers only with the first cookie write of a client.
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value, options }) => {
            // Make the refreshed value visible to server code handling this
            // same request, and remember it for the outgoing response.
            request.cookies.set(name, value);
            authCookies.set(name, { value, options });
          });
          // Headers such as Cache-Control: private, no-store must accompany
          // any response that sets auth cookies, otherwise a CDN could serve
          // one user's session cookie to another.
          authHeaders = { ...authHeaders, ...headers };
        },
      },
    }
  );

  // IMPORTANT: always call getUser(), never getSession(), in middleware.
  // getUser() re-validates the JWT with the Supabase Auth server on every
  // request, preventing session-forgery attacks.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  /**
   * Applies refreshed or cleared auth cookies and the required cache headers
   * to an outgoing response. Used for every response this middleware returns,
   * including redirects and 401s, so a session refresh or cookie clear is
   * never lost.
   */
  function withAuthState<T extends NextResponse>(response: T): T {
    authCookies.forEach(({ value, options }, name) => {
      response.cookies.set(name, value, options);
    });
    Object.entries(authHeaders).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
    return response;
  }

  const { pathname } = request.nextUrl;

  if (!user && matchesAny(pathname, PROTECTED_API_PREFIXES)) {
    return withAuthState(
      NextResponse.json(
        { error: "unauthorized" },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      )
    );
  }

  // Signed-in users have no reason to see the sign-in page. /auth/callback is
  // not affected, so OAuth and email-confirmation links still complete.
  if (user && pathname === "/auth") {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = "/dashboard";
    dashboardUrl.search = "";
    return withAuthState(NextResponse.redirect(dashboardUrl));
  }

  if (!user && matchesAny(pathname, PROTECTED_PAGE_PREFIXES)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/auth";
    redirectUrl.searchParams.set("redirectedFrom", pathname);
    return withAuthState(NextResponse.redirect(redirectUrl));
  }

  // Created after getUser() so the forwarded request carries any refreshed
  // cookies set above.
  return withAuthState(NextResponse.next({ request }));
}

export const config = {
  matcher: [
    /*
     * Match all paths except:
     * - _next/static  (static files)
     * - _next/image   (image optimisation)
     * - favicon.ico   (browser icon)
     * - public assets (top-level files with an extension)
     *
     * This ensures the middleware runs on every page and API route so the
     * session cookie is always refreshed, while skipping files that never
     * need auth.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
  ],
};
