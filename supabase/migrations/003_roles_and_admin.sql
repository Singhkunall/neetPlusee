-- ============================================================================
-- NEETPulse — User Roles, Plan Tiers, Free Flags & Admin CMS (003_roles_and_admin.sql)
-- ============================================================================

-- 1. ENUMS for Roles & Subscription Tiers
DO $$ BEGIN
  CREATE TYPE user_role_enum AS ENUM ('student', 'admin');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE plan_tier_enum AS ENUM ('free', 'pro', 'ranker');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 2. Extend profiles & chapters
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role user_role_enum NOT NULL DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS plan_tier plan_tier_enum NOT NULL DEFAULT 'free';

ALTER TABLE public.chapters
  ADD COLUMN IF NOT EXISTS is_free BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles (role);

-- 3. Admin check helper (SECURITY DEFINER to avoid RLS recursion on profiles)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- 4. Admin RLS policies for chapters & questions
DROP POLICY IF EXISTS "Admins can manage all chapters" ON public.chapters;
CREATE POLICY "Admins can manage all chapters"
  ON public.chapters FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage all questions" ON public.questions;
CREATE POLICY "Admins can manage all questions"
  ON public.questions FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5. Storage bucket for NCERT diagrams
INSERT INTO storage.buckets (id, name, public)
VALUES ('ncert-diagrams', 'ncert-diagrams', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

DROP POLICY IF EXISTS "Public read access for ncert-diagrams" ON storage.objects;
CREATE POLICY "Public read access for ncert-diagrams"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'ncert-diagrams');

DROP POLICY IF EXISTS "Admins can upload ncert-diagrams" ON storage.objects;
CREATE POLICY "Admins can upload ncert-diagrams"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'ncert-diagrams' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can update ncert-diagrams" ON storage.objects;
CREATE POLICY "Admins can update ncert-diagrams"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'ncert-diagrams' AND public.is_admin())
  WITH CHECK (bucket_id = 'ncert-diagrams' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can delete ncert-diagrams" ON storage.objects;
CREATE POLICY "Admins can delete ncert-diagrams"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'ncert-diagrams' AND public.is_admin());
