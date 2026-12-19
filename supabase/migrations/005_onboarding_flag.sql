-- ============================================================================
-- NEETPulse — Onboarding Flag & Flexible Target Score (005_onboarding_flag.sql)
-- ============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE;

-- Allow flexible target scores (e.g., 600+, 650+, 680+, or slider values 500–720)
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_target_score_check;

-- Mark pre-existing profiles as onboarding_completed = TRUE so existing accounts aren't blocked
UPDATE public.profiles
SET onboarding_completed = TRUE
WHERE onboarding_completed = FALSE;
