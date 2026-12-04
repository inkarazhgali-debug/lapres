-- =================================================================
-- L'Après — saved items ("My List")
--
-- One row per thing a student saved. `ref` identifies it, e.g.
-- "session:<session uuid>:<recommendation index>". `snapshot` keeps what
-- the student saw, so the list still makes sense if sources change.
--
-- RLS limits every row to its owner, and the GRANT gives signed-in users
-- only the privileges the app uses (newer Supabase projects grant nothing
-- by default; see 002_grant_api_privileges.sql). Nothing for anon.
-- =================================================================

CREATE TABLE IF NOT EXISTS public.saved_items (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind       text        NOT NULL CHECK (kind IN ('recommendation', 'university', 'scholarship', 'opportunity')),
  ref        text        NOT NULL CHECK (char_length(ref) BETWEEN 1 AND 200),
  title      text        NOT NULL CHECK (char_length(title) BETWEEN 1 AND 300),
  snapshot   jsonb       NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind, ref)
);

CREATE INDEX IF NOT EXISTS saved_items_user_created_idx
  ON public.saved_items (user_id, created_at DESC);

ALTER TABLE public.saved_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "saved_items: owner select"
  ON public.saved_items FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "saved_items: owner insert"
  ON public.saved_items FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "saved_items: owner delete"
  ON public.saved_items FOR DELETE
  USING (auth.uid() = user_id);

-- Saved items are added and removed, never edited, so no UPDATE.
GRANT SELECT, INSERT, DELETE ON TABLE public.saved_items TO authenticated;
