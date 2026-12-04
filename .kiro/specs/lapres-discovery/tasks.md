# Implementation Plan: L'Après Discovery

## Overview

Phased so each phase ships on its own and keeps the existing app working.
Phase 1 (clickable recommendation details) comes first, then the assistant,
then destinations and discovery, then application planning.
Effort estimates assume one developer: S ≈ under a day, M ≈ 1–3 days,
L ≈ 3–5 days. Content verification (Phase 3) is the slowest part and is
human work.

## Tasks

- [ ] 0. Prerequisites and voice (S)
  - [ ] 0.1 Set `GROQ_API_KEY` in Vercel and confirm one real recommendation in production
  - [ ] 0.2 Review existing user-facing copy against the Voice_Guide and update strings (no layout changes)
  - [ ] 0.3 Update the recommendation prompt's tone line to match the Voice_Guide
  - _Requirements: 9.1–9.4, 10.4_

- [ ] 1. Clickable recommendation details and My List (L)
  - [ ] 1.1 Add `/sessions/[id]/recommendations/[index]`: load session via RLS, validate index, not-found otherwise; works for existing sessions
    - _Requirements: 1.1, 1.3, 1.4_
  - [ ] 1.2 Make recommendation cards links on Results (after save) and Session detail, with accessible names and focus styles
    - _Requirements: 1.1, 1.2, 1.5_
  - [ ] 1.3 Build `Provenance` and `FactSection` components and the detail layout (sections from Requirement 2.1, `Not yet verified` fallbacks)
    - _Requirements: 2.1–2.5_
  - [ ] 1.4 Implement `src/lib/institutions/match.ts` (pure matching rules) with unit tests
    - _Requirements: 3.1, 2.7_
  - [ ] 1.5 Implement `src/lib/institutions/resolve.ts` (Wikidata, Wikipedia summary, Commons attribution; UA header, 4 s timeout, 7-day revalidate) with mocked-fetch tests
    - _Requirements: 3.2–3.5_
  - [ ] 1.6 Add `next.config.mjs` image remote pattern for `upload.wikimedia.org` and an `InstitutionHero` with attribution
    - _Requirements: 3.5, 10.5_
  - [ ] 1.7 Add `data/verified/` schema, loader and build-time test; seed 2–3 institutions from official pages as examples
    - _Requirements: 2.5, 2.6, 8.1_
  - [ ] 1.8 Migration `003_saved_items.sql` (RLS + GRANTs); Server Actions `saveItem` / `removeItem`; `SaveButton`
    - _Requirements: 4.1, 4.2, 4.4, 4.5, 10.3_
  - [ ] 1.9 Dashboard "My List" section with gentle empty state
    - _Requirements: 4.3, 9.2_
  - [ ] 1.10 Checkpoint: tsc, lint, all tests, build; browser click-through; apply migration 003 in Supabase and verify RLS manually

- [ ] 2. AI assistant (M)
  - [ ] 2.1 Migration `004_assistant_usage.sql` with `consume_assistant_message` (SECURITY DEFINER, atomic, EXECUTE grant only)
    - _Requirements: 5.7, 10.3_
  - [ ] 2.2 `src/lib/assistant/prompt.ts`: context builder with honesty and voice rules, token trimming; unit tests
    - _Requirements: 5.3–5.5_
  - [ ] 2.3 `POST /api/assistant`: auth, Zod, length caps, daily limit, Groq via `ai-provider`, `maxRetries: 0`, safe logging; route and network-level Groq-only tests
    - _Requirements: 5.2, 5.6, 5.7, 10.2_
  - [ ] 2.4 `AssistantPanel` on Detail and Results pages, streaming with the existing SSE reader, calm error and limit messages
    - _Requirements: 5.1, 5.5, 9.2_
  - [ ] 2.5 Checkpoint: real Groq conversation in production; check free-tier headroom with recommendations

- [ ] 3. Destinations and scholarships (M code, L content)
  - [ ] 3.1 Destination data schema and pages `/destinations`, `/destinations/[country]`; start with 5–8 countries most frequent in recommendations
    - _Requirements: 6.1–6.4_
  - [ ] 3.2 Scholarship data (official sources only) and `/scholarships` with filters
    - _Requirements: 7.2, 7.5_
  - [ ] 3.3 Link detail pages to their destination page and matching scholarships
    - _Requirements: 2.1, 6.1_

- [ ] 4. Discovery (M)
  - [ ] 4.1 Bundle a Hipo snapshot server-side; `GET /api/universities` search with country and region filters; `/discover/universities`
    - _Requirements: 7.1, 7.5_
  - [ ] 4.2 University pages reached from search reuse the detail layout (resolver + verified data, no AI rationale)
    - _Requirements: 2.1–2.7_
  - [ ] 4.3 `/discover/opportunities` from curated official sources; programme search links to official national databases
    - _Requirements: 7.3, 7.4_

- [ ] 5. Application planning (M–L)
  - [ ] 5.1 Migration `005_applications.sql` (RLS + GRANTs)
  - [ ] 5.2 Turn a saved item into a tracked application; status, checklist (prefilled from Verified documents), student-entered deadlines labelled as such
    - _Requirements: 8.1, 8.2, 8.5_
  - [ ] 5.3 Dashboard "Coming up" list and in-app reminders
    - _Requirements: 8.3, 8.4_
  - [ ] 5.4 Email reminders: deferred until custom SMTP and a scheduled job (Vercel Cron) are available

## Notes

- Each phase ends with tsc, lint, the full test suite and a production build.
- Every migration includes RLS policies and GRANTs together (lesson from migration 002).
- No paid APIs, no new AI provider, no scraping.
