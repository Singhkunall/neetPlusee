-- ============================================================================
-- 011_nta_cbt_analytics.sql
-- Per-question timing storage for NTA CBT Simulator & Time Traps analytics
-- ============================================================================

ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS question_timings JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE OR REPLACE FUNCTION public.record_question_timings(
  p_attempt_id UUID,
  p_question_timings JSONB DEFAULT '{}'::jsonb
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  UPDATE public.quiz_attempts
  SET question_timings = COALESCE(p_question_timings, '{}'::jsonb)
  WHERE id = p_attempt_id
    AND user_id = v_uid;
END;
$$;

REVOKE ALL ON FUNCTION public.record_question_timings(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_question_timings(UUID, JSONB) TO authenticated;
