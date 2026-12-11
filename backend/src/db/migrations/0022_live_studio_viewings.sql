-- Live Studio Viewing: resources, weekly hours, exceptions, bookings,
-- artwork links, and append-only history. Forward-only. Does not edit 0000–0021.
-- Does not seed hosts. Pending reservations have no automatic expiry.
--> statement-breakpoint
CREATE TYPE "viewing_resource_type" AS ENUM ('curator', 'artist', 'location');
--> statement-breakpoint
CREATE TYPE "viewing_mode" AS ENUM ('curator_video', 'artist_studio', 'in_person');
--> statement-breakpoint
CREATE TYPE "viewing_booking_status" AS ENUM (
  'pending_approval',
  'approved',
  'confirmed',
  'rejected',
  'cancelled',
  'rescheduled',
  'completed',
  'calendar_failed'
);
--> statement-breakpoint
CREATE TYPE "viewing_exception_type" AS ENUM ('holiday', 'blocked', 'unavailability');
--> statement-breakpoint
CREATE TABLE "viewing_resources" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "display_name" varchar(150) NOT NULL,
  "resource_type" "viewing_resource_type" NOT NULL,
  "artist_id" uuid,
  "is_active" boolean DEFAULT true NOT NULL,
  "supported_modes" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "timezone" varchar(64) DEFAULT 'Asia/Kolkata' NOT NULL,
  "buffer_minutes" integer DEFAULT 0 NOT NULL,
  "location_label" varchar(255),
  "host_email" varchar(255),
  "google_calendar_id" varchar(255) DEFAULT 'primary' NOT NULL,
  "google_refresh_token" text,
  "google_access_token" text,
  "google_token_expires_at" timestamptz,
  "google_connected_email" varchar(255),
  "google_connected_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "viewing_resources_buffer_non_negative" CHECK ("buffer_minutes" >= 0 AND "buffer_minutes" <= 120),
  CONSTRAINT "viewing_resources_name_present" CHECK (char_length(trim("display_name")) >= 1)
);
--> statement-breakpoint
ALTER TABLE "viewing_resources"
  ADD CONSTRAINT "viewing_resources_artist_id_artists_id_fk"
  FOREIGN KEY ("artist_id") REFERENCES "public"."artists"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "viewing_resources_type_active_idx" ON "viewing_resources" ("resource_type", "is_active");
--> statement-breakpoint
CREATE INDEX "viewing_resources_artist_id_idx" ON "viewing_resources" ("artist_id");
--> statement-breakpoint
CREATE TABLE "viewing_resource_hours" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "resource_id" uuid NOT NULL,
  "weekday" integer NOT NULL,
  "start_minute" integer NOT NULL,
  "end_minute" integer NOT NULL,
  "timezone" varchar(64) DEFAULT 'Asia/Kolkata' NOT NULL,
  "is_enabled" boolean DEFAULT true NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "viewing_resource_hours_weekday_range" CHECK ("weekday" >= 0 AND "weekday" <= 6),
  CONSTRAINT "viewing_resource_hours_start_range" CHECK ("start_minute" >= 0 AND "start_minute" < 1440),
  CONSTRAINT "viewing_resource_hours_end_range" CHECK ("end_minute" > 0 AND "end_minute" <= 1440),
  CONSTRAINT "viewing_resource_hours_window" CHECK ("end_minute" > "start_minute")
);
--> statement-breakpoint
ALTER TABLE "viewing_resource_hours"
  ADD CONSTRAINT "viewing_resource_hours_resource_id_fk"
  FOREIGN KEY ("resource_id") REFERENCES "public"."viewing_resources"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "viewing_resource_hours_resource_weekday_unique"
  ON "viewing_resource_hours" ("resource_id", "weekday");
--> statement-breakpoint
CREATE TABLE "viewing_resource_exceptions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "resource_id" uuid NOT NULL,
  "starts_at" timestamptz NOT NULL,
  "ends_at" timestamptz NOT NULL,
  "exception_type" "viewing_exception_type" DEFAULT 'blocked' NOT NULL,
  "reason" text,
  "created_by" uuid,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "viewing_resource_exceptions_window" CHECK ("ends_at" > "starts_at")
);
--> statement-breakpoint
ALTER TABLE "viewing_resource_exceptions"
  ADD CONSTRAINT "viewing_resource_exceptions_resource_id_fk"
  FOREIGN KEY ("resource_id") REFERENCES "public"."viewing_resources"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "viewing_resource_exceptions"
  ADD CONSTRAINT "viewing_resource_exceptions_created_by_fk"
  FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "viewing_resource_exceptions_resource_range_idx"
  ON "viewing_resource_exceptions" ("resource_id", "starts_at", "ends_at");
--> statement-breakpoint
CREATE TABLE "viewing_bookings" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "reference" varchar(32) NOT NULL,
  "manage_token" varchar(64) NOT NULL,
  "status" "viewing_booking_status" DEFAULT 'pending_approval' NOT NULL,
  "mode" "viewing_mode" NOT NULL,
  "resource_id" uuid,
  "starts_at" timestamptz NOT NULL,
  "ends_at" timestamptz NOT NULL,
  "customer_name" varchar(150) NOT NULL,
  "customer_email" varchar(255) NOT NULL,
  "customer_phone" varchar(40) NOT NULL,
  "customer_timezone" varchar(64) NOT NULL,
  "customer_notes" text,
  "admin_notes" text,
  "rejection_reason" text,
  "cancellation_reason" text,
  "cancelled_by" varchar(20),
  "calendar_event_id" varchar(255),
  "calendar_request_id" varchar(64),
  "meet_url" text,
  "calendar_error" text,
  "previous_starts_at" timestamptz,
  "previous_ends_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "viewing_bookings_session_duration"
    CHECK (("ends_at" - "starts_at") = interval '30 minutes'),
  CONSTRAINT "viewing_bookings_name_present" CHECK (char_length(trim("customer_name")) >= 1)
);
--> statement-breakpoint
ALTER TABLE "viewing_bookings"
  ADD CONSTRAINT "viewing_bookings_resource_id_fk"
  FOREIGN KEY ("resource_id") REFERENCES "public"."viewing_resources"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "viewing_bookings_reference_unique" ON "viewing_bookings" ("reference");
--> statement-breakpoint
CREATE UNIQUE INDEX "viewing_bookings_manage_token_unique" ON "viewing_bookings" ("manage_token");
--> statement-breakpoint
CREATE UNIQUE INDEX "viewing_bookings_resource_slot_active_unique"
  ON "viewing_bookings" ("resource_id", "starts_at")
  WHERE "status" IN ('pending_approval', 'approved', 'confirmed', 'calendar_failed');
--> statement-breakpoint
CREATE INDEX "viewing_bookings_status_starts_at_idx" ON "viewing_bookings" ("status", "starts_at");
--> statement-breakpoint
CREATE INDEX "viewing_bookings_resource_starts_at_idx" ON "viewing_bookings" ("resource_id", "starts_at");
--> statement-breakpoint
CREATE INDEX "viewing_bookings_customer_email_idx" ON "viewing_bookings" ("customer_email");
--> statement-breakpoint
CREATE TABLE "viewing_booking_artworks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "booking_id" uuid NOT NULL,
  "artwork_id" uuid NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "viewing_booking_artworks"
  ADD CONSTRAINT "viewing_booking_artworks_booking_id_fk"
  FOREIGN KEY ("booking_id") REFERENCES "public"."viewing_bookings"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "viewing_booking_artworks"
  ADD CONSTRAINT "viewing_booking_artworks_artwork_id_fk"
  FOREIGN KEY ("artwork_id") REFERENCES "public"."artworks"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE UNIQUE INDEX "viewing_booking_artworks_unique"
  ON "viewing_booking_artworks" ("booking_id", "artwork_id");
--> statement-breakpoint
CREATE TABLE "viewing_booking_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "booking_id" uuid NOT NULL,
  "event_type" varchar(80) NOT NULL,
  "actor_type" varchar(20) NOT NULL,
  "actor_user_id" uuid,
  "payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "viewing_booking_events"
  ADD CONSTRAINT "viewing_booking_events_booking_id_fk"
  FOREIGN KEY ("booking_id") REFERENCES "public"."viewing_bookings"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "viewing_booking_events"
  ADD CONSTRAINT "viewing_booking_events_actor_user_id_fk"
  FOREIGN KEY ("actor_user_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "viewing_booking_events_booking_id_idx"
  ON "viewing_booking_events" ("booking_id", "created_at");
--> statement-breakpoint
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'viewing_resources',
    'viewing_resource_hours',
    'viewing_resource_exceptions',
    'viewing_bookings',
    'viewing_booking_artworks',
    'viewing_booking_events'
  ]
  LOOP
    EXECUTE format('REVOKE ALL ON TABLE %I FROM PUBLIC, anon, authenticated, service_role, maison_app', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I TO maison_app', t);
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS maison_app_select_%s ON %I', t, t);
    EXECUTE format('CREATE POLICY maison_app_select_%s ON %I FOR SELECT TO maison_app USING (true)', t, t);
    EXECUTE format('DROP POLICY IF EXISTS maison_app_insert_%s ON %I', t, t);
    EXECUTE format('CREATE POLICY maison_app_insert_%s ON %I FOR INSERT TO maison_app WITH CHECK (true)', t, t);
    EXECUTE format('DROP POLICY IF EXISTS maison_app_update_%s ON %I', t, t);
    EXECUTE format('CREATE POLICY maison_app_update_%s ON %I FOR UPDATE TO maison_app USING (true) WITH CHECK (true)', t, t);
    EXECUTE format('DROP POLICY IF EXISTS maison_app_delete_%s ON %I', t, t);
    EXECUTE format('CREATE POLICY maison_app_delete_%s ON %I FOR DELETE TO maison_app USING (true)', t, t);
  END LOOP;
END $$;
