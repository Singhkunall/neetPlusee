-- ============================================================================
-- 008_multi_chapter_scheduled_tests.sql
-- Allow Admin to schedule a Live Test over multiple selected chapters
-- ============================================================================

ALTER TABLE public.scheduled_tests
  ADD COLUMN IF NOT EXISTS chapter_ids TEXT[] NOT NULL DEFAULT '{}';

-- Replace mode check constraint to allow 'multi_chapter'
ALTER TABLE public.scheduled_tests
  DROP CONSTRAINT IF EXISTS scheduled_tests_mode_check;

ALTER TABLE public.scheduled_tests
  ADD CONSTRAINT scheduled_tests_mode_check
  CHECK (mode IN ('full_mock', 'chapter_quiz', 'multi_chapter'));

-- Update start_scheduled_quiz_attempt to handle 'multi_chapter'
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
  v_q_ids JSONB := '[]'::jsonb;
  v_questions JSONB := '[]'::jsonb;
  v_total INTEGER := 0;
  v_started_at TIMESTAMPTZ := NOW();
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

  -- Multi-chapter custom syllabus test
  IF v_test.mode = 'multi_chapter' THEN
    IF COALESCE(array_length(v_test.chapter_ids, 1), 0) = 0 THEN
      RAISE EXCEPTION 'No chapters configured for this multi-chapter live test';
    END IF;

    SELECT
      COALESCE(jsonb_agg(sub.id::text), '[]'::jsonb),
      COALESCE(jsonb_agg(sub.q_obj), '[]'::jsonb)
    INTO v_q_ids, v_questions
    FROM (
      SELECT
        q.id,
        jsonb_build_object(
          'id', q.external_id,
          'dbId', q.id,
          'chapterId', q.chapter_id,
          'chapterTitle', COALESCE(c.title, q.chapter_id),
          'subject', q.subject,
          'subPart', q.sub_part,
          'year', q.year,
          'topic', q.topic,
          'difficulty', q.difficulty,
          'format', q.format,
          'question', q.question,
          'options', q.options
        ) AS q_obj
      FROM public.questions q
      LEFT JOIN public.chapters c ON c.id = q.chapter_id
      WHERE q.chapter_id = ANY(v_test.chapter_ids)
      ORDER BY RANDOM()
      LIMIT GREATEST(1, LEAST(v_test.question_count, 180))
    ) sub;

    v_total := jsonb_array_length(v_q_ids);
    IF v_total = 0 THEN
      RAISE EXCEPTION 'No questions available for the selected chapters';
    END IF;

    INSERT INTO public.quiz_attempts (
      user_id,
      title,
      mode,
      chapter_id,
      subject,
      scheduled_test_id,
      score,
      max_score,
      correct,
      wrong,
      unattempted,
      total_questions,
      accuracy,
      avg_time_sec,
      question_ids,
      duration_sec,
      started_at,
      submitted_at
    ) VALUES (
      v_uid,
      v_test.title,
      'chapter'::quiz_mode_enum,
      NULL,
      NULL,
      p_scheduled_test_id,
      0,
      v_total * 4,
      0,
      0,
      v_total,
      v_total,
      0,
      0,
      v_q_ids,
      v_test.duration_sec,
      v_started_at,
      NULL
    )
    RETURNING id INTO v_attempt_id;

    RETURN jsonb_build_object(
      'attemptId', v_attempt_id,
      'title', v_test.title,
      'mode', 'chapter',
      'durationSec', v_test.duration_sec,
      'startedAt', v_started_at,
      'totalQuestions', v_total,
      'questions', v_questions
    );
  END IF;

  -- Single-chapter or full-mock delegation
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
