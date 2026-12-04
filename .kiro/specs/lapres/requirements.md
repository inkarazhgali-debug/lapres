# Requirements Document

## Introduction

L'Après is a private web application for graduating students who are considering studying abroad. It guides users through a structured 4-step self-assessment questionnaire and returns AI-generated, personalized recommendations for universities, programs, and countries. Users create accounts, can refine their profile over time, and browse a history of past recommendation snapshots.

The application is built on Next.js 14 (App Router) with TypeScript, Supabase for authentication and data persistence, Groq (`openai/gpt-oss-120b`, an open-weight model hosted by Groq) for AI recommendations delivered via the Vercel AI SDK. Groq is the only AI provider, and a bespoke design language (French wallpaper aesthetic, gold fleur-de-lis brand mark).

## Glossary

- **User**: An authenticated individual using L'Après to explore study-abroad options.
- **Profile**: A persistent Supabase record owned by a User that stores the User's most recent questionnaire answers as a JSONB object.
- **Questionnaire**: The 4-step self-assessment form through which a User provides answers.
- **Answers**: A JSONB object captured from one complete pass through the Questionnaire.
- **Session**: An immutable Supabase record capturing one AI recommendation run: the Answers submitted, the AI Narrative, the Recommendation list, and the timestamp.
- **Narrative**: A 2–3 sentence personalized text produced by the AI summarizing the recommendation rationale.
- **Recommendation**: A structured record produced by the AI for a single university, containing: country, institution name, program name, fit rationale, and rough annual cost.
- **Route Handler**: A Next.js App Router server-side API endpoint (`app/api/…/route.ts`).
- **Server Action**: A Next.js server-side function invoked directly from client components without an explicit API route.
- **RLS**: Row Level Security — Supabase Postgres policy ensuring each User can only access rows they own.
- **Supabase_Client**: The browser-side Supabase JS client created with `@supabase/ssr`.
- **Supabase_Server**: The server-side Supabase client created with `@supabase/ssr` for use inside Server Components and Route Handlers.
- **AI_SDK**: The Vercel AI SDK (`ai` package) used for streaming LLM responses.
- **Recommendation_Model**: Groq's `openai/gpt-oss-120b` model used for generating Recommendations (the only AI provider).
- **Zustand_Store**: The client-side global store managing cross-step Questionnaire state.
- **Design_System**: The set of custom Tailwind tokens, fonts, and visual rules defined for L'Après.

---

## Requirements

### Requirement 1: User Registration and Sign-In

**User Story:** As a graduating student, I want to create an account and sign in securely, so that my questionnaire answers and recommendation history are private and accessible across sessions.

#### Acceptance Criteria

1. THE Auth_Page SHALL display both a Google OAuth button and an email/password form on the same `/auth` route.
2. WHEN a User submits valid registration credentials, THE Supabase_Client SHALL create a new user account and redirect the User to `/dashboard`.
3. WHEN a User submits valid sign-in credentials, THE Supabase_Client SHALL authenticate the User and redirect to `/dashboard`.
4. WHEN a User clicks the Google OAuth button, THE Supabase_Client SHALL initiate the OAuth flow and, upon success, redirect the User to `/dashboard`.
5. IF a User submits invalid credentials, THEN THE Auth_Page SHALL display a descriptive inline error message without clearing the form.
6. WHEN an unauthenticated User navigates to `/dashboard`, `/questionnaire`, `/results`, or `/sessions/*`, THE Middleware SHALL redirect that User to `/auth`.
7. WHEN a User completes the OAuth callback, THE Auth_Callback_Route SHALL exchange the authorization code for a session and redirect the User to `/dashboard`.

---

### Requirement 2: Profile Auto-Creation and Persistence

**User Story:** As a User, I want my questionnaire answers saved automatically so I can refine them over multiple visits without starting from scratch.

#### Acceptance Criteria

1. WHEN a new Supabase user is created, THE Database_Trigger SHALL automatically insert a corresponding row into the `profiles` table with an empty `answers` JSONB field.
2. WHEN a User completes step 4 of the Questionnaire, THE Server_Action SHALL upsert the User's Answers into the `profiles.answers` column.
3. WHEN a User opens the Questionnaire after having previously completed it, THE Zustand_Store SHALL pre-populate all form fields from the existing Profile answers.
4. THE RLS policy on the `profiles` table SHALL permit each User to read and write only the row where `user_id` equals the authenticated user's ID.

---

### Requirement 3: Questionnaire Step 1 — Who Are You?

**User Story:** As a User, I want to describe my current educational background so the AI can tailor recommendations to my level and location.

#### Acceptance Criteria

1. THE Questionnaire_Step1 SHALL present a single-select field for Education Level with exactly three options: High School, Bachelor's, and Master's.
2. THE Questionnaire_Step1 SHALL present a field for Field of Study accepting either free text or selection from a predefined list of common academic fields.
3. THE Questionnaire_Step1 SHALL present a searchable single-select field for Current Country populated with a comprehensive list of world countries.
4. THE Questionnaire_Step1 SHALL present a single-select field for Graduation Year offering the current calendar year minus 1, the current year, and the current year plus 2.
5. WHEN a User attempts to advance from Step 1 without selecting Education Level or Current Country, THE Zod_Schema SHALL block advancement and display per-field validation errors.

---

### Requirement 4: Questionnaire Step 2 — What Moves You?

**User Story:** As a User, I want to express my interests and career aspirations so the AI understands what kind of program I am seeking.

#### Acceptance Criteria

1. THE Questionnaire_Step2 SHALL display Sphere of Interest as a visual grid of exactly nine pill-style selectable cards: Arts, Sciences, Technology, Business, Humanities, Medicine, Law, Design, and Engineering.
2. THE Questionnaire_Step2 SHALL allow multi-selection of Sphere of Interest cards.
3. THE Questionnaire_Step2 SHALL present a free-text field for Dream Job / Career Aspiration.
4. WHEN a User attempts to advance from Step 2 without selecting at least one Sphere of Interest, THE Zod_Schema SHALL block advancement and display a validation error.

---

### Requirement 5: Questionnaire Step 3 — Practical Realities

**User Story:** As a User, I want to specify my budget and language skills so the AI only recommends programs that are financially and linguistically accessible.

#### Acceptance Criteria

1. THE Questionnaire_Step3 SHALL present Annual Budget as a styled range slider with five labeled tiers: Under $10k, $10–20k, $20–35k, $35–50k, and $50k+.
2. THE Questionnaire_Step3 SHALL present Language Skills as a multi-select interface where, for each selected language, the User can assign exactly one proficiency level: Basic, Conversational, Fluent, or Native.
3. WHEN a User attempts to advance from Step 3 without setting a Budget tier, THE Zod_Schema SHALL block advancement and display a validation error.

---

### Requirement 6: Questionnaire Step 4 — Where in the World?

**User Story:** As a User, I want to specify geographic preferences and any hard constraints so the AI only recommends destinations that fit my life situation.

#### Acceptance Criteria

1. THE Questionnaire_Step4 SHALL present Preferred Regions as a visual multi-select selector with six options: Europe, North America, Asia, Australia/NZ, Middle East, and No Preference.
2. THE Questionnaire_Step4 SHALL present a free-text field labeled "Must-Haves" (optional).
3. THE Questionnaire_Step4 SHALL present a free-text field labeled "Deal-Breakers" (optional).
4. WHEN a User attempts to submit Step 4 without selecting at least one Preferred Region, THE Zod_Schema SHALL block submission and display a validation error.

---

### Requirement 7: Cross-Step Navigation and State Management

**User Story:** As a User, I want to move freely between questionnaire steps and see my previous answers retained so I can review and correct them.

#### Acceptance Criteria

1. THE Questionnaire_Page SHALL display a progress bar indicating the current step out of four.
2. WHEN a User clicks "Back" on any step after Step 1, THE Questionnaire_Page SHALL navigate to the previous step and preserve all previously entered answers in the Zustand_Store.
3. WHEN a User clicks "Next" on any step, THE Questionnaire_Page SHALL validate the current step using the Zod_Schema before advancing.
4. THE Questionnaire_Page SHALL animate step transitions with a fade-and-slide effect.

---

### Requirement 8: AI Recommendation Generation

**User Story:** As a User, I want to receive personalized university recommendations immediately after completing the questionnaire so I can start exploring options.

#### Acceptance Criteria

1. WHEN a User completes Step 4, THE Recommend_Route_Handler SHALL receive the User's Answers as a JSON request body.
2. THE Recommend_Route_Handler SHALL construct a prompt from the Answers and call GPT4o using the AI_SDK `streamText` function.
3. THE Recommend_Route_Handler SHALL stream the response back to the client as a text stream.
4. THE AI response SHALL include a Narrative (2–3 sentences) followed by 3–5 Recommendations, each containing: country, institution name, program name, fit rationale, and rough annual cost.
5. THE Recommend_Route_Handler SHALL read the Groq API key (`GROQ_API_KEY`) exclusively from a server-side environment variable and SHALL NOT expose it to the client.
6. IF the Groq API call fails, THEN THE Recommend_Route_Handler SHALL return an HTTP 502 response with a descriptive error message.

---

### Requirement 9: Results Page — Streaming and Display

**User Story:** As a User, I want to watch my personalized recommendations appear in real time so the experience feels immediate and engaging.

#### Acceptance Criteria

1. THE Results_Page SHALL stream the AI Narrative using the AI_SDK `useCompletion` hook and render incoming text with a typewriter cursor effect.
2. WHEN the AI stream completes, THE Results_Page SHALL parse the structured Recommendation data and render one card per Recommendation.
3. Each Recommendation card SHALL display: country, institution name, program name, fit rationale, and rough annual cost.
4. WHEN the stream completes, THE Results_Page SHALL save a Session snapshot to the `sessions` Supabase table containing Answers, Narrative, Recommendations, and `created_at`.
5. THE Results_Page SHALL present a "Refine Answers" button that navigates back to `/questionnaire` with the current answers pre-loaded.
6. THE Results_Page SHALL present a "Go to Dashboard" button that navigates to `/dashboard`.

---

### Requirement 10: Session History and Dashboard

**User Story:** As a User, I want to revisit past recommendation runs so I can track how my thinking has evolved over time.

#### Acceptance Criteria

1. THE Dashboard_Page SHALL display a greeting that includes the authenticated User's display name or email.
2. WHEN a User has no existing Profile answers, THE Dashboard_Page SHALL display an empty-state prompt to begin the assessment.
3. WHEN a User has existing Profile answers, THE Dashboard_Page SHALL display a summary of those answers and an "Update Answers" button.
4. THE Dashboard_Page SHALL list all past Sessions for the authenticated User, ordered by `created_at` descending.
5. WHEN a User has no past Sessions, THE Dashboard_Page SHALL display an elegant empty-state message.
6. WHEN a User clicks a Session in the list, THE Application SHALL navigate to `/sessions/[id]`.
7. THE Session_Detail_Page at `/sessions/[id]` SHALL display the Session's Narrative and Recommendation cards as a read-only snapshot.
8. THE RLS policy on the `sessions` table SHALL permit each User to read and write only rows where `user_id` equals the authenticated user's ID.
9. THE Dashboard_Page SHALL provide a "Start Fresh" action that clears `profiles.answers` for the User without deleting any existing Sessions.

---

### Requirement 11: JSON Export

**User Story:** As a User, I want to download my recommendation results as a JSON file so I can archive them or share them with an advisor.

#### Acceptance Criteria

1. THE Results_Page SHALL provide an "Export JSON" button that, when clicked, triggers a browser download of the current Session data as a `.json` file.
2. THE Session_Detail_Page SHALL provide an "Export JSON" button that triggers a browser download of that Session's data as a `.json` file.
3. THE exported JSON file SHALL contain the Session's `id`, `created_at`, Answers, Narrative, and Recommendations array.

---

### Requirement 12: Design System and Visual Identity

**User Story:** As a User, I want the application to feel distinctive and trustworthy so the experience matches the seriousness of studying abroad decisions.

#### Acceptance Criteria

1. THE Application SHALL apply the following color tokens globally via Tailwind CSS: background `#FAF6EE`, primary text `#1A1A2E`, primary accent `#1C3F7C`, accent light `#EEF2FB`, gold `#C9A84C`, mist `#9BAEC8`.
2. THE Application SHALL load Fraunces (variable serif) for all headings and question text, and DM Sans for body and UI chrome, both via `next/font`.
3. THE Application SHALL tile a small fleur-de-lis SVG pattern at approximately 8% opacity in royal blue across the background of every page.
4. THE Application SHALL display a gold fleur-de-lis brand mark in the navigation bar, the auth card header, and the results reveal moment.
5. THE Questionnaire_Page SHALL present each step as a full-width centered card with large serif question text and pill-style or visual-grid answer options.
6. THE Application SHALL be fully responsive and usable on viewports from 320px wide upward.

---

### Requirement 13: Data Privacy and Security

**User Story:** As a User, I want assurance that my personal information and recommendation history are never visible to other users.

#### Acceptance Criteria

1. THE `profiles` table SHALL enforce RLS so that only the row owner can SELECT, INSERT, or UPDATE their own profile.
2. THE `sessions` table SHALL enforce RLS so that only the row owner can SELECT or INSERT their own sessions.
3. THE Application SHALL store the Groq API key only in a server-side environment variable, inaccessible from the client bundle.
4. THE Application SHALL store the Supabase service-role key only in server-side environment variables, inaccessible from the client bundle.
5. WHEN deploying, THE Deployment_Configuration SHALL list all required environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `GROQ_API_KEY`. (`SUPABASE_SERVICE_ROLE_KEY` is not used.)
