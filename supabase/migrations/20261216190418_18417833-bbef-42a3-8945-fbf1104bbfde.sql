CREATE TABLE public.staff_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  skill_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON public.staff_skills TO authenticated;
GRANT ALL ON public.staff_skills TO service_role;
ALTER TABLE public.staff_skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff and authorized administrators can view skills" ON public.staff_skills FOR SELECT TO authenticated USING (
  user_id = auth.uid()
  OR public.has_role(auth.uid(), 'super_admin'::public.app_role)
  OR public.has_permission(auth.uid(), 'staff:view'::public.admin_permission)
  OR public.has_permission(auth.uid(), 'staff:manage'::public.admin_permission)
);
CREATE POLICY "Staff can add their own skills" ON public.staff_skills FOR INSERT TO authenticated WITH CHECK (
  user_id = auth.uid() AND public.has_role(auth.uid(), 'staff'::public.app_role)
);
CREATE POLICY "Staff can remove their own skills" ON public.staff_skills FOR DELETE TO authenticated USING (
  user_id = auth.uid() AND public.has_role(auth.uid(), 'staff'::public.app_role)
);
CREATE UNIQUE INDEX staff_skills_user_normalized_skill_uidx ON public.staff_skills (user_id, lower(btrim(skill_name)));
CREATE TRIGGER staff_skills_set_updated_at BEFORE UPDATE ON public.staff_skills FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE OR REPLACE FUNCTION public.normalize_staff_skill()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.skill_name := btrim(NEW.skill_name);
  IF NEW.skill_name = '' THEN
    RAISE EXCEPTION 'Skill name cannot be empty.';
  END IF;
  IF char_length(NEW.skill_name) > 60 THEN
    RAISE EXCEPTION 'Skill name cannot exceed 60 characters.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER staff_skills_validate_name BEFORE INSERT OR UPDATE OF skill_name ON public.staff_skills FOR EACH ROW EXECUTE FUNCTION public.normalize_staff_skill();
ALTER TABLE public.staff_members ADD COLUMN rank text;
CREATE OR REPLACE FUNCTION public.normalize_staff_rank()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.rank IS NULL THEN
    RETURN NEW;
  END IF;
  NEW.rank := NULLIF(btrim(NEW.rank), '');
  IF NEW.rank IS NOT NULL AND char_length(NEW.rank) > 40 THEN
    RAISE EXCEPTION 'Rank cannot exceed 40 characters.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER staff_members_normalize_rank BEFORE INSERT OR UPDATE OF rank ON public.staff_members FOR EACH ROW EXECUTE FUNCTION public.normalize_staff_rank();