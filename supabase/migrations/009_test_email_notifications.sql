-- ============================================================================
-- 009_test_email_notifications.sql
-- Add syllabus_summary and notified_at to scheduled_tests for Resend announcements
-- ============================================================================

ALTER TABLE public.scheduled_tests
  ADD COLUMN IF NOT EXISTS syllabus_summary TEXT,
  ADD COLUMN IF NOT EXISTS notified_at TIMESTAMPTZ;
