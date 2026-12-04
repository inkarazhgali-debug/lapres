# Implementation Plan: L'Après

## Overview

The implementation follows the 12 tasks defined in the spec, building the application incrementally: scaffold and design system → auth and database → questionnaire → AI → results and history → polish and deployment. Each task builds on the last, with no orphaned code. Property-based tests (using fast-check) are sub-tasks placed close to the code they validate.

## Tasks

- [x] 1. Scaffold project and configure design system
  - Run `npx create-next-app@14 lapres --typescript --tailwind --eslint --app --src-dir=no` inside `c:\Users\berik\OneDrive\Рабочий стол\Kiroween 2026\`.
  - Install shadcn/ui (`npx shadcn-ui@latest init`) and accept defaults for the custom theme.
  - Install Vitest, fast-check, and Testing Library: `npm install -D vitest @vitejs/plugin-react fast-check @testing-library/react @testing-library/user-event jsdom`.
  - Configure `vitest.config.ts` with jsdom environment and a minimum 100 iterations default for fast-check.
  - Add Tailwind custom design tokens to `tailwind.config.ts`: colors (`cream: '#FAF6EE'`, `ink: '#1A1A2E'`, `royal: '#1C3F7C'`, `accentLight: '#EEF2FB'`, `gold: '#C9A84C'`, `mist: '#9BAEC8'`), custom font families `serif: ['Fraunces', 'serif']` and `sans: ['DM Sans', 'sans-serif']`.
  - Load Fraunces (variable, axes `wght`) and DM Sans via `next/font/google` in `app/layout.tsx`; apply CSS variables consumed by Tailwind.
  - Create `public/fleur-tile.svg` — a simple placeholder 100×100 SVG with a single fleur-de-lis path in `#1C3F7C`.
  - Create `components/brand/FleurMark.tsx` — renders the gold (`#C9A84C`) fleur-de-lis SVG as a reusable React component with a `size` prop.
  - Create `components/brand/FleurBackground.tsx` — a fixed full-screen `<div>` with `background-image: url(/fleur-tile.svg)`, opacity 8%, `pointer-events: none`, `z-index: 0`.
  - Apply `FleurBackground` in `app/layout.tsx`; set body `background-color` to `#FAF6EE`.
  - _Requirements: 12.1, 12.2, 12.3, 12.4_

- [x] 2. Set up Supabase and database schema
  - [x] 2.1 Install Supabase packages and create client helpers
    - Install `@supabase/ssr @supabase/supabase-js`.
    - Create `lib/supabase/client.ts` exporting `createBrowserClient` from `@supabase/ssr`.
    - Create `lib/supabase/server.ts` exporting `createServerClient` using `next/headers` cookies; mark as server-only.
    - Document required environment variables in `.env.local.example`: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`.
    - _Requirements: 13.3, 13.4, 13.5_
  - [x] 2.2 Write SQL migration
    - Create `supabase/migrations/001_initial.sql` with:
      - `profiles` table (columns: `user_id uuid PK FK → auth.users`, `answers jsonb`, `updated_at timestamptz default now()`).
      - `sessions` table (columns: `id uuid PK default gen_random_uuid()`, `user_id uuid FK → auth.users`, `answers jsonb not null`, `narrative text not null`, `recommendations jsonb not null`, `created_at timestamptz default now()`).
      - RLS: enable RLS on both tables; add SELECT/INSERT/UPDATE policies for `profiles` and SELECT/INSERT policies for `sessions`, each gated on `auth.uid() = user_id`.
      - Database trigger `on_auth_user_created` calling `create_profile_for_new_user()` to auto-insert a `profiles` row on `auth.users` insert.
    - _Requirements: 2.1, 2.4, 10.8, 13.1, 13.2_
  - [x] 2.3 Create middleware for session refresh and route protection
    - Create `middleware.ts` at project root; use `@supabase/ssr` `updateSession` utility to refresh the session cookie on every request.
    - Add a route guard: for paths starting with `/dashboard`, `/questionnaire`, `/results`, `/sessions`, check `supabase.auth.getUser()`; if no user, return `NextResponse.redirect` to `/auth`.
    - Export a `config` with `matcher` covering all protected routes.
    - _Requirements: 1.6_
  - [ ]* 2.4 Write property test for middleware route guard
    - **Property 2: Middleware redirects all protected routes**
    - **Validates: Requirements 1.6**
    - Use `fc.oneof` to generate paths from `/dashboard`, `/questionnaire`, `/results`, and `/sessions/<segment>`; assert that the middleware handler returns a redirect to `/auth` when invoked with no session cookie.

- [x] 3. Build auth page and OAuth callback
  - [x] 3.1 Create OAuth callback route
    - Create `app/auth/callback/route.ts`; extract `code` from the request URL; call `supabase.auth.exchangeCodeForSession(code)`; redirect to `/dashboard`.
    - _Requirements: 1.7_
  - [x] 3.2 Build auth UI components
    - Create `components/auth/GoogleOAuthButton.tsx` — a styled button that calls `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: '/auth/callback' } })`.
    - Create `components/auth/EmailPasswordForm.tsx` — shadcn `Tabs` with "Sign In" and "Sign Up" tabs; each tab contains email and password inputs plus a submit button; on submit call the appropriate Supabase auth method.
    - Create `components/auth/AuthCard.tsx` — centered card wrapping `FleurMark` (gold, size 48), a title, `GoogleOAuthButton`, a divider, and `EmailPasswordForm`.
    - Render an inline error `<p>` when auth returns an error; store error string in component state.
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_
  - [x] 3.3 Compose the `/auth` page
    - Create `app/auth/page.tsx` as a client component rendering `FleurBackground` and `AuthCard` centered on the page.
    - _Requirements: 1.1_
  - [ ]* 3.4 Write property test for invalid credential handling
    - **Property 1: Invalid credential error display**
    - **Validates: Requirements 1.5**
    - Generate arbitrary email/password pairs that do not match a valid account; mock Supabase auth to return an error; assert that the rendered `AuthCard` contains a non-empty error message string.

- [x] 4. Build Zustand store, Zod schemas, and questionnaire state
  - [x] 4.1 Define TypeScript types and Zod schemas
    - Create `lib/schemas.ts` with types: `Sphere`, `BudgetTier`, `Region`, `Proficiency`, `LanguageSkill`, `Step1Answers`, `Step2Answers`, `Step3Answers`, `Step4Answers`, `AllAnswers`, `Recommendation`, `SessionRecord`.
    - Write `step1Schema`, `step2Schema`, `step3Schema`, `step4Schema` as Zod objects enforcing the validation rules from Requirements 3.5, 4.4, 5.3, 6.4.
    - _Requirements: 3.5, 4.4, 5.3, 6.4_
  - [ ]* 4.2 Write property tests for all four Zod schemas
    - **Property 5: Step 1 Zod schema rejects missing required fields** — **Validates: Requirements 3.5**
    - **Property 6: Step 2 Zod schema rejects empty sphere selection** — **Validates: Requirements 4.4**
    - **Property 7: Step 3 Zod schema rejects missing budget** — **Validates: Requirements 5.3**
    - **Property 8: Step 4 Zod schema rejects empty region selection** — **Validates: Requirements 6.4**
    - Use fast-check arbitraries to generate incomplete form states; assert `safeParse(...).success === false` for each schema.
  - [x] 4.3 Create the Zustand questionnaire store
    - Create `stores/questionnaire.ts` with `QuestionnaireState` interface and `useQuestionnaire` store: `currentStep`, `answers`, `setStep`, `setAnswers`, `reset`, `hydrateFromProfile`.
    - Create `lib/steps.ts` listing all four step definitions (title, subtitle, schema reference).
    - _Requirements: 7.2, 2.3_
  - [ ]* 4.4 Write property test for store hydration and back-navigation
    - **Property 4: Zustand store hydration preserves answers** — **Validates: Requirements 2.3**
    - **Property 9: Back navigation preserves all prior answers** — **Validates: Requirements 7.2**
    - Generate valid `AllAnswers` objects; call `hydrateFromProfile`; assert store answers equal input. Also simulate step back/forward and assert answers unchanged.

- [x] 5. Build questionnaire steps 1 and 2
  - [x] 5.1 Create shared questionnaire UI primitives
    - Create `components/questionnaire/PillSelector.tsx` — renders a grid of toggleable pill/card buttons; accepts `options`, `value[]` (selected values), `onChange`, and optional `multi` boolean.
    - Create `components/questionnaire/ProgressBar.tsx` — renders four step indicators with the active step highlighted in royal blue.
    - Create `components/questionnaire/StepCard.tsx` — full-width centered card with Fraunces heading; wraps a child form; accepts `onBack` and `onNext` buttons; applies `framer-motion` fade+slide transition between renders.
    - _Requirements: 7.1, 7.4, 12.5_
  - [x] 5.2 Build Step 1 form
    - Create `components/questionnaire/Step1Form.tsx` using `react-hook-form` with `zodResolver(step1Schema)`.
    - Education Level: `PillSelector` with single-select, three pills.
    - Field of Study: shadcn `Combobox` with predefined list plus free-text fallback.
    - Current Country: shadcn `Combobox` with searchable country list (import from a static JSON).
    - Graduation Year: `PillSelector` with single-select, four year values computed at render time.
    - On "Next", call `trigger()` for all fields; if valid, call `setAnswers` and `setStep(2)`.
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_
  - [x] 5.3 Build Step 2 form
    - Create `components/questionnaire/Step2Form.tsx` using `react-hook-form` with `zodResolver(step2Schema)`.
    - Spheres of Interest: `PillSelector` in multi-select grid of 9 cards.
    - Dream Job: shadcn `Textarea`.
    - On "Next", validate and advance to step 3.
    - _Requirements: 4.1, 4.2, 4.3, 4.4_
  - [x] 5.4 Checkpoint — steps 1 and 2
    - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Build questionnaire steps 3 and 4, and wire all steps
  - [x] 6.1 Create Step 3 UI components and form
    - Create `components/questionnaire/BudgetSlider.tsx` — a styled HTML range input with five labelled tick marks; snaps to the five `BudgetTier` values.
    - Create `components/questionnaire/LanguageSkillRow.tsx` — renders a language search `Combobox` and a `PillSelector` for proficiency; supports add/remove rows.
    - Create `components/questionnaire/Step3Form.tsx` using `zodResolver(step3Schema)`; wire `BudgetSlider` and a list of `LanguageSkillRow` components.
    - _Requirements: 5.1, 5.2, 5.3_
  - [x] 6.2 Build Step 4 form
    - Create `components/questionnaire/Step4Form.tsx` using `zodResolver(step4Schema)`.
    - Preferred Regions: `PillSelector` multi-select with six options.
    - Must-Haves and Deal-Breakers: shadcn `Textarea`, both optional.
    - On "Submit" (final step), validate; if valid, call `setAnswers` with step 4 data.
    - _Requirements: 6.1, 6.2, 6.3, 6.4_
  - [x] 6.3 Compose the `/questionnaire` page and wire all four steps
    - Create `app/questionnaire/page.tsx` as a client component; read `currentStep` from Zustand; render `StepCard` with the appropriate step form.
    - On page mount, fetch the user's profile answers from Supabase and call `hydrateFromProfile` if answers exist.
    - On step 4 completion, call the `saveAnswers` Server Action, then `router.push('/results')`.
    - _Requirements: 2.3, 7.1, 7.2, 7.3, 7.4_
  - [x] 6.4 Create `saveAnswers` Server Action
    - Create `lib/actions.ts`; add `saveAnswers(answers: AllAnswers)` using `Supabase_Server` to upsert into `profiles.answers`.
    - Add `saveSession(session: Omit<SessionRecord, 'id' | 'created_at'>)` using `Supabase_Server` to insert into `sessions`.
    - Add `clearAnswers()` to set `profiles.answers = null` for the authenticated user.
    - _Requirements: 2.2, 9.4, 10.9_
  - [ ]* 6.5 Write property test for answers round-trip
    - **Property 3: Answers round-trip through Server Action**
    - **Validates: Requirements 2.2**
    - Generate valid `AllAnswers` objects via fast-check; call `saveAnswers`; read back from Supabase local emulator; assert deep equality.
  - [ ]* 6.6 Write property test for Start Fresh
    - **Property 13: Start Fresh clears answers without deleting sessions**
    - **Validates: Requirements 10.9**
    - Seed a user with answers and N sessions; call `clearAnswers()`; assert profile answers is null and session count is still N.

- [x] 7. Build the OpenAI Route Handler
  - [x] 7.1 Install AI SDK and create prompt builder
    - Install `ai openai`: `npm install ai openai`.
    - Create `lib/prompt.ts` with `buildPrompt(answers: AllAnswers): string` as specified in the design.
    - _Requirements: 8.2_
  - [x]* 7.2 Write property test for prompt construction
    - **Property 10: Prompt construction includes all answer values**
    - **Validates: Requirements 8.4**
    - Generate valid `AllAnswers` objects; call `buildPrompt`; assert the resulting string contains the string representation of each key scalar field.
  - [x] 7.3 Create the Route Handler
    - Create `app/api/recommend/route.ts`; parse the request body as `AllAnswers` (return 400 if invalid).
    - Call `streamText` from `ai` with `openai('gpt-4o')`, the built prompt, and `maxTokens: 1200`.
    - Return `result.toDataStreamResponse()`.
    - Wrap the OpenAI call in try/catch; return 502 on failure.
    - Read `OPENAI_API_KEY` from `process.env` only (never from request).
    - _Requirements: 8.1, 8.2, 8.3, 8.5, 8.6_

- [x] 8. Build the Results page
  - [x] 8.1 Create recommendation display components
    - Create `components/results/RecommendationCard.tsx` — card showing country, institution, program, fit rationale, and annual cost; styled with `EEF2FB` background and gold accent border.
    - Create `components/results/NarrativeStream.tsx` — renders a string with a blinking cursor while `isLoading` is true; uses Fraunces serif font.
    - _Requirements: 9.3_
  - [x] 8.2 Compose the `/results` page
    - Create `app/results/page.tsx` as a client component.
    - On mount, call `POST /api/recommend` with answers from Zustand using the `useCompletion` hook; pass streaming text to `NarrativeStream`.
    - When `isLoading` becomes false, JSON-parse the completed text to extract `narrative` and `recommendations`; render one `RecommendationCard` per recommendation.
    - After parsing, call `saveSession` Server Action with the full session data.
    - Render "Refine Answers" button (navigates to `/questionnaire`) and "Go to Dashboard" button (navigates to `/dashboard`).
    - Render `FleurMark` (gold) as a reveal moment after streaming completes.
    - Render error card with "Try Again" if `useCompletion` returns an error.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_
  - [ ]* 8.3 Write property test for session round-trip
    - **Property 11: Session data round-trip through Supabase**
    - **Validates: Requirements 9.4**
    - Generate valid session payloads via fast-check; call `saveSession`; read back by id; assert deep equality on `answers`, `narrative`, and `recommendations`.

- [x] 9. Build dashboard and session history
  - [x] 9.1 Build dashboard Server Component
    - Create `app/dashboard/page.tsx` as a Next.js Server Component; use `Supabase_Server` to fetch the user object, their profile row, and all their sessions (ordered by `created_at` desc).
    - Create `components/dashboard/ProfileSummary.tsx` — displays a brief human-readable summary of the current answers and an "Update Answers" button linking to `/questionnaire`.
    - Create `components/dashboard/SessionListItem.tsx` — displays session date, brief narrative excerpt, and a link to `/sessions/[id]`.
    - Create `components/dashboard/EmptyState.tsx` — reusable empty-state block with an icon and CTA.
    - Compose the page: greeting, profile card (or empty state with "Begin Assessment"), session list (or empty state).
    - Add "Start Fresh" button that calls the `clearAnswers` Server Action then reloads.
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.9_
  - [x] 9.2 Build the Session Detail page
    - Create `app/sessions/[id]/page.tsx` as a Server Component; fetch the session by `id` from Supabase (enforced by RLS).
    - Render `NarrativeStream` in static (non-streaming) mode showing the saved narrative.
    - Render `RecommendationCard` for each saved recommendation.
    - Render "Export JSON" button (calls `downloadSessionJSON` client-side).
    - _Requirements: 10.7, 10.8, 11.2, 11.3_
  - [x] 9.3 Add JSON export utility
    - Create `lib/export.ts` with `downloadSessionJSON(session: SessionRecord): void` — serializes the session to a JSON string and triggers a `<a download>` with a Blob URL.
    - Add "Export JSON" button to the Results page as well.
    - _Requirements: 11.1, 11.2, 11.3_
  - [x]* 9.4 Write property test for JSON export
    - **Property 12: JSON export contains all required fields**
    - **Validates: Requirements 11.1, 11.2, 11.3**
    - Generate valid `SessionRecord` objects via fast-check; call `downloadSessionJSON`; intercept the Blob; parse JSON; assert `id`, `created_at`, `answers`, `narrative`, and `recommendations` are all present and non-null.

- [ ] 10. Checkpoint — full questionnaire-to-history flow
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Polish, accessibility, and final SVG
  - [x] 11.1 Create final fleur-de-lis SVG tile
    - Replace `public/fleur-tile.svg` with a final crisp fleur-de-lis path at 100×100px; ensure the tile repeats without visible seams.
    - Set favicon to a 32×32 gold fleur-de-lis (`app/favicon.ico` or `public/favicon.svg`).
    - Add Open Graph meta tags to `app/layout.tsx`: `og:title`, `og:description`, `og:image` using the fleur-de-lis.
    - _Requirements: 12.3, 12.4_
  - [x] 11.2 Mobile responsiveness audit and micro-interactions
    - Audit all pages at 320px, 375px, 768px, and 1280px viewports; fix any overflow, truncation, or layout breakage.
    - Add `hover:bg-accentLight` and `focus-visible:ring-royal` states to all interactive elements.
    - Animate `RecommendationCard` entrance with a staggered fade-in using `framer-motion` after stream completion.
    - Add a blinking streaming cursor to `NarrativeStream` while `isLoading`.
    - _Requirements: 12.6_

- [ ] 12. Deployment
  - [ ] 12.1 Initialize Git and push to GitHub
    - Run `git init`, create `.gitignore` (add `.env.local`, `node_modules`), make initial commit, create a GitHub repository, and push.
  - [ ] 12.2 Deploy to Vercel and configure environment
    - Connect the GitHub repository to Vercel.
    - Set environment variables in the Vercel dashboard: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GROQ_API_KEY` (Groq is the only AI provider; no OpenAI key).
    - Add the production Vercel URL to Supabase's "Allowed redirect URLs" and to the Google OAuth console's authorized redirect URIs.
    - _Requirements: 13.5_
  - [x] 12.3 Write README.md
    - Document: project overview, local dev setup (`npm install`, `.env.local` variables, `supabase db push`), running tests (`npx vitest --run`), and deployment steps.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP.
- Each task references specific requirements from `requirements.md` for traceability.
- Property tests use fast-check with a minimum of 100 iterations; each test is tagged with the property number from `design.md`.
- Supabase local emulator (`supabase start`) is required for database-touching property tests (Properties 3, 11, 13).
- Steps that require write access to `profiles` or `sessions` from Server Actions assume the anon key with RLS is used (not the service-role key).
- The OpenAI key is never imported in any client component or passed through Zustand; it lives only in `app/api/recommend/route.ts` via `process.env`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["2.3", "2.4"] },
    { "id": 3, "tasks": ["3.1", "3.2"] },
    { "id": 4, "tasks": ["3.3"] },
    { "id": 5, "tasks": ["3.4"] },
    { "id": 6, "tasks": ["4.1"] },
    { "id": 7, "tasks": ["4.2", "4.3"] },
    { "id": 8, "tasks": ["4.4"] },
    { "id": 9, "tasks": ["5.1"] },
    { "id": 10, "tasks": ["5.2", "5.3"] },
    { "id": 11, "tasks": ["5.4"] },
    { "id": 12, "tasks": ["6.1", "6.2"] },
    { "id": 13, "tasks": ["6.3", "6.4"] },
    { "id": 14, "tasks": ["6.5", "6.6"] },
    { "id": 15, "tasks": ["7.1"] },
    { "id": 16, "tasks": ["7.2", "7.3"] },
    { "id": 17, "tasks": ["8.1"] },
    { "id": 18, "tasks": ["8.2"] },
    { "id": 19, "tasks": ["8.3"] },
    { "id": 20, "tasks": ["9.1", "9.2"] },
    { "id": 21, "tasks": ["9.3"] },
    { "id": 22, "tasks": ["9.4"] },
    { "id": 23, "tasks": ["10"] },
    { "id": 24, "tasks": ["11.1", "11.2"] },
    { "id": 25, "tasks": ["12.1"] },
    { "id": 26, "tasks": ["12.2"] },
    { "id": 27, "tasks": ["12.3"] }
  ]
}
```
