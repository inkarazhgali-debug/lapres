-- =================================================================
-- L'Après — initial schema migration
-- Run via: supabase db push  (or paste into the Supabase SQL editor)
-- =================================================================

-- -----------------------------------------------------------------
-- profiles
-- One row per authenticated user, created automatically by trigger.
-- answers is nullable so a fresh account has no questionnaire data.
-- -----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  user_id    uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  answers    jsonb       DEFAULT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles: owner select"
  ON public.profiles FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "profiles: owner insert"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "profiles: owner update"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- -----------------------------------------------------------------
-- sessions
-- Immutable snapshots of one AI recommendation run.
-- Inserted once; never updated or deleted by the application.
-- -----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sessions (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  answers         jsonb       NOT NULL,
  narrative       text        NOT NULL,
  recommendations jsonb       NOT NULL,
  created_at      timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "sessions: owner select"
  ON public.sessions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "sessions: owner insert"
  ON public.sessions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- -----------------------------------------------------------------
-- Trigger: auto-create a profiles row for every new auth user.
-- Uses SECURITY DEFINER so it can write to public.profiles even
-- when called from the auth schema context.
-- -----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_profile_for_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Drop first so the migration is re-runnable in development
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.create_profile_for_new_user();
