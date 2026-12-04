# L'Après

L'Après helps graduating students decide where to study abroad. A short
four-step self-assessment (background, interests, budget and languages,
preferred regions) is sent to Groq (`openai/gpt-oss-120b`, an open-weight
model hosted by Groq), which streams back a short personalised
narrative and three to five university and programme recommendations. Every
run is saved privately to the student's account, so they can revisit past
sessions, refine their answers, and export any session as JSON.

**Stack:** Next.js 14 (App Router, TypeScript), Tailwind CSS 3, Supabase
(Auth + Postgres with Row Level Security), Vercel AI SDK with Groq,
Zustand, React Hook Form + Zod, Vitest + fast-check.

## How it works

1. **Sign in** at `/auth` with Google or email and password.
2. **Questionnaire** at `/questionnaire`: four steps, validated per step. Answers
   are saved to the user's profile when submitted.
3. **Results** at `/results`: recommendations stream in, then the session is saved
   and can be exported as JSON.
4. **Dashboard** at `/dashboard`: current answers, Start Fresh, and past sessions.
5. **Session detail** at `/sessions/[id]`: a read-only snapshot with JSON export.

All pages except `/auth` require a signed-in user (enforced in
`src/middleware.ts`), and `POST /api/recommend` returns `401` without a
session. Each user can only read and write their own rows (Postgres RLS).
The Groq key is only read on the server.

## Local development

### 1. Prerequisites

- Node.js 18.17 or newer and npm
- A Supabase project (free tier is fine): https://supabase.com
- A Groq API key (https://console.groq.com/keys). The free plan works within
  its rate limits (for `openai/gpt-oss-120b`: 30 requests/min, 1K/day,
  8K tokens/min, 200K tokens/day at the time of writing; check your
  organisation's Limits page, as Groq may change them). Groq is the only
  recommendation provider; no OpenAI key is used.

### 2. Install

```bash
npm install
```

### 3. Create the database schema

Apply the files in `supabase/migrations/` in order:

- `001_initial.sql` creates the `profiles` and `sessions` tables, their RLS
  policies, and the trigger that creates a profile for every new user.
- `002_grant_api_privileges.sql` grants signed-in users access to those tables.
  Newer Supabase projects don't grant this automatically; without it every
  query fails with `permission denied for table profiles`.

Either:

- paste each file's contents into **Supabase Dashboard → SQL Editor** and run
  them once, in order (simplest; no CLI needed), or
- with the Supabase CLI (this repo has no `supabase/config.toml`, so run
  `supabase init` first and keep the existing `migrations` folder):
  ```bash
  supabase init
  supabase link --project-ref <your-project-ref>
  supabase db push
  ```

To check it worked: **Table Editor** should list `profiles` and `sessions`
with RLS enabled, and signing up a new user should create a `profiles` row.

### 4. Configure Supabase Auth

In **Authentication → URL Configuration**:

- **Site URL:** `http://localhost:3000` (your production URL once deployed)
- **Redirect URLs:** add `http://localhost:3000/auth/callback` (and
  `https://<your-domain>/auth/callback` for production)

In **Authentication → Providers**:

- **Email:** enabled. With "Confirm email" on, new users get a confirmation
  link. In **Authentication → Emails → Confirm signup**, change the link to:
  ```html
  <a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard">Confirm your email</a>
  ```
  This route verifies the link on the server, so it works in any browser or
  device. The default `{{ .ConfirmationURL }}` link goes through
  `/auth/callback` and only signs the user in when opened in the same
  browser they signed up in.
- **Google (optional):** enable it and paste a Google OAuth client ID and secret.
  In Google Cloud Console, add `https://<your-project-ref>.supabase.co/auth/v1/callback`
  as an authorised redirect URI.

### 5. Environment variables

Copy the example file and fill it in:

```bash
cp .env.local.example .env.local
```

| Variable | Where it's used | Exposed to browser |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase client (browser and server) | yes (public) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase client; access is limited by RLS | yes (public) |
| `GROQ_API_KEY` | `src/lib/ai-provider.ts` (server only); required for recommendations | **no** |
| `SUPABASE_SERVICE_ROLE_KEY` | Not used. Leave unset: it bypasses RLS and the app doesn't need it | **no** |
| `NEXT_PUBLIC_SITE_URL` (optional) | Absolute Open Graph image URL | yes |

The app does not run without the two Supabase variables: every page except
static files returns an error until they are set.

### 6. Run

```bash
npm run dev
```

Open http://localhost:3000. You'll be sent to `/auth` to create an account.

## Tests and checks

```bash
npx vitest --run     # unit and property-based tests
npx tsc --noEmit     # type check
npm run lint         # ESLint
npm run build        # production build (downloads Google Fonts; needs network)
```

The test suite covers the recommendation route handler, prompt construction
(Property 10), JSON export (Property 12), and redirect/error-message safety.
It does not connect to Supabase or Groq.

## Deployment (Vercel)

1. **Put the code on GitHub.** `.gitignore` already excludes `node_modules`,
   `.next` and every `.env*` file except `.env.local.example`, so secrets stay
   out of the repository. Check `git status` before committing.
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/<you>/lapres.git
   git push -u origin main
   ```
2. **Import the repository in Vercel** (https://vercel.com/new). The Next.js
   preset needs no changes.
3. **Set environment variables** in **Project → Settings → Environment Variables**:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and
   `GROQ_API_KEY`. Do not add `SUPABASE_SERVICE_ROLE_KEY`; the app doesn't
   use it. Redeploy after adding variables, because `NEXT_PUBLIC_` values are
   baked in at build time.
4. **Update redirect URLs** for the production domain:
   - Supabase → Authentication → URL Configuration: set the **Site URL** to
     `https://<your-domain>` and add `https://<your-domain>/auth/callback`.
     To sign in on preview deployments too, also add
     `https://*-<your-vercel-team>.vercel.app/**`.
   - Google Cloud Console (if Google sign-in is enabled): keep
     `https://<your-project-ref>.supabase.co/auth/v1/callback` as an
     authorised redirect URI (see "Configure Supabase Auth" above). It does
     not change per domain.
5. Open the deployment, create an account, and run through the questionnaire
   to confirm sign-in, recommendations, and session history work end to end.

## Troubleshooting

- **Every page shows an error:** the Supabase environment variables are
  missing or wrong.
- **"The recommendation service is unavailable (Error code: …)":** search the
  Vercel logs for `[recommend]`. `not_configured`: no `GROQ_API_KEY` in this
  environment (redeploy after adding it). `upstream_auth`: the key is invalid.
  `upstream_rate_limit`: Groq's per-minute limit; wait a minute.
  `upstream_quota`: Groq's daily free-tier limit is used up.
- **Sign-up says "check your email" but no email arrives:** check the Supabase
  Auth logs and email rate limits, or disable "Confirm email" for testing.
- **Google sign-in returns to `/auth` with an error:** the redirect URLs in
  Supabase and Google Cloud don't match your domain.
- **Saving answers or sessions fails:** the migration hasn't been applied, so
  the tables or RLS policies are missing.

## Project structure

```
src/
  app/            routes: auth, questionnaire, results, dashboard, sessions, api/recommend
  components/     brand, auth, questionnaire, results, dashboard, ui (shadcn-style)
  lib/            Supabase clients, Server Actions, schemas, prompt, export, streaming
  stores/         Zustand questionnaire store
  middleware.ts   session refresh and route protection
supabase/migrations/001_initial.sql
```
