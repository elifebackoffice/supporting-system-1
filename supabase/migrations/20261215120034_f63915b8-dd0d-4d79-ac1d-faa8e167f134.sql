CREATE POLICY "Staff can view own profile photos" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'staff-profile-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Staff can upload own profile photos" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'staff-profile-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Staff can update own profile photos" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'staff-profile-images' AND (storage.foldername(name))[1] = auth.uid()::text) WITH CHECK (bucket_id = 'staff-profile-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Staff can delete own profile photos" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'staff-profile-images' AND (storage.foldername(name))[1] = auth.uid()::text);