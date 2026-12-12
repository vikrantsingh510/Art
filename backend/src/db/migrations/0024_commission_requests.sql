-- Commission an Artist: persistent briefs for guest and signed-in collectors.
-- Forward-only. Does not edit 0000–0023. Does not store payment details.
--> statement-breakpoint
CREATE TYPE "commission_request_status" AS ENUM (
  'submitted',
  'under_review',
  'awaiting_customer',
  'approved',
  'declined',
  'completed'
);
--> statement-breakpoint
CREATE TABLE "commission_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "reference" varchar(32) NOT NULL,
  "status" "commission_request_status" DEFAULT 'submitted' NOT NULL,
  "artist_id" uuid NOT NULL,
  "artform_id" uuid NOT NULL,
  "customer_user_id" uuid,
  "customer_name" varchar(150) NOT NULL,
  "customer_email" varchar(255) NOT NULL,
  "customer_phone" varchar(40) NOT NULL,
  "original_description" text NOT NULL,
  "brief" text NOT NULL,
  "preferred_colours" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "requested_size" varchar(32) NOT NULL,
  "display_location" varchar(32) NOT NULL,
  "occasion" varchar(200),
  "additional_notes" text,
  "admin_notes" text,
  "quoted_price_paise" bigint,
  "estimated_timeline" varchar(160),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "commission_requests_quoted_price_non_negative"
    CHECK ("quoted_price_paise" IS NULL OR "quoted_price_paise" >= 0),
  CONSTRAINT "commission_requests_name_present"
    CHECK (char_length(trim("customer_name")) >= 1),
  CONSTRAINT "commission_requests_description_present"
    CHECK (char_length(trim("original_description")) >= 1)
);
--> statement-breakpoint
ALTER TABLE "commission_requests"
  ADD CONSTRAINT "commission_requests_artist_id_artists_id_fk"
  FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "commission_requests"
  ADD CONSTRAINT "commission_requests_artform_id_artforms_id_fk"
  FOREIGN KEY ("artform_id") REFERENCES "public"."artforms"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "commission_requests"
  ADD CONSTRAINT "commission_requests_customer_user_id_profiles_id_fk"
  FOREIGN KEY ("customer_user_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "commission_requests_reference_unique"
  ON "commission_requests" ("reference");
--> statement-breakpoint
CREATE INDEX "commission_requests_status_created_at_idx"
  ON "commission_requests" ("status", "created_at");
--> statement-breakpoint
CREATE INDEX "commission_requests_artist_id_idx"
  ON "commission_requests" ("artist_id");
--> statement-breakpoint
CREATE INDEX "commission_requests_customer_email_idx"
  ON "commission_requests" ("customer_email");
--> statement-breakpoint
CREATE INDEX "commission_requests_customer_user_id_idx"
  ON "commission_requests" ("customer_user_id");
--> statement-breakpoint
GRANT USAGE ON TYPE "public"."commission_request_status" TO maison_app;
--> statement-breakpoint
REVOKE ALL ON TABLE "commission_requests" FROM PUBLIC, anon, authenticated, service_role, maison_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "commission_requests" TO maison_app;
--> statement-breakpoint
ALTER TABLE "commission_requests" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_select_commission_requests ON "commission_requests";
--> statement-breakpoint
CREATE POLICY maison_app_select_commission_requests ON "commission_requests" FOR SELECT TO maison_app USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_insert_commission_requests ON "commission_requests";
--> statement-breakpoint
CREATE POLICY maison_app_insert_commission_requests ON "commission_requests" FOR INSERT TO maison_app WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_update_commission_requests ON "commission_requests";
--> statement-breakpoint
CREATE POLICY maison_app_update_commission_requests ON "commission_requests" FOR UPDATE TO maison_app USING (true) WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_delete_commission_requests ON "commission_requests";
--> statement-breakpoint
CREATE POLICY maison_app_delete_commission_requests ON "commission_requests" FOR DELETE TO maison_app USING (true);
