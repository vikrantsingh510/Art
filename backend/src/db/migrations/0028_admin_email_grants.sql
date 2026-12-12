-- Gmail administrator grants. Forward-only. Does not edit 0000–0027.
-- Does not GRANT INSERT/UPDATE/DELETE on user_roles to maison_app.
-- Does not add an email column to profiles.
-- Admin role writes go through SECURITY DEFINER functions only.
--> statement-breakpoint
CREATE TABLE "admin_email_grants" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "email" varchar(255) NOT NULL,
  "granted_by" uuid,
  "activated_user_id" uuid,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "activated_at" timestamptz
);
--> statement-breakpoint
ALTER TABLE "admin_email_grants"
  ADD CONSTRAINT "admin_email_grants_granted_by_profiles_id_fk"
  FOREIGN KEY ("granted_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "admin_email_grants"
  ADD CONSTRAINT "admin_email_grants_activated_user_id_profiles_id_fk"
  FOREIGN KEY ("activated_user_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "admin_email_grants_email_unique" ON "admin_email_grants" ("email");
--> statement-breakpoint
CREATE INDEX "admin_email_grants_activated_user_id_idx" ON "admin_email_grants" ("activated_user_id");
--> statement-breakpoint
CREATE INDEX "admin_email_grants_granted_by_idx" ON "admin_email_grants" ("granted_by");
--> statement-breakpoint
COMMENT ON TABLE "admin_email_grants" IS
  'Normalized Gmail allowlist for console administrators. Activation binds Auth UUID after verified Google sign-in.';
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.provision_admin_role(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'provision_admin_role requires a profile UUID'
      USING ERRCODE = 'not_null_violation';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = p_user_id
  ) THEN
    RAISE EXCEPTION 'provision_admin_role: profile % does not exist', p_user_id
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (p_user_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;
END;
$$;
--> statement-breakpoint
COMMENT ON FUNCTION public.provision_admin_role(uuid) IS
  'Express-only helper. Inserts only the admin role for an existing profile. Must not remove customer. EXECUTE granted only to maison_app.';
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.provision_admin_role(uuid) FROM PUBLIC, anon, authenticated, service_role;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.provision_admin_role(uuid) TO maison_app;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.revoke_admin_role(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  admin_count integer;
  target_is_admin boolean;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'revoke_admin_role requires a profile UUID'
      USING ERRCODE = 'not_null_violation';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('art_nzuri.revoke_admin_role'));

  PERFORM 1
  FROM public.user_roles
  WHERE role = 'admin'
  FOR UPDATE;

  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = p_user_id
      AND role = 'admin'
  ) INTO target_is_admin;

  SELECT COUNT(*)::integer
  INTO admin_count
  FROM public.user_roles
  WHERE role = 'admin';

  IF target_is_admin AND admin_count <= 1 THEN
    RAISE EXCEPTION 'Cannot revoke the last administrator'
      USING ERRCODE = 'P0001';
  END IF;

  DELETE FROM public.user_roles
  WHERE user_id = p_user_id
    AND role = 'admin';
END;
$$;
--> statement-breakpoint
COMMENT ON FUNCTION public.revoke_admin_role(uuid) IS
  'Express-only helper. Deletes only the admin role. Serializes concurrent revokes and refuses to remove the last administrator. EXECUTE granted only to maison_app.';
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.revoke_admin_role(uuid) FROM PUBLIC, anon, authenticated, service_role;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.revoke_admin_role(uuid) TO maison_app;
--> statement-breakpoint
REVOKE ALL ON TABLE "admin_email_grants" FROM PUBLIC, anon, authenticated, service_role, maison_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "admin_email_grants" TO maison_app;
--> statement-breakpoint
ALTER TABLE "admin_email_grants" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_select_admin_email_grants ON "admin_email_grants";
--> statement-breakpoint
CREATE POLICY maison_app_select_admin_email_grants ON "admin_email_grants" FOR SELECT TO maison_app USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_insert_admin_email_grants ON "admin_email_grants";
--> statement-breakpoint
CREATE POLICY maison_app_insert_admin_email_grants ON "admin_email_grants" FOR INSERT TO maison_app WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_update_admin_email_grants ON "admin_email_grants";
--> statement-breakpoint
CREATE POLICY maison_app_update_admin_email_grants ON "admin_email_grants" FOR UPDATE TO maison_app USING (true) WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_delete_admin_email_grants ON "admin_email_grants";
--> statement-breakpoint
CREATE POLICY maison_app_delete_admin_email_grants ON "admin_email_grants" FOR DELETE TO maison_app USING (true);
