-- ============================================================================
-- NEETPulse — Initial Production Schema (001_initial_schema.sql)
-- ============================================================================

-- 1. ENUMS
CREATE TYPE subject_enum AS ENUM ('biology', 'chemistry', 'physics');
CREATE TYPE subpart_enum AS ENUM (
  'botany',
  'zoology',
  'physical',
  'inorganic',
  'organic',
  'physics-11',
  'physics-12'
);
CREATE TYPE question_source_enum AS ENUM (
  'pyq',
  'quiz',
  'practice_l1',
  'practice_l2',
  'practice_l3'
);
CREATE TYPE question_difficulty_enum AS ENUM ('Easy', 'Medium', 'Hard');
CREATE TYPE question_format_enum AS ENUM (
  'Standard MCQ',
  'Assertion-Reason',
  'Statement I & II',
  'Match the Following',
  'Diagram-Based'
);
CREATE TYPE quiz_mode_enum AS ENUM ('chapter', 'full-mock', 'mistake-reattempt');
CREATE TYPE mistake_source_enum AS ENUM ('pyq', 'quiz', 'practice', 'mock');

-- 2. PROFILES (1:1 with auth.users)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT 'NEET Aspirant',
  student_class TEXT NOT NULL DEFAULT 'Class 11' CHECK (student_class IN ('Class 11', 'Class 12', 'Dropper')),
  target_year TEXT NOT NULL DEFAULT 'NEET 2027' CHECK (target_year IN ('NEET 2027', 'NEET 2028', 'NEET 2029')),
  target_score TEXT NOT NULL DEFAULT '650+' CHECK (target_score IN ('600+', '650+', '700+')),
  focus_subject subject_enum NOT NULL DEFAULT 'biology',
  target_exam_date DATE NOT NULL DEFAULT '2027-05-02',
  theme_preference TEXT NOT NULL DEFAULT 'light' CHECK (theme_preference IN ('light', 'dark')),
  study_streak INTEGER NOT NULL DEFAULT 0 CHECK (study_streak >= 0),
  last_active_date DATE,
  today_questions_solved INTEGER NOT NULL DEFAULT 0 CHECK (today_questions_solved >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create profile when a new user signs up in auth.users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), 'NEET Aspirant')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 3. CHAPTERS (NCERT Syllabus & Content)
CREATE TABLE public.chapters (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  subject subject_enum NOT NULL,
  sub_part subpart_enum NOT NULL,
  class_level TEXT NOT NULL CHECK (class_level IN ('11', '12')),
  unit_number INTEGER NOT NULL CHECK (unit_number > 0),
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  weightage_hint TEXT NOT NULL DEFAULT '',
  estimated_hours NUMERIC(4,1) NOT NULL DEFAULT 3,
  has_full_content BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  notes_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  quick_ref_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  extras_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (subject, slug)
);

CREATE INDEX idx_chapters_subject_class ON public.chapters (subject, class_level);
CREATE INDEX idx_chapters_subpart ON public.chapters (sub_part);

-- 4. QUESTIONS (PYQs, Timed Quiz Pool, Leveled Practice Pool)
CREATE TABLE public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id TEXT NOT NULL UNIQUE,
  chapter_id TEXT NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
  subject subject_enum NOT NULL,
  sub_part subpart_enum NOT NULL,
  source_type question_source_enum NOT NULL,
  year INTEGER,
  topic TEXT NOT NULL,
  difficulty question_difficulty_enum NOT NULL,
  format question_format_enum NOT NULL,
  question TEXT NOT NULL,
  options JSONB NOT NULL CHECK (jsonb_array_length(options) = 4),
  correct_index INTEGER NOT NULL CHECK (correct_index BETWEEN 0 AND 3),
  explanation TEXT NOT NULL,
  ncert_ref TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_questions_chapter_source ON public.questions (chapter_id, source_type);
CREATE INDEX idx_questions_year ON public.questions (year) WHERE year IS NOT NULL;
CREATE INDEX idx_questions_subject_subpart ON public.questions (subject, sub_part);

-- 5. USER CHAPTER PROGRESS
CREATE TABLE public.user_chapter_progress (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  chapter_id TEXT NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  is_revised BOOLEAN NOT NULL DEFAULT FALSE,
  bookmarked_sections TEXT[] NOT NULL DEFAULT '{}',
  accuracy_correct INTEGER NOT NULL DEFAULT 0 CHECK (accuracy_correct >= 0),
  accuracy_total INTEGER NOT NULL DEFAULT 0 CHECK (accuracy_total >= 0),
  last_tab TEXT CHECK (last_tab IN ('study', 'pyqs', 'quiz', 'practice')),
  last_visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, chapter_id)
);

CREATE INDEX idx_progress_user_visited ON public.user_chapter_progress (user_id, last_visited_at DESC);

-- 6. QUIZ ATTEMPTS
CREATE TABLE public.quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  mode quiz_mode_enum NOT NULL,
  chapter_id TEXT REFERENCES public.chapters(id) ON DELETE SET NULL,
  subject subject_enum,
  score INTEGER NOT NULL,
  max_score INTEGER NOT NULL,
  correct INTEGER NOT NULL CHECK (correct >= 0),
  wrong INTEGER NOT NULL CHECK (wrong >= 0),
  unattempted INTEGER NOT NULL CHECK (unattempted >= 0),
  total_questions INTEGER NOT NULL CHECK (total_questions > 0),
  accuracy INTEGER NOT NULL CHECK (accuracy BETWEEN 0 AND 100),
  avg_time_sec INTEGER NOT NULL DEFAULT 0 CHECK (avg_time_sec >= 0),
  subject_breakdown JSONB,
  responses_json JSONB,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_quiz_attempts_user_date ON public.quiz_attempts (user_id, completed_at DESC);

-- 7. MISTAKE NOTEBOOK (with 1d -> 3d -> 7d Spaced Repetition)
CREATE TABLE public.mistake_notebook (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_external_id TEXT NOT NULL,
  chapter_id TEXT NOT NULL,
  chapter_title TEXT NOT NULL,
  subject subject_enum NOT NULL,
  sub_part subpart_enum NOT NULL,
  source mistake_source_enum NOT NULL,
  wrong_count INTEGER NOT NULL DEFAULT 1 CHECK (wrong_count >= 1),
  correct_streak INTEGER NOT NULL DEFAULT 0 CHECK (correct_streak >= 0),
  interval_days INTEGER NOT NULL DEFAULT 1 CHECK (interval_days IN (1, 3, 7)),
  next_review_at DATE NOT NULL DEFAULT CURRENT_DATE,
  is_mastered BOOLEAN NOT NULL DEFAULT FALSE,
  question_snapshot JSONB NOT NULL,
  last_attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, question_external_id)
);

CREATE INDEX idx_mistakes_user_active ON public.mistake_notebook (user_id, is_mastered, next_review_at);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_chapter_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mistake_notebook ENABLE ROW LEVEL SECURITY;

-- Public read-only syllabus & question bank
CREATE POLICY "Chapters are publicly readable"
  ON public.chapters FOR SELECT
  USING (is_published = TRUE);

CREATE POLICY "Questions are publicly readable"
  ON public.questions FOR SELECT
  USING (TRUE);

-- Profiles: users manage only their own row
CREATE POLICY "Users select own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- User Chapter Progress: user-owned CRUD
CREATE POLICY "Users manage own chapter progress"
  ON public.user_chapter_progress FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Quiz Attempts: user-owned CRUD
CREATE POLICY "Users manage own quiz attempts"
  ON public.quiz_attempts FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Mistake Notebook: user-owned CRUD
CREATE POLICY "Users manage own mistakes"
  ON public.mistake_notebook FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
