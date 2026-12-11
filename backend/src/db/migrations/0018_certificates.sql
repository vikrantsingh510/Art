-- Production Certificate of Authenticity registry.
-- Forward-only. Does not edit 0000–0017. Does not seed certificates.
-- Artwork deletion is restricted so authenticity history is retained.
--> statement-breakpoint
CREATE TABLE "certificates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "public_number" varchar(40) NOT NULL,
  "artwork_id" uuid NOT NULL,
  "status" varchar(20) DEFAULT 'issued' NOT NULL,
  "fingerprint_sha256" varchar(64) NOT NULL,
  "fingerprint_payload" jsonb NOT NULL,
  "image_sha256" varchar(64) NOT NULL,
  "issued_at" timestamptz NOT NULL,
  "issued_by_user_id" uuid,
  "revoked_at" timestamptz,
  "revoked_by_user_id" uuid,
  "revocation_reason" text,
  "reissued_from_certificate_id" uuid,
  "document_status" varchar(20) DEFAULT 'pending' NOT NULL,
  "document_bucket" varchar(64),
  "document_storage_path" text,
  "document_error" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "certificates_status_allowed" CHECK ("status" IN ('issued', 'revoked')),
  CONSTRAINT "certificates_document_status_allowed" CHECK ("document_status" IN ('pending', 'ready', 'failed')),
  CONSTRAINT "certificates_fingerprint_sha256_hex" CHECK ("fingerprint_sha256" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "certificates_image_sha256_hex" CHECK ("image_sha256" ~ '^[0-9a-f]{64}$')
);
--> statement-breakpoint
CREATE UNIQUE INDEX "certificates_public_number_unique" ON "certificates" ("public_number");
--> statement-breakpoint
CREATE UNIQUE INDEX "certificates_one_issued_per_artwork" ON "certificates" ("artwork_id") WHERE "status" = 'issued';
--> statement-breakpoint
CREATE INDEX "certificates_artwork_id_idx" ON "certificates" ("artwork_id");
--> statement-breakpoint
CREATE INDEX "certificates_status_idx" ON "certificates" ("status");
--> statement-breakpoint
ALTER TABLE "certificates"
  ADD CONSTRAINT "certificates_artwork_id_artworks_id_fk"
  FOREIGN KEY ("artwork_id") REFERENCES "public"."artworks"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "certificates"
  ADD CONSTRAINT "certificates_issued_by_user_id_profiles_id_fk"
  FOREIGN KEY ("issued_by_user_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "certificates"
  ADD CONSTRAINT "certificates_revoked_by_user_id_profiles_id_fk"
  FOREIGN KEY ("revoked_by_user_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "certificates"
  ADD CONSTRAINT "certificates_reissued_from_certificate_id_fk"
  FOREIGN KEY ("reissued_from_certificate_id") REFERENCES "public"."certificates"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE TABLE "certificate_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "certificate_id" uuid NOT NULL,
  "event_type" varchar(40) NOT NULL,
  "actor_user_id" uuid,
  "metadata" jsonb,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "certificate_events_type_allowed" CHECK (
    "event_type" IN (
      'issued',
      'revoked',
      'reissued',
      'document_generated',
      'document_failed',
      'document_retried'
    )
  )
);
--> statement-breakpoint
CREATE INDEX "certificate_events_certificate_id_idx" ON "certificate_events" ("certificate_id");
--> statement-breakpoint
CREATE INDEX "certificate_events_created_at_idx" ON "certificate_events" ("created_at");
--> statement-breakpoint
ALTER TABLE "certificate_events"
  ADD CONSTRAINT "certificate_events_certificate_id_fk"
  FOREIGN KEY ("certificate_id") REFERENCES "public"."certificates"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "certificate_events"
  ADD CONSTRAINT "certificate_events_actor_user_id_profiles_id_fk"
  FOREIGN KEY ("actor_user_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE TABLE "certificate_verify_attempts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "client_key" varchar(64) NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "certificate_verify_attempts_client_created_idx"
  ON "certificate_verify_attempts" ("client_key", "created_at");
--> statement-breakpoint
REVOKE ALL ON TABLE "certificates" FROM PUBLIC, anon, authenticated, service_role, maison_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "certificates" TO maison_app;
--> statement-breakpoint
ALTER TABLE "certificates" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_select_certificates ON "certificates";
--> statement-breakpoint
CREATE POLICY maison_app_select_certificates ON "certificates" FOR SELECT TO maison_app USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_insert_certificates ON "certificates";
--> statement-breakpoint
CREATE POLICY maison_app_insert_certificates ON "certificates" FOR INSERT TO maison_app WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_update_certificates ON "certificates";
--> statement-breakpoint
CREATE POLICY maison_app_update_certificates ON "certificates" FOR UPDATE TO maison_app USING (true) WITH CHECK (true);
--> statement-breakpoint
REVOKE ALL ON TABLE "certificate_events" FROM PUBLIC, anon, authenticated, service_role, maison_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "certificate_events" TO maison_app;
--> statement-breakpoint
ALTER TABLE "certificate_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_select_certificate_events ON "certificate_events";
--> statement-breakpoint
CREATE POLICY maison_app_select_certificate_events ON "certificate_events" FOR SELECT TO maison_app USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_insert_certificate_events ON "certificate_events";
--> statement-breakpoint
CREATE POLICY maison_app_insert_certificate_events ON "certificate_events" FOR INSERT TO maison_app WITH CHECK (true);
--> statement-breakpoint
REVOKE ALL ON TABLE "certificate_verify_attempts" FROM PUBLIC, anon, authenticated, service_role, maison_app;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE "certificate_verify_attempts" TO maison_app;
--> statement-breakpoint
ALTER TABLE "certificate_verify_attempts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_select_certificate_verify_attempts ON "certificate_verify_attempts";
--> statement-breakpoint
CREATE POLICY maison_app_select_certificate_verify_attempts ON "certificate_verify_attempts" FOR SELECT TO maison_app USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_insert_certificate_verify_attempts ON "certificate_verify_attempts";
--> statement-breakpoint
CREATE POLICY maison_app_insert_certificate_verify_attempts ON "certificate_verify_attempts" FOR INSERT TO maison_app WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_delete_certificate_verify_attempts ON "certificate_verify_attempts";
--> statement-breakpoint
CREATE POLICY maison_app_delete_certificate_verify_attempts ON "certificate_verify_attempts" FOR DELETE TO maison_app USING (true);
