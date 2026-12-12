-- Artwork-specific Signs of the Hand inspection points.
-- Forward-only. Does not edit 0000–0025. Does not seed inspection-point rows.
--> statement-breakpoint
CREATE TABLE "artwork_hand_signs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "artwork_id" uuid NOT NULL,
  "point_key" varchar(64) NOT NULL,
  "x" numeric(7, 3) NOT NULL,
  "y" numeric(7, 3) NOT NULL,
  "title" varchar(120) NOT NULL,
  "body" text NOT NULL,
  "detail_storage_path" text,
  "published" boolean DEFAULT false NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "artwork_hand_signs_x_range" CHECK ("x" >= 0 AND "x" <= 100),
  CONSTRAINT "artwork_hand_signs_y_range" CHECK ("y" >= 0 AND "y" <= 100),
  CONSTRAINT "artwork_hand_signs_title_present" CHECK (length(trim("title")) > 0),
  CONSTRAINT "artwork_hand_signs_body_present" CHECK (length(trim("body")) > 0),
  CONSTRAINT "artwork_hand_signs_key_format" CHECK ("point_key" ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$')
);
--> statement-breakpoint
CREATE INDEX "artwork_hand_signs_artwork_id_idx" ON "artwork_hand_signs" USING btree ("artwork_id");
--> statement-breakpoint
CREATE INDEX "artwork_hand_signs_artwork_published_idx" ON "artwork_hand_signs" USING btree ("artwork_id", "published");
--> statement-breakpoint
CREATE UNIQUE INDEX "artwork_hand_signs_artwork_key_unique" ON "artwork_hand_signs" ("artwork_id", "point_key");
--> statement-breakpoint
ALTER TABLE "artwork_hand_signs"
  ADD CONSTRAINT "artwork_hand_signs_artwork_id_artworks_id_fk"
  FOREIGN KEY ("artwork_id") REFERENCES "public"."artworks"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
COMMENT ON TABLE "artwork_hand_signs" IS
  'Artwork-specific Signs of the Hand inspection points. Coordinates are percentages of the displayed catalogue photograph. Public payloads include published points only.';
--> statement-breakpoint
REVOKE ALL ON TABLE "artwork_hand_signs" FROM PUBLIC, anon, authenticated, service_role, maison_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "artwork_hand_signs" TO maison_app;
--> statement-breakpoint
ALTER TABLE "artwork_hand_signs" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_select_artwork_hand_signs ON "artwork_hand_signs";
--> statement-breakpoint
CREATE POLICY maison_app_select_artwork_hand_signs ON "artwork_hand_signs" FOR SELECT TO maison_app USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_insert_artwork_hand_signs ON "artwork_hand_signs";
--> statement-breakpoint
CREATE POLICY maison_app_insert_artwork_hand_signs ON "artwork_hand_signs" FOR INSERT TO maison_app WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_update_artwork_hand_signs ON "artwork_hand_signs";
--> statement-breakpoint
CREATE POLICY maison_app_update_artwork_hand_signs ON "artwork_hand_signs" FOR UPDATE TO maison_app USING (true) WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_delete_artwork_hand_signs ON "artwork_hand_signs";
--> statement-breakpoint
CREATE POLICY maison_app_delete_artwork_hand_signs ON "artwork_hand_signs" FOR DELETE TO maison_app USING (true);
