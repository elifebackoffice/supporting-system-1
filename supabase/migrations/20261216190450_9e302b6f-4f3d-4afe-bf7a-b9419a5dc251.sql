DROP POLICY "Staff and authorized administrators can view skills" ON public.staff_skills;
CREATE POLICY "Staff and authorized administrators can view skills" ON public.staff_skills FOR SELECT TO authenticated USING (
  user_id = (SELECT auth.uid())
  OR public.has_role((SELECT auth.uid()), 'super_admin'::public.app_role)
  OR public.has_permission((SELECT auth.uid()), 'staff:view'::public.admin_permission)
  OR public.has_permission((SELECT auth.uid()), 'staff:manage'::public.admin_permission)
);
DROP POLICY "Staff can add their own skills" ON public.staff_skills;
CREATE POLICY "Staff can add their own skills" ON public.staff_skills FOR INSERT TO authenticated WITH CHECK (
  user_id = (SELECT auth.uid()) AND public.has_role((SELECT auth.uid()), 'staff'::public.app_role)
);
DROP POLICY "Staff can remove their own skills" ON public.staff_skills;
CREATE POLICY "Staff can remove their own skills" ON public.staff_skills FOR DELETE TO authenticated USING (
  user_id = (SELECT auth.uid()) AND public.has_role((SELECT auth.uid()), 'staff'::public.app_role)
);