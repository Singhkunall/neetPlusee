-- ============================================================================
-- 007_scheduled_tests_and_leaderboard.sql
-- Scheduled Live Sunday Mocks + Privacy-First Peer Ranking & Leaderboard
-- ============================================================================

-- 1. Scheduled Live Tests Table
CREATE TABLE IF NOT EXISTS public.scheduled_tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  mode TEXT NOT NULL CHECK (mode IN ('full_mock', 'chapter_quiz')),
  chapter_id TEXT REFERENCES public.chapters(id) ON DELETE SET NULL,
  question_count INT NOT NULL DEFAULT 180 CHECK (question_count BETWEEN 1 AND 180),
  duration_sec INT NOT NULL DEFAULT 10800 CHECK (duration_sec >= 60),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT scheduled_tests_window_chk CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_scheduled_tests_published_window
  ON public.scheduled_tests (is_published, starts_at DESC);

ALTER TABLE public.scheduled_tests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students view published scheduled tests" ON public.scheduled_tests;
CREATE POLICY "Students view published scheduled tests"
  ON public.scheduled_tests FOR SELECT
  TO authenticated
  USING (is_published = TRUE);

DROP POLICY IF EXISTS "Admins manage scheduled tests" ON public.scheduled_tests;
CREATE POLICY "Admins manage scheduled tests"
  ON public.scheduled_tests FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 2. Link quiz_attempts to scheduled_tests & enforce 1 attempt per student
ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS scheduled_test_id UUID REFERENCES public.scheduled_tests(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_scheduled_attempt
  ON public.quiz_attempts (user_id, scheduled_test_id)
  WHERE scheduled_test_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_leaderboard
  ON public.quiz_attempts (mode, chapter_id, scheduled_test_id, submitted_at)
  WHERE submitted_at IS NOT NULL;

-- 3. Start Scheduled Live Test RPC (validates window + single-attempt + delegates)
CREATE OR REPLACE FUNCTION public.start_scheduled_quiz_attempt(p_scheduled_test_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_test RECORD;
  v_existing UUID;
  v_rpc_mode quiz_mode_enum;
  v_res JSONB;
  v_attempt_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT *
  INTO v_test
  FROM public.scheduled_tests
  WHERE id = p_scheduled_test_id;

  IF NOT FOUND OR NOT v_test.is_published THEN
    RAISE EXCEPTION 'Scheduled test not found or not published';
  END IF;

  IF NOW() < v_test.starts_at THEN
    RAISE EXCEPTION 'This live test has not started yet';
  END IF;

  IF NOW() > v_test.ends_at THEN
    RAISE EXCEPTION 'This live test window has ended';
  END IF;

  SELECT id
  INTO v_existing
  FROM public.quiz_attempts
  WHERE user_id = v_uid
    AND scheduled_test_id = p_scheduled_test_id
  LIMIT 1;

  IF v_existing IS NOT NULL THEN
    RAISE EXCEPTION 'You have already attempted this scheduled live test';
  END IF;

  v_rpc_mode := CASE
    WHEN v_test.mode = 'full_mock' THEN 'full-mock'::quiz_mode_enum
    ELSE 'chapter'::quiz_mode_enum
  END;

  v_res := public.start_quiz_attempt(
    p_mode := v_rpc_mode,
    p_chapter_id := v_test.chapter_id,
    p_count := v_test.question_count,
    p_title := v_test.title,
    p_subject := NULL,
    p_year := NULL
  );

  v_attempt_id := (v_res->>'attemptId')::UUID;

  UPDATE public.quiz_attempts
  SET
    scheduled_test_id = p_scheduled_test_id,
    duration_sec = v_test.duration_sec
  WHERE id = v_attempt_id;

  RETURN jsonb_set(v_res, '{durationSec}', to_jsonb(v_test.duration_sec));
END;
$$;

REVOKE ALL ON FUNCTION public.start_scheduled_quiz_attempt(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.start_scheduled_quiz_attempt(UUID) TO authenticated;

-- 4. Privacy-First Peer Ranking & Leaderboard RPC
-- Masks other students' names ("Aarav S.") and NEVER returns their scores/emails/IDs.
CREATE OR REPLACE FUNCTION public.get_test_leaderboard(
  p_mode TEXT,
  p_chapter_id TEXT DEFAULT NULL,
  p_scheduled_test_id UUID DEFAULT NULL,
  p_limit INT DEFAULT 50
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_db_mode quiz_mode_enum;
  v_limit INT := GREATEST(1, LEAST(COALESCE(p_limit, 50), 100));
  v_total INT := 0;
  v_entries JSONB := '[]'::jsonb;
  v_my_standing JSONB := NULL;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  v_db_mode := CASE
    WHEN p_mode IN ('full_mock', 'full-mock') THEN 'full-mock'::quiz_mode_enum
    ELSE 'chapter'::quiz_mode_enum
  END;

  WITH first_attempts AS (
    SELECT DISTINCT ON (qa.user_id)
      qa.user_id,
      qa.score,
      qa.max_score,
      qa.accuracy,
      GREATEST(
        1,
        COALESCE(
          EXTRACT(EPOCH FROM (qa.submitted_at - qa.started_at))::INT,
          qa.avg_time_sec * qa.total_questions
        )
      ) AS time_taken_sec,
      qa.submitted_at
    FROM public.quiz_attempts qa
    WHERE qa.submitted_at IS NOT NULL
      AND (
        (p_scheduled_test_id IS NOT NULL AND qa.scheduled_test_id = p_scheduled_test_id)
        OR (
          p_scheduled_test_id IS NULL
          AND qa.scheduled_test_id IS NULL
          AND qa.mode = v_db_mode
          AND (p_chapter_id IS NULL OR qa.chapter_id = p_chapter_id)
        )
      )
    ORDER BY qa.user_id, qa.submitted_at ASC
  ),
  ranked AS (
    SELECT
      fa.*,
      RANK() OVER (
        ORDER BY fa.score DESC, fa.accuracy DESC, fa.time_taken_sec ASC, fa.submitted_at ASC
      )::INT AS rk,
      COUNT(*) OVER ()::INT AS total_count,
      p.full_name
    FROM first_attempts fa
    LEFT JOIN public.profiles p ON p.id = fa.user_id
  ),
  masked AS (
    SELECT
      r.rk,
      r.total_count,
      r.user_id,
      r.score,
      r.max_score,
      r.accuracy,
      CASE
        WHEN NULLIF(TRIM(COALESCE(r.full_name, '')), '') IS NULL THEN 'NEET Aspirant'
        WHEN array_length(regexp_split_to_array(TRIM(r.full_name), '\s+'), 1) >= 2 THEN
          initcap((regexp_split_to_array(TRIM(r.full_name), '\s+'))[1])
          || ' '
          || upper(left((regexp_split_to_array(TRIM(r.full_name), '\s+'))[array_length(regexp_split_to_array(TRIM(r.full_name), '\s+'), 1)], 1))
          || '.'
        ELSE initcap((regexp_split_to_array(TRIM(r.full_name), '\s+'))[1])
      END AS display_name,
      (r.user_id = v_uid) AS is_current_user
    FROM ranked r
  )
  SELECT
    COALESCE((SELECT MAX(total_count) FROM masked), 0),
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'rank', m.rk,
            'displayName', m.display_name,
            'isCurrentUser', m.is_current_user
          )
          ORDER BY m.rk ASC, m.is_current_user DESC
        )
        FROM (
          SELECT * FROM masked ORDER BY rk ASC, is_current_user DESC LIMIT v_limit
        ) m
      ),
      '[]'::jsonb
    ),
    (
      SELECT jsonb_build_object(
        'rank', m.rk,
        'totalParticipants', m.total_count,
        'percentile', COALESCE(ROUND(((m.total_count - m.rk)::NUMERIC / NULLIF(m.total_count, 0)) * 100, 1), 0),
        'score', m.score,
        'maxScore', m.max_score,
        'accuracyPct', m.accuracy,
        'displayName', m.display_name
      )
      FROM masked m
      WHERE m.user_id = v_uid
      LIMIT 1
    )
  INTO v_total, v_entries, v_my_standing;

  RETURN jsonb_build_object(
    'entries', v_entries,
    'myStanding', v_my_standing,
    'totalParticipants', v_total
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_test_leaderboard(TEXT, TEXT, UUID, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_test_leaderboard(TEXT, TEXT, UUID, INT) TO authenticated;
