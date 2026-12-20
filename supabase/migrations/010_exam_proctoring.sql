-- ============================================================================
-- 010_exam_proctoring.sql
-- Tier 1 Browser Proctoring: Violation Tracking, Auto-Flagging & Leaderboard Integrity
-- ============================================================================

-- 1. Add proctoring columns to quiz_attempts
ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS violation_count INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS violation_logs JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS auto_submitted_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_flagged
  ON public.quiz_attempts (is_flagged, scheduled_test_id, submitted_at DESC)
  WHERE is_flagged = TRUE;

-- 2. Record proctoring metadata on a user's own attempt
CREATE OR REPLACE FUNCTION public.record_exam_proctoring(
  p_attempt_id UUID,
  p_violation_count INT DEFAULT 0,
  p_violation_logs JSONB DEFAULT '[]'::jsonb,
  p_auto_submitted_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_count INT := GREATEST(0, COALESCE(p_violation_count, 0));
  v_flagged BOOLEAN := (v_count >= 3 OR p_auto_submitted_reason IS NOT NULL);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  UPDATE public.quiz_attempts
  SET
    violation_count = v_count,
    violation_logs = COALESCE(p_violation_logs, '[]'::jsonb),
    is_flagged = v_flagged,
    auto_submitted_reason = p_auto_submitted_reason
  WHERE id = p_attempt_id
    AND user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quiz attempt not found or forbidden';
  END IF;

  RETURN jsonb_build_object(
    'isFlagged', v_flagged,
    'violationCount', v_count,
    'autoSubmittedReason', p_auto_submitted_reason
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_exam_proctoring(UUID, INT, JSONB, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_exam_proctoring(UUID, INT, JSONB, TEXT) TO authenticated;

-- 3. Update get_test_leaderboard to exclude flagged/disqualified attempts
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
      AND qa.is_flagged = FALSE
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
