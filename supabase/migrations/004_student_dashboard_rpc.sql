-- ============================================================================
-- NEETPulse — Student Records & Analytics RPC (004_student_dashboard_rpc.sql)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_student_dashboard(p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_total_tests INTEGER := 0;
  v_overall_accuracy INTEGER := 0;
  v_best_mock_score INTEGER := 0;
  v_chapters_completed INTEGER := 0;
  v_total_chapters INTEGER := 0;
  v_active_mistakes INTEGER := 0;
  v_subject_breakdown JSONB := '[]'::jsonb;
  v_score_trend JSONB := '[]'::jsonb;
  v_weak_chapters JSONB := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL OR v_uid <> p_user_id THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- 1. Top KPIs
  SELECT
    COUNT(*)::integer,
    COALESCE(ROUND(AVG(accuracy)), 0)::integer,
    COALESCE(MAX(score) FILTER (WHERE mode = 'full-mock'), 0)::integer
  INTO v_total_tests, v_overall_accuracy, v_best_mock_score
  FROM public.quiz_attempts
  WHERE user_id = p_user_id
    AND submitted_at IS NOT NULL;

  SELECT COUNT(*)::integer INTO v_chapters_completed
  FROM public.user_chapter_progress
  WHERE user_id = p_user_id AND is_completed = TRUE;

  SELECT COUNT(*)::integer INTO v_total_chapters
  FROM public.chapters
  WHERE is_published = TRUE;

  SELECT COUNT(*)::integer INTO v_active_mistakes
  FROM public.mistake_notebook
  WHERE user_id = p_user_id AND is_mastered = FALSE;

  -- 2. Subject Breakdown (Completion % + Avg Quiz Accuracy)
  SELECT COALESCE(jsonb_agg(sub_row ORDER BY sub_order), '[]'::jsonb)
  INTO v_subject_breakdown
  FROM (
    SELECT
      s.subject,
      CASE s.subject
        WHEN 'biology' THEN 1
        WHEN 'chemistry' THEN 2
        ELSE 3
      END AS sub_order,
      jsonb_build_object(
        'subject', s.subject,
        'totalChapters', COUNT(c.id)::integer,
        'completedChapters', COUNT(ucp.chapter_id) FILTER (WHERE ucp.is_completed = TRUE)::integer,
        'completionPct', CASE
          WHEN COUNT(c.id) > 0 THEN
            ROUND((COUNT(ucp.chapter_id) FILTER (WHERE ucp.is_completed = TRUE)::numeric / COUNT(c.id)::numeric) * 100)::integer
          ELSE 0
        END,
        'avgAccuracy', COALESCE((
          SELECT ROUND(AVG(qa.accuracy))::integer
          FROM public.quiz_attempts qa
          WHERE qa.user_id = p_user_id
            AND qa.submitted_at IS NOT NULL
            AND qa.subject = s.subject
        ), COALESCE((
          SELECT ROUND(
            (SUM(ucp2.accuracy_correct)::numeric / NULLIF(SUM(ucp2.accuracy_total), 0)::numeric) * 100
          )::integer
          FROM public.user_chapter_progress ucp2
          JOIN public.chapters c2 ON c2.id = ucp2.chapter_id
          WHERE ucp2.user_id = p_user_id AND c2.subject = s.subject
        ), 0))
      ) AS sub_row
    FROM (VALUES ('biology'::subject_enum), ('chemistry'::subject_enum), ('physics'::subject_enum)) AS s(subject)
    LEFT JOIN public.chapters c ON c.subject = s.subject AND c.is_published = TRUE
    LEFT JOIN public.user_chapter_progress ucp ON ucp.chapter_id = c.id AND ucp.user_id = p_user_id
    GROUP BY s.subject
  ) t;

  -- 3. Score Trend (Last 10 submitted attempts, chronological order)
  SELECT COALESCE(jsonb_agg(trend_obj ORDER BY submitted_at ASC), '[]'::jsonb)
  INTO v_score_trend
  FROM (
    SELECT
      submitted_at,
      jsonb_build_object(
        'id', id,
        'title', title,
        'date', TO_CHAR(submitted_at AT TIME ZONE 'UTC', 'Mon DD'),
        'score', score,
        'maxScore', max_score,
        'scorePct', CASE WHEN max_score > 0 THEN GREATEST(0, ROUND((score::numeric / max_score::numeric) * 100)::integer) ELSE 0 END,
        'accuracyPct', accuracy,
        'mode', mode
      ) AS trend_obj
    FROM public.quiz_attempts
    WHERE user_id = p_user_id
      AND submitted_at IS NOT NULL
    ORDER BY submitted_at DESC
    LIMIT 10
  ) recent;

  -- 4. Weak Chapters Alert (Top 5 where accuracy < 60% or last visited > 7 days ago)
  SELECT COALESCE(jsonb_agg(weak_obj), '[]'::jsonb)
  INTO v_weak_chapters
  FROM (
    SELECT
      jsonb_build_object(
        'chapterId', c.id,
        'slug', c.slug,
        'title', c.title,
        'subject', c.subject,
        'accuracyPct', CASE
          WHEN ucp.accuracy_total > 0 THEN ROUND((ucp.accuracy_correct::numeric / ucp.accuracy_total::numeric) * 100)::integer
          ELSE NULL
        END,
        'lastVisitedAt', ucp.last_visited_at,
        'needsRevision', (ucp.last_visited_at < NOW() - INTERVAL '7 days')
      ) AS weak_obj
    FROM public.user_chapter_progress ucp
    JOIN public.chapters c ON c.id = ucp.chapter_id
    WHERE ucp.user_id = p_user_id
      AND (
        (ucp.accuracy_total > 0 AND (ucp.accuracy_correct::numeric / ucp.accuracy_total::numeric) * 100 < 60)
        OR (ucp.last_visited_at < NOW() - INTERVAL '7 days' AND ucp.is_completed = FALSE)
      )
    ORDER BY
      CASE WHEN ucp.accuracy_total > 0 THEN (ucp.accuracy_correct::numeric / ucp.accuracy_total::numeric) ELSE 1 END ASC,
      ucp.last_visited_at ASC
    LIMIT 5
  ) w;

  RETURN jsonb_build_object(
    'kpis', jsonb_build_object(
      'totalTests', v_total_tests,
      'overallAccuracy', v_overall_accuracy,
      'bestMockScore', v_best_mock_score,
      'chaptersCompleted', v_chapters_completed,
      'totalChapters', v_total_chapters,
      'activeMistakes', v_active_mistakes
    ),
    'subjectBreakdown', v_subject_breakdown,
    'scoreTrend', v_score_trend,
    'weakChapters', v_weak_chapters
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_student_dashboard(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_student_dashboard(UUID) TO authenticated;
