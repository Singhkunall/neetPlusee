-- 006_daily_revision_and_streak.sql
-- Daily Study Streak (IST), Spaced Chapter Revision Queue, and 10-Q Mistake Drill support

-- 1. Add streak columns to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS current_streak INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS longest_streak INT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_study_date DATE;

-- 2. Add last_revised_at to user_chapter_progress
ALTER TABLE public.user_chapter_progress
  ADD COLUMN IF NOT EXISTS last_revised_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_progress_user_revised
  ON public.user_chapter_progress (user_id, last_revised_at ASC);

-- 3. Timezone-safe (IST / Asia/Kolkata) streak updater
CREATE OR REPLACE FUNCTION public.record_study_activity(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;
  v_current INT := 0;
  v_longest INT := 0;
  v_last DATE;
  v_new_streak INT := 1;
  v_new_longest INT := 1;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN jsonb_build_object('currentStreak', 0, 'longestStreak', 0, 'studiedToday', FALSE);
  END IF;

  SELECT current_streak, longest_streak, last_study_date
  INTO v_current, v_longest, v_last
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('currentStreak', 0, 'longestStreak', 0, 'studiedToday', FALSE);
  END IF;

  IF v_last = v_today THEN
    RETURN jsonb_build_object(
      'currentStreak', COALESCE(v_current, 0),
      'longestStreak', COALESCE(v_longest, 0),
      'studiedToday', TRUE
    );
  END IF;

  IF v_last = (v_today - 1) THEN
    v_new_streak := COALESCE(v_current, 0) + 1;
  ELSE
    v_new_streak := 1;
  END IF;

  v_new_longest := GREATEST(COALESCE(v_longest, 0), v_new_streak);

  UPDATE public.profiles
  SET
    current_streak = v_new_streak,
    longest_streak = v_new_longest,
    last_study_date = v_today,
    updated_at = NOW()
  WHERE id = p_user_id;

  RETURN jsonb_build_object(
    'currentStreak', v_new_streak,
    'longestStreak', v_new_longest,
    'studiedToday', TRUE
  );
END;
$$;

-- 4. Automatically record daily study activity whenever a quiz attempt is submitted
CREATE OR REPLACE FUNCTION public._trg_record_quiz_streak()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.submitted_at IS NOT NULL AND OLD.submitted_at IS NULL THEN
    PERFORM public.record_study_activity(NEW.user_id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_quiz_attempt_streak ON public.quiz_attempts;
CREATE TRIGGER trg_quiz_attempt_streak
  AFTER UPDATE OF submitted_at ON public.quiz_attempts
  FOR EACH ROW
  EXECUTE FUNCTION public._trg_record_quiz_streak();

-- 5. Daily Revision Queue & Streak Summary RPC
CREATE OR REPLACE FUNCTION public.get_daily_revision_queue(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_today DATE := (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE;
  v_current INT := 0;
  v_longest INT := 0;
  v_last DATE;
  v_studied_today BOOLEAN := FALSE;
  v_display_streak INT := 0;
  v_due_chapters JSONB := '[]'::jsonb;
  v_unmastered_count INT := 0;
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT current_streak, longest_streak, last_study_date
  INTO v_current, v_longest, v_last
  FROM public.profiles
  WHERE id = p_user_id;

  v_studied_today := (v_last = v_today);
  v_display_streak := CASE
    WHEN v_last IS NOT NULL AND v_last >= (v_today - 1) THEN COALESCE(v_current, 0)
    ELSE 0
  END;

  SELECT COALESCE(jsonb_agg(sub.row_obj), '[]'::jsonb)
  INTO v_due_chapters
  FROM (
    SELECT
      jsonb_build_object(
        'chapterId', c.id,
        'slug', c.slug,
        'title', c.title,
        'subject', c.subject,
        'avgAccuracy', CASE
          WHEN p.accuracy_total > 0 THEN ROUND((p.accuracy_correct::NUMERIC / p.accuracy_total) * 100)::INT
          ELSE NULL
        END,
        'daysSinceRevised', GREATEST(
          0,
          EXTRACT(DAY FROM (NOW() - COALESCE(p.last_revised_at, p.last_visited_at, NOW())))::INT
        )
      ) AS row_obj
    FROM public.user_chapter_progress p
    JOIN public.chapters c ON c.id = p.chapter_id
    WHERE p.user_id = p_user_id
      AND (
        COALESCE(p.last_revised_at, p.last_visited_at) < NOW() - INTERVAL '7 days'
        OR (p.accuracy_total > 0 AND ROUND((p.accuracy_correct::NUMERIC / p.accuracy_total) * 100) < 60)
      )
    ORDER BY
      CASE WHEN p.accuracy_total > 0 THEN (p.accuracy_correct::NUMERIC / p.accuracy_total) ELSE 1.0 END ASC,
      COALESCE(p.last_revised_at, p.last_visited_at) ASC
    LIMIT 5
  ) sub;

  SELECT COUNT(*)::INT
  INTO v_unmastered_count
  FROM public.mistake_notebook
  WHERE user_id = p_user_id
    AND is_mastered = FALSE;

  RETURN jsonb_build_object(
    'streak', jsonb_build_object(
      'currentStreak', v_display_streak,
      'longestStreak', COALESCE(v_longest, 0),
      'studiedToday', v_studied_today
    ),
    'dueChapters', v_due_chapters,
    'mistakeDrill', jsonb_build_object(
      'unmasteredCount', v_unmastered_count,
      'drillSize', LEAST(v_unmastered_count, 10)
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_study_activity(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_daily_revision_queue(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_study_activity(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_daily_revision_queue(UUID) TO authenticated;
