-- ============================================================================
-- NEETPulse — Server-Side Exam Grading, Anti-Cheat & Review RPCs (002_exam_grading_rpc.sql)
-- ============================================================================

-- 1. Extend quiz_attempts for server-tracked open/submitted lifecycle
ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS duration_sec INTEGER NOT NULL DEFAULT 0 CHECK (duration_sec >= 0),
  ADD COLUMN IF NOT EXISTS question_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS timed_out BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.quiz_attempts
  ALTER COLUMN score SET DEFAULT 0,
  ALTER COLUMN max_score SET DEFAULT 0,
  ALTER COLUMN correct SET DEFAULT 0,
  ALTER COLUMN wrong SET DEFAULT 0,
  ALTER COLUMN unattempted SET DEFAULT 0,
  ALTER COLUMN accuracy SET DEFAULT 0,
  ALTER COLUMN completed_at DROP NOT NULL;

UPDATE public.quiz_attempts
SET submitted_at = completed_at
WHERE submitted_at IS NULL AND completed_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_submitted
  ON public.quiz_attempts (user_id, submitted_at DESC)
  WHERE submitted_at IS NOT NULL;

-- 2. Lock down direct REST access to correct_index / explanation on public.questions
DROP POLICY IF EXISTS "Questions are publicly readable" ON public.questions;
CREATE POLICY "Questions are not directly readable via REST"
  ON public.questions FOR SELECT
  USING (FALSE);

-- 3. Helper: Build review items for a completed attempt
CREATE OR REPLACE FUNCTION public._build_attempt_review_items(
  p_question_ids JSONB,
  p_responses JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_items JSONB := '[]'::jsonb;
  v_idx INTEGER := 0;
  v_qid_text TEXT;
  v_q RECORD;
  v_sel_text TEXT;
  v_sel INTEGER;
BEGIN
  FOR v_qid_text IN SELECT jsonb_array_elements_text(p_question_ids)
  LOOP
    SELECT
      q.id,
      q.external_id,
      q.chapter_id,
      c.title AS chapter_title,
      q.subject,
      q.sub_part,
      q.year,
      q.topic,
      q.difficulty,
      q.format,
      q.question,
      q.options,
      q.correct_index,
      q.explanation,
      q.ncert_ref
    INTO v_q
    FROM public.questions q
    LEFT JOIN public.chapters c ON c.id = q.chapter_id
    WHERE q.id = v_qid_text::uuid;

    IF FOUND THEN
      v_sel_text := p_responses ->> (v_idx::text);
      IF v_sel_text IS NOT NULL AND v_sel_text ~ '^[0-3]$' THEN
        v_sel := v_sel_text::integer;
      ELSE
        v_sel := NULL;
      END IF;

      v_items := v_items || jsonb_build_object(
        'index', v_idx,
        'id', v_q.external_id,
        'dbId', v_q.id,
        'chapterId', v_q.chapter_id,
        'chapterTitle', COALESCE(v_q.chapter_title, v_q.chapter_id),
        'subject', v_q.subject,
        'subPart', v_q.sub_part,
        'year', v_q.year,
        'topic', v_q.topic,
        'difficulty', v_q.difficulty,
        'format', v_q.format,
        'question', v_q.question,
        'options', v_q.options,
        'selectedIndex', v_sel,
        'correctIndex', v_q.correct_index,
        'explanation', v_q.explanation,
        'ncertRef', v_q.ncert_ref
      );
    END IF;

    v_idx := v_idx + 1;
  END LOOP;

  RETURN v_items;
END;
$$;

-- 4. RPC: start_quiz_attempt (returns sanitized questions without correct_index or explanation)
CREATE OR REPLACE FUNCTION public.start_quiz_attempt(
  p_mode quiz_mode_enum,
  p_chapter_id TEXT DEFAULT NULL,
  p_count INTEGER DEFAULT 15,
  p_title TEXT DEFAULT NULL,
  p_subject subject_enum DEFAULT NULL,
  p_year INTEGER DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_q_ids JSONB := '[]'::jsonb;
  v_questions JSONB := '[]'::jsonb;
  v_total INTEGER := 0;
  v_duration INTEGER := 0;
  v_title TEXT;
  v_attempt_id UUID;
  v_started_at TIMESTAMPTZ := NOW();
  v_chapter_title TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_mode = 'chapter' AND p_year IS NOT NULL THEN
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
      WHERE q.year = p_year
      ORDER BY random()
    ) sub;

    v_title := COALESCE(NULLIF(TRIM(p_title), ''), format('NEET %s Year-Wise PYQ Paper', p_year));

  ELSIF p_mode = 'chapter' THEN
    IF p_chapter_id IS NULL THEN
      RAISE EXCEPTION 'chapterId is required for chapter mode';
    END IF;

    SELECT title INTO v_chapter_title FROM public.chapters WHERE id = p_chapter_id;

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
      WHERE q.chapter_id = p_chapter_id
      ORDER BY
        CASE q.source_type
          WHEN 'quiz' THEN 1
          WHEN 'practice_l1' THEN 2
          WHEN 'practice_l2' THEN 3
          WHEN 'practice_l3' THEN 4
          ELSE 5
        END,
        random()
      LIMIT GREATEST(1, LEAST(p_count, 90))
    ) sub;

    v_title := COALESCE(
      NULLIF(TRIM(p_title), ''),
      format('%s — %sQ Timed Quiz', COALESCE(v_chapter_title, p_chapter_id), jsonb_array_length(v_q_ids))
    );

  ELSIF p_mode = 'full-mock' THEN
    -- Sample up to 45 Physics, 45 Chemistry, 45 Botany, 45 Zoology (180 total max)
    SELECT
      COALESCE(jsonb_agg(sub.id::text), '[]'::jsonb),
      COALESCE(jsonb_agg(sub.q_obj), '[]'::jsonb)
    INTO v_q_ids, v_questions
    FROM (
      (
        SELECT q.id, jsonb_build_object(
          'id', q.external_id, 'dbId', q.id, 'chapterId', q.chapter_id,
          'chapterTitle', COALESCE(c.title, q.chapter_id),
          'subject', q.subject, 'subPart', q.sub_part, 'year', q.year,
          'topic', q.topic, 'difficulty', q.difficulty, 'format', q.format,
          'question', q.question, 'options', q.options
        ) AS q_obj
        FROM public.questions q
        LEFT JOIN public.chapters c ON c.id = q.chapter_id
        WHERE q.subject = 'physics'
        ORDER BY random()
        LIMIT 45
      )
      UNION ALL
      (
        SELECT q.id, jsonb_build_object(
          'id', q.external_id, 'dbId', q.id, 'chapterId', q.chapter_id,
          'chapterTitle', COALESCE(c.title, q.chapter_id),
          'subject', q.subject, 'subPart', q.sub_part, 'year', q.year,
          'topic', q.topic, 'difficulty', q.difficulty, 'format', q.format,
          'question', q.question, 'options', q.options
        ) AS q_obj
        FROM public.questions q
        LEFT JOIN public.chapters c ON c.id = q.chapter_id
        WHERE q.subject = 'chemistry'
        ORDER BY random()
        LIMIT 45
      )
      UNION ALL
      (
        SELECT q.id, jsonb_build_object(
          'id', q.external_id, 'dbId', q.id, 'chapterId', q.chapter_id,
          'chapterTitle', COALESCE(c.title, q.chapter_id),
          'subject', q.subject, 'subPart', q.sub_part, 'year', q.year,
          'topic', q.topic, 'difficulty', q.difficulty, 'format', q.format,
          'question', q.question, 'options', q.options
        ) AS q_obj
        FROM public.questions q
        LEFT JOIN public.chapters c ON c.id = q.chapter_id
        WHERE q.sub_part = 'botany'
        ORDER BY random()
        LIMIT 45
      )
      UNION ALL
      (
        SELECT q.id, jsonb_build_object(
          'id', q.external_id, 'dbId', q.id, 'chapterId', q.chapter_id,
          'chapterTitle', COALESCE(c.title, q.chapter_id),
          'subject', q.subject, 'subPart', q.sub_part, 'year', q.year,
          'topic', q.topic, 'difficulty', q.difficulty, 'format', q.format,
          'question', q.question, 'options', q.options
        ) AS q_obj
        FROM public.questions q
        LEFT JOIN public.chapters c ON c.id = q.chapter_id
        WHERE q.sub_part = 'zoology'
        ORDER BY random()
        LIMIT 45
      )
    ) sub;

    v_title := COALESCE(NULLIF(TRIM(p_title), ''), 'Full-Length NEET (UG) Mock Test — 720 Marks');

  ELSIF p_mode = 'mistake-reattempt' THEN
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
      FROM public.mistake_notebook m
      JOIN public.questions q ON q.external_id = m.question_external_id
      LEFT JOIN public.chapters c ON c.id = q.chapter_id
      WHERE m.user_id = v_uid
        AND m.is_mastered = FALSE
        AND (p_subject IS NULL OR m.subject = p_subject)
      ORDER BY m.next_review_at ASC, m.last_attempted_at DESC
      LIMIT GREATEST(1, LEAST(COALESCE(p_count, 45), 90))
    ) sub;

    v_title := COALESCE(
      NULLIF(TRIM(p_title), ''),
      format('Mistake Notebook Review (%s Qs)', jsonb_array_length(v_q_ids))
    );
  END IF;

  v_total := jsonb_array_length(v_q_ids);
  IF v_total = 0 THEN
    RAISE EXCEPTION 'No questions available for this quiz configuration';
  END IF;

  v_duration := CASE
    WHEN p_mode = 'full-mock' AND v_total >= 180 THEN 10800
    ELSE v_total * 60
  END;

  INSERT INTO public.quiz_attempts (
    user_id,
    title,
    mode,
    chapter_id,
    subject,
    score,
    max_score,
    correct,
    wrong,
    unattempted,
    total_questions,
    accuracy,
    duration_sec,
    question_ids,
    started_at,
    submitted_at,
    completed_at
  ) VALUES (
    v_uid,
    v_title,
    p_mode,
    p_chapter_id,
    p_subject,
    0,
    v_total * 4,
    0,
    0,
    v_total,
    v_total,
    0,
    v_duration,
    v_q_ids,
    v_started_at,
    NULL,
    NULL
  )
  RETURNING id INTO v_attempt_id;

  RETURN jsonb_build_object(
    'attemptId', v_attempt_id,
    'title', v_title,
    'mode', p_mode,
    'durationSec', v_duration,
    'startedAt', v_started_at,
    'totalQuestions', v_total,
    'questions', v_questions
  );
END;
$$;

-- 5. RPC: grade_quiz_attempt (atomic SELECT ... FOR UPDATE, grace-window cap, mistake sync)
CREATE OR REPLACE FUNCTION public.grade_quiz_attempt(
  p_attempt_id UUID,
  p_responses JSONB,
  p_avg_time_sec INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_attempt RECORD;
  v_cap_time TIMESTAMPTZ;
  v_effective_submit TIMESTAMPTZ;
  v_timed_out BOOLEAN := FALSE;
  v_idx INTEGER := 0;
  v_qid_text TEXT;
  v_q RECORD;
  v_sel_text TEXT;
  v_sel INTEGER;
  v_correct INTEGER := 0;
  v_wrong INTEGER := 0;
  v_unattempted INTEGER := 0;
  v_score INTEGER := 0;
  v_total INTEGER := 0;
  v_accuracy INTEGER := 0;
  v_sub_bio INTEGER := 0;
  v_sub_chem INTEGER := 0;
  v_sub_phy INTEGER := 0;
  v_sub_breakdown JSONB := NULL;
  v_mistake_source mistake_source_enum;
  v_snapshot JSONB;
  v_existing_streak INTEGER;
  v_new_streak INTEGER;
  v_new_interval INTEGER;
  v_review_items JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT *
  INTO v_attempt
  FROM public.quiz_attempts
  WHERE id = p_attempt_id
  FOR UPDATE;

  IF NOT FOUND OR v_attempt.user_id <> v_uid THEN
    RAISE EXCEPTION 'Attempt not found or forbidden';
  END IF;

  -- Idempotent return if already submitted (protects against double-clicks on slow networks)
  IF v_attempt.submitted_at IS NOT NULL THEN
    v_review_items := public._build_attempt_review_items(
      v_attempt.question_ids,
      COALESCE(v_attempt.responses_json, '{}'::jsonb)
    );
    RETURN jsonb_build_object(
      'alreadySubmitted', TRUE,
      'timedOut', v_attempt.timed_out,
      'attempt', jsonb_build_object(
        'id', v_attempt.id,
        'title', v_attempt.title,
        'mode', v_attempt.mode,
        'chapterId', v_attempt.chapter_id,
        'subject', v_attempt.subject,
        'score', v_attempt.score,
        'maxScore', v_attempt.max_score,
        'correct', v_attempt.correct,
        'wrong', v_attempt.wrong,
        'unattempted', v_attempt.unattempted,
        'totalQuestions', v_attempt.total_questions,
        'accuracy', v_attempt.accuracy,
        'avgTimePerQuestionSec', v_attempt.avg_time_sec,
        'subjectBreakdown', v_attempt.subject_breakdown,
        'completedAt', v_attempt.submitted_at
      ),
      'reviewItems', v_review_items
    );
  END IF;

  -- Server-side timer grace window (duration_sec + 30s network buffer), auto-capped
  v_cap_time := v_attempt.started_at + make_interval(secs => v_attempt.duration_sec + 30);
  v_timed_out := NOW() > v_cap_time;
  v_effective_submit := LEAST(NOW(), v_cap_time);

  v_mistake_source := CASE
    WHEN v_attempt.mode = 'full-mock' THEN 'mock'::mistake_source_enum
    ELSE 'quiz'::mistake_source_enum
  END;

  FOR v_qid_text IN SELECT jsonb_array_elements_text(v_attempt.question_ids)
  LOOP
    SELECT
      q.*,
      COALESCE(c.title, q.chapter_id) AS chapter_title
    INTO v_q
    FROM public.questions q
    LEFT JOIN public.chapters c ON c.id = q.chapter_id
    WHERE q.id = v_qid_text::uuid;

    IF FOUND THEN
      v_total := v_total + 1;
      v_sel_text := p_responses ->> (v_idx::text);
      IF v_sel_text IS NOT NULL AND v_sel_text ~ '^[0-3]$' THEN
        v_sel := v_sel_text::integer;
      ELSE
        v_sel := NULL;
      END IF;

      IF v_sel IS NULL THEN
        v_unattempted := v_unattempted + 1;
      ELSIF v_sel = v_q.correct_index THEN
        v_correct := v_correct + 1;
        IF v_q.subject = 'biology' THEN v_sub_bio := v_sub_bio + 4;
        ELSIF v_q.subject = 'chemistry' THEN v_sub_chem := v_sub_chem + 4;
        ELSIF v_q.subject = 'physics' THEN v_sub_phy := v_sub_phy + 4;
        END IF;

        IF v_attempt.mode = 'mistake-reattempt' THEN
          SELECT correct_streak INTO v_existing_streak
          FROM public.mistake_notebook
          WHERE user_id = v_uid AND question_external_id = v_q.external_id;

          IF FOUND THEN
            v_new_streak := COALESCE(v_existing_streak, 0) + 1;
            v_new_interval := CASE WHEN v_new_streak = 1 THEN 3 ELSE 7 END;
            UPDATE public.mistake_notebook
            SET
              correct_streak = v_new_streak,
              interval_days = v_new_interval,
              next_review_at = CURRENT_DATE + v_new_interval,
              is_mastered = (v_new_streak >= 2),
              last_attempted_at = v_effective_submit
            WHERE user_id = v_uid AND question_external_id = v_q.external_id;
          END IF;
        END IF;
      ELSE
        v_wrong := v_wrong + 1;
        IF v_q.subject = 'biology' THEN v_sub_bio := v_sub_bio - 1;
        ELSIF v_q.subject = 'chemistry' THEN v_sub_chem := v_sub_chem - 1;
        ELSIF v_q.subject = 'physics' THEN v_sub_phy := v_sub_phy - 1;
        END IF;

        v_snapshot := jsonb_build_object(
          'id', v_q.external_id,
          'question', v_q.question,
          'options', v_q.options,
          'correctIndex', v_q.correct_index,
          'explanation', v_q.explanation,
          'ncertRef', v_q.ncert_ref,
          'topic', v_q.topic,
          'difficulty', v_q.difficulty,
          'format', v_q.format,
          'year', v_q.year,
          'subject', v_q.subject,
          'subPart', v_q.sub_part,
          'chapterId', v_q.chapter_id,
          'chapterTitle', v_q.chapter_title
        );

        INSERT INTO public.mistake_notebook (
          user_id,
          question_external_id,
          chapter_id,
          chapter_title,
          subject,
          sub_part,
          source,
          wrong_count,
          correct_streak,
          interval_days,
          next_review_at,
          is_mastered,
          question_snapshot,
          last_attempted_at
        ) VALUES (
          v_uid,
          v_q.external_id,
          v_q.chapter_id,
          v_q.chapter_title,
          v_q.subject,
          v_q.sub_part,
          v_mistake_source,
          1,
          0,
          1,
          CURRENT_DATE + 1,
          FALSE,
          v_snapshot,
          v_effective_submit
        )
        ON CONFLICT (user_id, question_external_id) DO UPDATE SET
          wrong_count = public.mistake_notebook.wrong_count + 1,
          correct_streak = 0,
          interval_days = 1,
          next_review_at = CURRENT_DATE + 1,
          is_mastered = FALSE,
          question_snapshot = EXCLUDED.question_snapshot,
          last_attempted_at = v_effective_submit;
      END IF;
    END IF;

    v_idx := v_idx + 1;
  END LOOP;

  v_score := (v_correct * 4) - v_wrong;
  IF (v_correct + v_wrong) > 0 THEN
    v_accuracy := ROUND((v_correct::numeric / (v_correct + v_wrong)::numeric) * 100)::integer;
  ELSE
    v_accuracy := 0;
  END IF;

  IF v_attempt.mode = 'full-mock' THEN
    v_sub_breakdown := jsonb_build_object(
      'biology', v_sub_bio,
      'chemistry', v_sub_chem,
      'physics', v_sub_phy
    );
  END IF;

  UPDATE public.quiz_attempts
  SET
    score = v_score,
    max_score = v_total * 4,
    correct = v_correct,
    wrong = v_wrong,
    unattempted = v_unattempted,
    total_questions = GREATEST(v_total, 1),
    accuracy = v_accuracy,
    avg_time_sec = GREATEST(0, COALESCE(p_avg_time_sec, 0)),
    subject_breakdown = v_sub_breakdown,
    responses_json = COALESCE(p_responses, '{}'::jsonb),
    submitted_at = v_effective_submit,
    completed_at = v_effective_submit,
    timed_out = v_timed_out
  WHERE id = p_attempt_id;

  -- Sync chapter accuracy for chapter-mode quizzes
  IF v_attempt.mode = 'chapter' AND v_attempt.chapter_id IS NOT NULL AND v_total > 0 THEN
    INSERT INTO public.user_chapter_progress (
      user_id,
      chapter_id,
      accuracy_correct,
      accuracy_total,
      last_tab,
      last_visited_at
    ) VALUES (
      v_uid,
      v_attempt.chapter_id,
      v_correct,
      v_total,
      'quiz',
      v_effective_submit
    )
    ON CONFLICT (user_id, chapter_id) DO UPDATE SET
      accuracy_correct = public.user_chapter_progress.accuracy_correct + v_correct,
      accuracy_total = public.user_chapter_progress.accuracy_total + v_total,
      last_tab = 'quiz',
      last_visited_at = v_effective_submit;
  END IF;

  v_review_items := public._build_attempt_review_items(
    v_attempt.question_ids,
    COALESCE(p_responses, '{}'::jsonb)
  );

  RETURN jsonb_build_object(
    'alreadySubmitted', FALSE,
    'timedOut', v_timed_out,
    'attempt', jsonb_build_object(
      'id', v_attempt.id,
      'title', v_attempt.title,
      'mode', v_attempt.mode,
      'chapterId', v_attempt.chapter_id,
      'subject', v_attempt.subject,
      'score', v_score,
      'maxScore', v_total * 4,
      'correct', v_correct,
      'wrong', v_wrong,
      'unattempted', v_unattempted,
      'totalQuestions', GREATEST(v_total, 1),
      'accuracy', v_accuracy,
      'avgTimePerQuestionSec', GREATEST(0, COALESCE(p_avg_time_sec, 0)),
      'subjectBreakdown', v_sub_breakdown,
      'completedAt', v_effective_submit
    ),
    'reviewItems', v_review_items
  );
END;
$$;

-- 6. RPC: get_attempt_review (returns full solutions only after submitted_at IS NOT NULL)
CREATE OR REPLACE FUNCTION public.get_attempt_review(p_attempt_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_attempt RECORD;
  v_review_items JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT *
  INTO v_attempt
  FROM public.quiz_attempts
  WHERE id = p_attempt_id
    AND user_id = v_uid
    AND submitted_at IS NOT NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Completed attempt not found';
  END IF;

  v_review_items := public._build_attempt_review_items(
    v_attempt.question_ids,
    COALESCE(v_attempt.responses_json, '{}'::jsonb)
  );

  RETURN jsonb_build_object(
    'timedOut', v_attempt.timed_out,
    'attempt', jsonb_build_object(
      'id', v_attempt.id,
      'title', v_attempt.title,
      'mode', v_attempt.mode,
      'chapterId', v_attempt.chapter_id,
      'subject', v_attempt.subject,
      'score', v_attempt.score,
      'maxScore', v_attempt.max_score,
      'correct', v_attempt.correct,
      'wrong', v_attempt.wrong,
      'unattempted', v_attempt.unattempted,
      'totalQuestions', v_attempt.total_questions,
      'accuracy', v_attempt.accuracy,
      'avgTimePerQuestionSec', v_attempt.avg_time_sec,
      'subjectBreakdown', v_attempt.subject_breakdown,
      'completedAt', v_attempt.submitted_at
    ),
    'reviewItems', v_review_items
  );
END;
$$;

-- 7. Restrict RPC execution to authenticated users only
REVOKE EXECUTE ON FUNCTION public._build_attempt_review_items(JSONB, JSONB) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.start_quiz_attempt(quiz_mode_enum, TEXT, INTEGER, TEXT, subject_enum, INTEGER) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.grade_quiz_attempt(UUID, JSONB, INTEGER) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_attempt_review(UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.start_quiz_attempt(quiz_mode_enum, TEXT, INTEGER, TEXT, subject_enum, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.grade_quiz_attempt(UUID, JSONB, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_attempt_review(UUID) TO authenticated;
