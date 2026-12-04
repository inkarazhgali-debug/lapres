# Design Document: L'Après

## Overview

L'Après is a Next.js 14 (App Router) web application. Users register or sign in, complete a 4-step self-assessment questionnaire, and receive AI-generated study-abroad recommendations that stream in real time. All user data is private: Supabase Row Level Security enforces per-user isolation, and the Groq API key never leaves the server. Groq is the only AI provider.

The application is a single Next.js project deployed to Vercel. Supabase provides both authentication and the Postgres database. The Vercel AI SDK drives streaming between the Next.js Route Handler and the browser.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│  Browser (Client Components)                                    │
│  ┌────────────┐  ┌──────────────────┐  ┌───────────────────┐  │
│  │ Auth Page  │  │ Questionnaire    │  │ Results / History │  │
│  │ /auth      │  │ /questionnaire   │  │ /results          │  │
│  └─────┬──────┘  └────────┬─────────┘  │ /sessions/[id]    │  │
│        │                  │ Zustand    └────────┬──────────┘  │
│        │                  │ Store               │ useCompletion│
└────────┼──────────────────┼─────────────────────┼─────────────┘
         │                  │ Server Actions       │ fetch POST
┌────────▼──────────────────▼─────────────────────▼─────────────┐
│  Next.js Edge / Node Runtime (Server)                          │
│  ┌────────────────┐  ┌───────────────────────────────────────┐│
│  │ middleware.ts  │  │ app/api/recommend/route.ts            ││
│  │ session refresh│  │ prompt builder + streamText (Groq)   ││
│  │ route guard    │  └───────────────────────────────────────┘│
│  └────────────────┘                                            │
│  ┌────────────────────────────────────────────────────────────┐│
│  │ Server Components: /dashboard, /sessions/[id]             ││
│  │ Server Actions: saveAnswers, saveSession, clearAnswers    ││
│  └────────────────────────────────────────────────────────────┘│
└────────────────────────┬───────────────────────────────────────┘
                         │ @supabase/ssr
┌────────────────────────▼───────────────────────────────────────┐
│  Supabase (Postgres + Auth)                                    │
│  ┌──────────────┐  ┌──────────────────┐  ┌──────────────────┐ │
│  │  auth.users  │  │  profiles        │  │  sessions        │ │
│  │  (managed)   │  │  user_id PK FK   │  │  id, user_id FK  │ │
│  └──────────────┘  │  answers JSONB   │  │  answers JSONB   │ │
│                    └──────────────────┘  │  narrative TEXT  │ │
│                                          │  recs JSONB      │ │
│                                          │  created_at      │ │
│                                          └──────────────────┘ │
└────────────────────────────────────────────────────────────────┘
```

### Request Flow — Questionnaire Submission

```
User completes Step 4
  → Server Action: saveAnswers(answers)          [write to profiles.answers]
  → navigate to /results
  → Results page mounts, calls POST /api/recommend with answers
  → Route Handler builds prompt, calls Groq (openai/gpt-oss-120b) via streamText
  → Text stream returned to client
  → useCompletion receives chunks → typewriter render
  → On stream complete: parse JSON block → render cards
  → Server Action: saveSession({ answers, narrative, recommendations })
```

---

## Components and Interfaces

### Directory Layout

```
lapres/
├── app/
│   ├── layout.tsx                   # Root layout: fonts, background pattern, navbar
│   ├── page.tsx                     # Landing / redirect to /auth or /dashboard
│   ├── auth/
│   │   ├── page.tsx                 # Auth page (Google + email/password)
│   │   └── callback/
│   │       └── route.ts             # OAuth code exchange
│   ├── dashboard/
│   │   └── page.tsx                 # Server Component — greeting, profile, sessions
│   ├── questionnaire/
│   │   └── page.tsx                 # Client Component — 4-step wizard
│   ├── results/
│   │   └── page.tsx                 # Client Component — streaming results
│   ├── sessions/
│   │   └── [id]/
│   │       └── page.tsx             # Server Component — read-only snapshot
│   └── api/
│       └── recommend/
│           └── route.ts             # POST — build prompt, stream from Groq
├── components/
│   ├── ui/                          # shadcn/ui primitives
│   ├── brand/
│   │   ├── FleurMark.tsx            # Gold fleur-de-lis SVG component
│   │   └── FleurBackground.tsx      # Full-page tiled pattern overlay
│   ├── auth/
│   │   ├── AuthCard.tsx             # Card wrapper with brand mark
│   │   ├── EmailPasswordForm.tsx    # Tabs: sign-in / sign-up
│   │   └── GoogleOAuthButton.tsx    # OAuth trigger button
│   ├── questionnaire/
│   │   ├── StepCard.tsx             # Animated card wrapper per step
│   │   ├── ProgressBar.tsx          # Step 1–4 progress indicator
│   │   ├── Step1Form.tsx            # Education, field, country, year
│   │   ├── Step2Form.tsx            # Sphere grid, dream job
│   │   ├── Step3Form.tsx            # Budget slider, language skills
│   │   ├── Step4Form.tsx            # Regions, must-haves, deal-breakers
│   │   ├── PillSelector.tsx         # Reusable pill/card toggle
│   │   ├── BudgetSlider.tsx         # Range slider with tier labels
│   │   └── LanguageSkillRow.tsx     # Language + proficiency per row
│   ├── results/
│   │   ├── NarrativeStream.tsx      # Typewriter serif text
│   │   └── RecommendationCard.tsx   # University result card
│   └── dashboard/
│       ├── ProfileSummary.tsx       # Current answers summary card
│       ├── SessionListItem.tsx      # Row in past-sessions list
│       └── EmptyState.tsx           # Reusable empty state block
├── lib/
│   ├── supabase/
│   │   ├── server.ts                # createServerClient (cookies)
│   │   └── client.ts                # createBrowserClient
│   ├── steps.ts                     # Step definitions, field schemas
│   ├── prompt.ts                    # buildPrompt(answers) → string
│   ├── schemas.ts                   # Zod schemas: step1–4, Session
│   ├── actions.ts                   # Server Actions: saveAnswers, saveSession, clearAnswers
│   └── export.ts                    # downloadSessionJSON(session)
├── stores/
│   └── questionnaire.ts             # Zustand store: answers, currentStep, hydration
├── middleware.ts                    # Session refresh + route guard
├── public/
│   └── fleur-tile.svg               # Repeating background tile
└── supabase/
    └── migrations/
        └── 001_initial.sql          # profiles + sessions tables + RLS + trigger
```

---

### Key Component Interfaces

```typescript
// stores/questionnaire.ts
interface QuestionnaireState {
  currentStep: 1 | 2 | 3 | 4;
  answers: Partial<AllAnswers>;
  setStep(step: 1 | 2 | 3 | 4): void;
  setAnswers(partial: Partial<AllAnswers>): void;
  reset(): void;
  hydrateFromProfile(answers: AllAnswers): void;
}

// lib/steps.ts
interface StepDefinition {
  step: number;
  title: string;
  subtitle: string;
  schema: ZodSchema;
}

// lib/schemas.ts
interface Step1Answers {
  educationLevel: 'High School' | "Bachelor's" | "Master's";
  fieldOfStudy: string;
  currentCountry: string;
  graduationYear: number;
}

interface Step2Answers {
  spheresOfInterest: Sphere[];
  dreamJob: string;
}

interface Step3Answers {
  budgetTier: BudgetTier;
  languageSkills: LanguageSkill[];
}

interface Step4Answers {
  preferredRegions: Region[];
  mustHaves: string;
  dealBreakers: string;
}

type AllAnswers = Step1Answers & Step2Answers & Step3Answers & Step4Answers;

type Sphere = 'Arts' | 'Sciences' | 'Technology' | 'Business' | 'Humanities'
            | 'Medicine' | 'Law' | 'Design' | 'Engineering';

type BudgetTier = 'Under $10k' | '$10–20k' | '$20–35k' | '$35–50k' | '$50k+';

type Region = 'Europe' | 'North America' | 'Asia' | 'Australia/NZ' | 'Middle East' | 'No Preference';

type Proficiency = 'Basic' | 'Conversational' | 'Fluent' | 'Native';

interface LanguageSkill {
  language: string;
  proficiency: Proficiency;
}

// Recommendation from AI
interface Recommendation {
  country: string;
  institution: string;
  program: string;
  rationale: string;
  annualCost: string;
}

// Session record
interface SessionRecord {
  id: string;
  user_id: string;
  answers: AllAnswers;
  narrative: string;
  recommendations: Recommendation[];
  created_at: string;
}
```

---

## Data Models

### Supabase Tables

#### `profiles`

| Column     | Type        | Constraints                              |
|------------|-------------|------------------------------------------|
| `user_id`  | `uuid`      | PK, FK → `auth.users(id)` ON DELETE CASCADE |
| `answers`  | `jsonb`     | nullable, default `null`                 |
| `updated_at` | `timestamptz` | default `now()`                      |

RLS policies:
- `SELECT` where `user_id = auth.uid()`
- `INSERT` where `user_id = auth.uid()`
- `UPDATE` where `user_id = auth.uid()`

#### `sessions`

| Column            | Type          | Constraints                              |
|-------------------|---------------|------------------------------------------|
| `id`              | `uuid`        | PK, default `gen_random_uuid()`          |
| `user_id`         | `uuid`        | FK → `auth.users(id)` ON DELETE CASCADE  |
| `answers`         | `jsonb`       | not null                                 |
| `narrative`       | `text`        | not null                                 |
| `recommendations` | `jsonb`       | not null                                 |
| `created_at`      | `timestamptz` | default `now()`                          |

RLS policies:
- `SELECT` where `user_id = auth.uid()`
- `INSERT` where `user_id = auth.uid()`

#### `Database Trigger — auto-create profile`

```sql
CREATE OR REPLACE FUNCTION create_profile_for_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.profiles (user_id) VALUES (NEW.id);
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION create_profile_for_new_user();
```

---

### AI Output Format

The Route Handler asks the model to respond in a strict JSON envelope so the client can split the streaming narrative from the structured recommendations:

```json
{
  "narrative": "2–3 sentence personalized text…",
  "recommendations": [
    {
      "country": "Netherlands",
      "institution": "Delft University of Technology",
      "program": "MSc Computer Science",
      "rationale": "Strong match for your technology interest and Dutch language openness…",
      "annualCost": "~$12,000"
    }
  ]
}
```

The client streams the entire JSON string, rendering the `narrative` value progressively as text arrives, then JSON-parses the final string to extract `recommendations`.

---

### Prompt Construction (`lib/prompt.ts`)

```typescript
export function buildPrompt(answers: AllAnswers): string {
  return `
You are an expert international education counselor. A student has completed a self-assessment.
Respond ONLY with valid JSON in this exact shape:
{ "narrative": "...", "recommendations": [ { "country": "...", "institution": "...", "program": "...", "rationale": "...", "annualCost": "..." } ] }
Include 3–5 recommendations. The narrative must be 2–3 sentences.

Student profile:
- Education level: ${answers.educationLevel}
- Field of study: ${answers.fieldOfStudy}
- Current country: ${answers.currentCountry}
- Graduation year: ${answers.graduationYear}
- Spheres of interest: ${answers.spheresOfInterest.join(', ')}
- Dream job: ${answers.dreamJob}
- Annual budget: ${answers.budgetTier}
- Language skills: ${answers.languageSkills.map(l => `${l.language} (${l.proficiency})`).join(', ')}
- Preferred regions: ${answers.preferredRegions.join(', ')}
- Must-haves: ${answers.mustHaves || 'none'}
- Deal-breakers: ${answers.dealBreakers || 'none'}
`.trim();
}
```

---

### Route Handler Contract

```
POST /api/recommend
Content-Type: application/json

Body: AllAnswers

Response: text/event-stream (Vercel AI SDK DataStream)
  — streams the JSON string character by character
  — final chunk contains the complete JSON

Error responses:
  400 — missing or invalid answers body
  502 — upstream Groq error, with a secret-free `reason` code
```

---

### Environment Variables

| Variable                      | Runtime   | Purpose                            |
|-------------------------------|-----------|------------------------------------|
| `NEXT_PUBLIC_SUPABASE_URL`    | Client+Server | Supabase project URL           |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client+Server | Supabase anon key            |
| `SUPABASE_SERVICE_ROLE_KEY`   | Server only | Service-role key (triggers, admin) |
| `GROQ_API_KEY`                | Server only | Groq API key (only AI provider)    |

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Invalid credential error display

*For any* combination of auth form input that does not match a valid registered user (wrong password, non-existent email, or malformed email), the auth form submission should produce a visible error message rather than a successful redirect.

**Validates: Requirements 1.5**

---

### Property 2: Middleware redirects all protected routes

*For any* URL path that begins with `/dashboard`, `/questionnaire`, `/results`, or `/sessions/`, when the middleware processes a request with no valid Supabase session cookie, the response should be a redirect to `/auth`.

**Validates: Requirements 1.6**

---

### Property 3: Answers round-trip through Server Action

*For any* valid `AllAnswers` object, calling `saveAnswers(answers)` and then reading `profiles.answers` from Supabase for the same user should return a JSONB value that is deeply equal to the original `AllAnswers` object.

**Validates: Requirements 2.2**

---

### Property 4: Zustand store hydration preserves answers

*For any* valid `AllAnswers` object stored in a user's profile, calling `hydrateFromProfile(answers)` on the Zustand store should produce a store state whose serialized answers are deeply equal to the original object.

**Validates: Requirements 2.3**

---

### Property 5: Step 1 Zod schema rejects missing required fields

*For any* Step 1 form state object where `educationLevel` is absent or `currentCountry` is absent, parsing with the step1 Zod schema should return a `ZodError` that includes at least one issue for the missing field.

**Validates: Requirements 3.5**

---

### Property 6: Step 2 Zod schema rejects empty sphere selection

*For any* Step 2 form state object where `spheresOfInterest` is an empty array, parsing with the step2 Zod schema should return a `ZodError`.

**Validates: Requirements 4.4**

---

### Property 7: Step 3 Zod schema rejects missing budget

*For any* Step 3 form state object where `budgetTier` is absent or undefined, parsing with the step3 Zod schema should return a `ZodError` that includes an issue for the budget field.

**Validates: Requirements 5.3**

---

### Property 8: Step 4 Zod schema rejects empty region selection

*For any* Step 4 form state object where `preferredRegions` is an empty array, parsing with the step4 Zod schema should return a `ZodError`.

**Validates: Requirements 6.4**

---

### Property 9: Back navigation preserves all prior answers

*For any* sequence of answer entries across steps 2–4, navigating backward one step in the Zustand store and then forward again should leave the store's answers object unchanged.

**Validates: Requirements 7.2**

---

### Property 10: Prompt construction includes all answer values

*For any* valid `AllAnswers` object, `buildPrompt(answers)` should return a string that contains the string representation of each field value present in the answers (education level, field, country, spheres of interest, budget tier, preferred regions).

**Validates: Requirements 8.4**

---

### Property 11: Session data round-trip through Supabase

*For any* `SessionRecord` inserted via `saveSession`, reading that record back from the `sessions` table by its `id` should return a record whose `answers`, `narrative`, and `recommendations` fields are deeply equal to the values that were written.

**Validates: Requirements 9.4**

---

### Property 12: JSON export contains all required fields

*For any* `SessionRecord`, calling `downloadSessionJSON(session)` should produce a JSON object that contains non-null values for `id`, `created_at`, `answers`, `narrative`, and `recommendations`.

**Validates: Requirements 11.1, 11.2, 11.3**

---

### Property 13: Start Fresh clears answers without deleting sessions

*For any* user who has existing profile answers and existing sessions, calling `clearAnswers()` should result in `profiles.answers` being null for that user, while the count of their rows in `sessions` remains unchanged.

**Validates: Requirements 10.9**

---

## Error Handling

### Authentication Errors
- Supabase auth errors are caught in the form `onSubmit` handler and surfaced as an inline error string below the form.
- OAuth errors surfaced via the callback route's `error` query parameter are shown on the `/auth` page as a banner.

### Questionnaire Validation Errors
- Each step uses `react-hook-form`'s `formState.errors` to render per-field error messages inline below the relevant input.
- Navigation to the next step is blocked until `schema.safeParse` succeeds.

### AI Route Handler Errors
- Groq API failures (rate limits, quota, timeouts, invalid key, missing model) are caught and return HTTP 502 with a JSON body `{ "error": "recommendation service unavailable", "reason": "<code>" }`. No automatic retries and no fallback provider.
- Malformed request bodies return HTTP 400 `{ "error": "invalid answers payload" }`.

### Client-Side AI Stream Errors
- `useCompletion` exposes an `error` state; the Results page renders an error card in this case with a "Try Again" button.

### Supabase Data Errors
- Server Actions catch Supabase errors and return typed error objects to their callers.
- Dashboard and session pages render an error boundary if the Supabase fetch fails.

---

## Testing Strategy

### Dual Testing Approach

Unit tests cover specific examples, edge cases, and error conditions. Property-based tests verify universal properties across a wide range of generated inputs. Both are complementary.

### Property-Based Testing Library

**Vitest** as the test runner, **fast-check** as the property-based testing library. Each property test uses `fc.assert(fc.property(...))` with a minimum of 100 iterations.

Tag format for each test: `// Feature: lapres, Property N: <property text>`

### Unit Tests

- Auth page renders Google button and email/password tabs (Requirement 1.1).
- Dashboard renders greeting, profile card, and session list with mock data.
- Each Questionnaire step form renders all expected fields.
- `buildPrompt` returns a non-empty string for a known fixture.
- RecommendationCard renders all five expected fields from fixture data.
- JSON export filename includes the session `id`.

### Property-Based Tests

Each of the 13 correctness properties above maps to one `fc.assert` test:

- **Property 1** — Generate arbitrary email/password strings that do not match a registered account; assert error message is non-empty.
- **Property 2** — Use `fc.oneof(fc.constant('/dashboard'), fc.constant('/questionnaire'), fc.constant('/results'), fc.webSegment().map(s => '/sessions/' + s))`; assert middleware returns 302 to `/auth` with no session cookie.
- **Property 3** — Generate `AllAnswers` with `fc.record(...)`; call `saveAnswers`; read back via Supabase; assert deep equality. Use Supabase local emulator.
- **Property 4** — Generate `AllAnswers`; call `hydrateFromProfile`; assert `store.answers` deep-equals input.
- **Property 5** — Generate Step1 objects missing `educationLevel` or `currentCountry`; assert `step1Schema.safeParse` returns `success: false`.
- **Property 6** — Generate Step2 objects with `spheresOfInterest: []`; assert `step2Schema.safeParse` returns `success: false`.
- **Property 7** — Generate Step3 objects missing `budgetTier`; assert `step3Schema.safeParse` returns `success: false`.
- **Property 8** — Generate Step4 objects with `preferredRegions: []`; assert `step4Schema.safeParse` returns `success: false`.
- **Property 9** — Generate `AllAnswers`; set store; call `setStep(step - 1)` then `setStep(step)`; assert answers unchanged.
- **Property 10** — Generate `AllAnswers`; call `buildPrompt`; assert each scalar field value is a substring of the result.
- **Property 11** — Generate `SessionRecord` data; call `saveSession`; read back; assert deep equality. Use Supabase local emulator.
- **Property 12** — Generate `SessionRecord`; call `downloadSessionJSON`; parse result; assert required fields are present and non-null.
- **Property 13** — Generate user with answers and session count; call `clearAnswers`; assert profile answers is null and session count unchanged. Use Supabase local emulator.

### Integration Tests

- Successful user signup and redirect (Requirement 1.2).
- Successful sign-in and redirect (Requirement 1.3).
- OAuth callback code exchange and redirect (Requirement 1.7).
- Database trigger creates profile row on user creation (Requirement 2.1).
- RLS on `profiles`: user A cannot access user B's row (Requirement 2.4).
- RLS on `sessions`: user A cannot access user B's sessions (Requirement 10.8).
- Route Handler returns a streaming response for valid answers (Requirements 8.1–8.3).

### Smoke Tests

- `GROQ_API_KEY` environment variable is set for the deployment (Requirement 13.3).
- `SUPABASE_SERVICE_ROLE_KEY` environment variable is set at build time (Requirement 13.4).
