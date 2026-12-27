-- ============================================================================
-- 012_error_autopsy.sql
-- Root-Cause Error Autopsy tagging on quiz_attempts and mistake_notebook
-- ============================================================================

ALTER TABLE public.quiz_attempts
  ADD COLUMN IF NOT EXISTS error_tags JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.mistake_notebook
  ADD COLUMN IF NOT EXISTS last_error_tag TEXT;

-- Secure RPC so students can ONLY update error_tags on their own attempts
-- (cannot tamper with score, is_flagged, or violation_count).
CREATE OR REPLACE FUNCTION public.set_attempt_error_tag(
  p_attempt_id UUID,
  p_question_id TEXT,
  p_tag TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_updated_tags JSONB;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF p_tag NOT IN (
    'silly_mistake',
    'conceptual_gap',
    'formula_forgotten',
    'misread_question',
    'time_pressure'
  ) THEN
    RAISE EXCEPTION 'Invalid error tag';
  END IF;

  UPDATE public.quiz_attempts
  SET error_tags = COALESCE(error_tags, '{}'::jsonb) || jsonb_build_object(p_question_id, p_tag)
  WHERE id = p_attempt_id
    AND user_id = v_uid
  RETURNING error_tags INTO v_updated_tags;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quiz attempt not found or forbidden';
  END IF;

  UPDATE public.mistake_notebook
  SET last_error_tag = p_tag
  WHERE user_id = v_uid
    AND question_external_id = p_question_id;

  RETURN COALESCE(v_updated_tags, '{}'::jsonb);
END;
$$;

REVOKE ALL ON FUNCTION public.set_attempt_error_tag(UUID, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_attempt_error_tag(UUID, TEXT, TEXT) TO authenticated;
