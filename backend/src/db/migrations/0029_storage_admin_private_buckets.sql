-- Private artwork-videos and artwork-documents admin policies now use
-- public.current_user_is_admin() (user_roles), matching Express requireAdmin.
-- Forward-only. Does not edit 0000–0028.
-- Does not change public SELECT on artwork-images.
-- Does not grant anon access to private buckets.
-- Does not write Auth JWT claims.
--> statement-breakpoint
DROP POLICY IF EXISTS "Admins can upload private artwork media" ON storage.objects;
--> statement-breakpoint
CREATE POLICY "Admins can upload private artwork media"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  (bucket_id = ANY (ARRAY['artwork-videos'::text, 'artwork-documents'::text]))
  AND public.current_user_is_admin()
);
--> statement-breakpoint
DROP POLICY IF EXISTS "Admins can update private artwork media" ON storage.objects;
--> statement-breakpoint
CREATE POLICY "Admins can update private artwork media"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  (bucket_id = ANY (ARRAY['artwork-videos'::text, 'artwork-documents'::text]))
  AND public.current_user_is_admin()
)
WITH CHECK (
  (bucket_id = ANY (ARRAY['artwork-videos'::text, 'artwork-documents'::text]))
  AND public.current_user_is_admin()
);
--> statement-breakpoint
DROP POLICY IF EXISTS "Admins can delete private artwork media" ON storage.objects;
--> statement-breakpoint
CREATE POLICY "Admins can delete private artwork media"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  (bucket_id = ANY (ARRAY['artwork-videos'::text, 'artwork-documents'::text]))
  AND public.current_user_is_admin()
);
--> statement-breakpoint
DROP POLICY IF EXISTS "Admins can update artwork media" ON storage.objects;
--> statement-breakpoint
DROP POLICY IF EXISTS "Admins can update artwork images" ON storage.objects;
--> statement-breakpoint
CREATE POLICY "Admins can update artwork images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'artwork-images'
  AND public.current_user_is_admin()
)
WITH CHECK (
  bucket_id = 'artwork-images'
  AND public.current_user_is_admin()
);
--> statement-breakpoint
DROP POLICY IF EXISTS "Admins can delete artwork media" ON storage.objects;
