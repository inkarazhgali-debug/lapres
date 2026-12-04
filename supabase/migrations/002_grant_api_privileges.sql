-- =================================================================
-- L'Après — table privileges for the Data API
--
-- Supabase projects created after 2026-05-30 no longer grant table
-- privileges to anon/authenticated automatically, so supabase-js calls
-- fail with 42501 "permission denied for table ..." before RLS runs.
-- See https://github.com/orgs/supabase/discussions/45329
--
-- Grants only what the app uses, and only to signed-in users. RLS
-- (001_initial.sql) still limits every row to its owner. Nothing is
-- granted to anon. GRANT is idempotent, so this is safe to re-run.
-- =================================================================

-- profiles: read (dashboard, questionnaire, results), upsert (saveAnswers:
-- INSERT ... ON CONFLICT DO UPDATE), clear (clearAnswers: UPDATE).
GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO authenticated;

-- sessions: read (dashboard, session detail), insert (saveSession, which
-- also reads back id and created_at). Sessions are never updated or deleted.
GRANT SELECT, INSERT ON TABLE public.sessions TO authenticated;
