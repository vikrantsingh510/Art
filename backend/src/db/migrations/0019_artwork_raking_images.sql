-- Photographed raking-light stills for a 5–10 artwork pilot.
-- Forward-only. Does not edit 0000–0018. Does not seed photographs.
--> statement-breakpoint
CREATE TABLE "artwork_raking_images" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "artwork_id" uuid NOT NULL,
  "lighting_angle" varchar(16) NOT NULL,
  "storage_path" text NOT NULL,
  "alt_text" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "artwork_raking_images_angle_allowed" CHECK ("lighting_angle" IN ('left', 'center', 'right'))
);
--> statement-breakpoint
CREATE INDEX "artwork_raking_images_artwork_id_idx" ON "artwork_raking_images" USING btree ("artwork_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "artwork_raking_images_artwork_angle_unique" ON "artwork_raking_images" ("artwork_id", "lighting_angle");
--> statement-breakpoint
CREATE UNIQUE INDEX "artwork_raking_images_storage_path_unique" ON "artwork_raking_images" ("storage_path");
--> statement-breakpoint
ALTER TABLE "artwork_raking_images"
  ADD CONSTRAINT "artwork_raking_images_artwork_id_artworks_id_fk"
  FOREIGN KEY ("artwork_id") REFERENCES "public"."artworks"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
COMMENT ON TABLE "artwork_raking_images" IS
  'Photographed raking-light stills (left/center/right). Storage objects live in artwork-images under {artworkId}/raking/. Not catalogue gallery images.';
--> statement-breakpoint
REVOKE ALL ON TABLE "artwork_raking_images" FROM PUBLIC, anon, authenticated, service_role, maison_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "artwork_raking_images" TO maison_app;
--> statement-breakpoint
ALTER TABLE "artwork_raking_images" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_select_artwork_raking_images ON "artwork_raking_images";
--> statement-breakpoint
CREATE POLICY maison_app_select_artwork_raking_images ON "artwork_raking_images" FOR SELECT TO maison_app USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_insert_artwork_raking_images ON "artwork_raking_images";
--> statement-breakpoint
CREATE POLICY maison_app_insert_artwork_raking_images ON "artwork_raking_images" FOR INSERT TO maison_app WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_update_artwork_raking_images ON "artwork_raking_images";
--> statement-breakpoint
CREATE POLICY maison_app_update_artwork_raking_images ON "artwork_raking_images" FOR UPDATE TO maison_app USING (true) WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_delete_artwork_raking_images ON "artwork_raking_images";
--> statement-breakpoint
CREATE POLICY maison_app_delete_artwork_raking_images ON "artwork_raking_images" FOR DELETE TO maison_app USING (true);
