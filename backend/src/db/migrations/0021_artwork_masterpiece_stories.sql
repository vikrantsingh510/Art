-- Inside a Masterpiece: one optional scroll story per artwork, with ordered
-- normalised image regions. Forward-only. Does not edit 0000–0020.
-- Does not seed story content. Does not reuse raking-light image rows.
--> statement-breakpoint
CREATE TABLE "artwork_masterpiece_stories" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "artwork_id" uuid NOT NULL,
  "enabled" boolean DEFAULT false NOT NULL,
  "intro_label" varchar(80),
  "intro_heading" varchar(160) DEFAULT '' NOT NULL,
  "intro_description" text DEFAULT '' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "artwork_masterpiece_stories_artwork_id_unique"
  ON "artwork_masterpiece_stories" ("artwork_id");
--> statement-breakpoint
ALTER TABLE "artwork_masterpiece_stories"
  ADD CONSTRAINT "artwork_masterpiece_stories_artwork_id_artworks_id_fk"
  FOREIGN KEY ("artwork_id") REFERENCES "public"."artworks"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE TABLE "artwork_masterpiece_story_steps" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "story_id" uuid NOT NULL,
  "heading" varchar(160) NOT NULL,
  "description" text NOT NULL,
  "region_x" numeric(8, 6) NOT NULL,
  "region_y" numeric(8, 6) NOT NULL,
  "region_width" numeric(8, 6) NOT NULL,
  "region_height" numeric(8, 6) NOT NULL,
  "display_order" integer NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "artwork_masterpiece_story_steps_region_x_range"
    CHECK ("region_x" >= 0 AND "region_x" <= 1),
  CONSTRAINT "artwork_masterpiece_story_steps_region_y_range"
    CHECK ("region_y" >= 0 AND "region_y" <= 1),
  CONSTRAINT "artwork_masterpiece_story_steps_region_width_range"
    CHECK ("region_width" >= 0.04 AND "region_width" <= 1),
  CONSTRAINT "artwork_masterpiece_story_steps_region_height_range"
    CHECK ("region_height" >= 0.04 AND "region_height" <= 1),
  CONSTRAINT "artwork_masterpiece_story_steps_region_x_bounds"
    CHECK ("region_x" + "region_width" <= 1.000001),
  CONSTRAINT "artwork_masterpiece_story_steps_region_y_bounds"
    CHECK ("region_y" + "region_height" <= 1.000001),
  CONSTRAINT "artwork_masterpiece_story_steps_order_non_negative"
    CHECK ("display_order" >= 0)
);
--> statement-breakpoint
CREATE INDEX "artwork_masterpiece_story_steps_story_id_idx"
  ON "artwork_masterpiece_story_steps" USING btree ("story_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "artwork_masterpiece_story_steps_story_order_unique"
  ON "artwork_masterpiece_story_steps" ("story_id", "display_order");
--> statement-breakpoint
ALTER TABLE "artwork_masterpiece_story_steps"
  ADD CONSTRAINT "artwork_masterpiece_story_steps_story_id_artwork_masterpiece_stories_id_fk"
  FOREIGN KEY ("story_id") REFERENCES "public"."artwork_masterpiece_stories"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
COMMENT ON TABLE "artwork_masterpiece_stories" IS
  'Optional Inside a Masterpiece story per artwork. enabled is the publish flag; storefront still requires a published artwork, intro copy, and at least one valid step. Coordinates live on steps as 0–1 fractions of the catalogue image, never display URLs.';
--> statement-breakpoint
COMMENT ON TABLE "artwork_masterpiece_story_steps" IS
  'Ordered story stops. region_* are normalised 0–1 fractions of the original artwork image. Not raking-light rows and not Guided Look jsonb.';
--> statement-breakpoint
REVOKE ALL ON TABLE "artwork_masterpiece_stories" FROM PUBLIC, anon, authenticated, service_role, maison_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "artwork_masterpiece_stories" TO maison_app;
--> statement-breakpoint
ALTER TABLE "artwork_masterpiece_stories" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_select_artwork_masterpiece_stories ON "artwork_masterpiece_stories";
--> statement-breakpoint
CREATE POLICY maison_app_select_artwork_masterpiece_stories ON "artwork_masterpiece_stories" FOR SELECT TO maison_app USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_insert_artwork_masterpiece_stories ON "artwork_masterpiece_stories";
--> statement-breakpoint
CREATE POLICY maison_app_insert_artwork_masterpiece_stories ON "artwork_masterpiece_stories" FOR INSERT TO maison_app WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_update_artwork_masterpiece_stories ON "artwork_masterpiece_stories";
--> statement-breakpoint
CREATE POLICY maison_app_update_artwork_masterpiece_stories ON "artwork_masterpiece_stories" FOR UPDATE TO maison_app USING (true) WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_delete_artwork_masterpiece_stories ON "artwork_masterpiece_stories";
--> statement-breakpoint
CREATE POLICY maison_app_delete_artwork_masterpiece_stories ON "artwork_masterpiece_stories" FOR DELETE TO maison_app USING (true);
--> statement-breakpoint
REVOKE ALL ON TABLE "artwork_masterpiece_story_steps" FROM PUBLIC, anon, authenticated, service_role, maison_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "artwork_masterpiece_story_steps" TO maison_app;
--> statement-breakpoint
ALTER TABLE "artwork_masterpiece_story_steps" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_select_artwork_masterpiece_story_steps ON "artwork_masterpiece_story_steps";
--> statement-breakpoint
CREATE POLICY maison_app_select_artwork_masterpiece_story_steps ON "artwork_masterpiece_story_steps" FOR SELECT TO maison_app USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_insert_artwork_masterpiece_story_steps ON "artwork_masterpiece_story_steps";
--> statement-breakpoint
CREATE POLICY maison_app_insert_artwork_masterpiece_story_steps ON "artwork_masterpiece_story_steps" FOR INSERT TO maison_app WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_update_artwork_masterpiece_story_steps ON "artwork_masterpiece_story_steps";
--> statement-breakpoint
CREATE POLICY maison_app_update_artwork_masterpiece_story_steps ON "artwork_masterpiece_story_steps" FOR UPDATE TO maison_app USING (true) WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_delete_artwork_masterpiece_story_steps ON "artwork_masterpiece_story_steps";
--> statement-breakpoint
CREATE POLICY maison_app_delete_artwork_masterpiece_story_steps ON "artwork_masterpiece_story_steps" FOR DELETE TO maison_app USING (true);
