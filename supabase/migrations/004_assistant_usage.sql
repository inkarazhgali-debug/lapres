-- =================================================================
-- L'Après — Ask daily message limit
--
-- 20 messages per student per day. Days are UTC calendar days and reset
-- at 00:00 UTC. Counts live in the database, so refreshing the page or
-- starting a new conversation never resets them. No message content is
-- stored here (or anywhere): only a count per user per day.
--
-- Students can read their own count but cannot insert or update rows.
-- The only way to add to a count is consume_assistant_message(), which
-- runs as the table owner, identifies the student with auth.uid(), and
-- checks and increments atomically with the limit fixed in SQL, so it
-- can't be called with a bigger limit or for another user.
-- =================================================================

CREATE TABLE IF NOT EXISTS public.assistant_usage (
  user_id  uuid    NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day      date    NOT NULL,
  messages integer NOT NULL DEFAULT 0 CHECK (messages >= 0 AND messages <= 20),
  PRIMARY KEY (user_id, day)
);

ALTER TABLE public.assistant_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "assistant_usage: owner select"
  ON public.assistant_usage FOR SELECT
  USING (auth.uid() = user_id);

-- Read-only for signed-in users; writes go through the function below.
GRANT SELECT ON TABLE public.assistant_usage TO authenticated;

-- Returns whether this message is allowed, plus the count after it.
CREATE OR REPLACE FUNCTION public.consume_assistant_message()
RETURNS TABLE (allowed boolean, used integer, remaining integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  daily_limit constant integer := 20;
  uid uuid := auth.uid();
  today date := (now() AT TIME ZONE 'utc')::date;
  new_count integer;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '28000';
  END IF;

  INSERT INTO public.assistant_usage AS u (user_id, day, messages)
  VALUES (uid, today, 1)
  ON CONFLICT (user_id, day)
  DO UPDATE SET messages = u.messages + 1
  WHERE u.messages < daily_limit
  RETURNING u.messages INTO new_count;

  IF new_count IS NULL THEN
    -- The conflict row was already at the limit, so nothing was updated.
    RETURN QUERY SELECT false, daily_limit, 0;
  ELSE
    RETURN QUERY SELECT true, new_count, daily_limit - new_count;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_assistant_message() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.consume_assistant_message() FROM anon;
GRANT EXECUTE ON FUNCTION public.consume_assistant_message() TO authenticated;
