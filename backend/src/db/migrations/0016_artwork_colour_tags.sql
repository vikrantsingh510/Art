-- Structured artwork colour tags for Match My Room (closed seven-value set).
-- Forward-only. Does not edit 0000–0015. Does not rewrite artworks, medium,
-- technique, artforms, categories, images or prices. Existing lots stay untagged.
--> statement-breakpoint
CREATE TABLE "artwork_colour_tags" (
  "artwork_id" uuid NOT NULL,
  "colour" varchar(20) NOT NULL,
  CONSTRAINT "artwork_colour_tags_pk" PRIMARY KEY("artwork_id","colour"),
  CONSTRAINT "artwork_colour_tags_colour_allowed" CHECK (
    "colour" IN ('vermilion', 'indigo', 'emerald', 'gold', 'earth', 'ivory', 'noir')
  )
);
--> statement-breakpoint
ALTER TABLE "artwork_colour_tags"
  ADD CONSTRAINT "artwork_colour_tags_artwork_id_artworks_id_fk"
  FOREIGN KEY ("artwork_id") REFERENCES "public"."artworks"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "artwork_colour_tags_colour_idx" ON "artwork_colour_tags" ("colour");
--> statement-breakpoint
REVOKE ALL ON TABLE "artwork_colour_tags" FROM PUBLIC, anon, authenticated, service_role, maison_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "artwork_colour_tags" TO maison_app;
--> statement-breakpoint
ALTER TABLE "artwork_colour_tags" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_select_artwork_colour_tags ON "artwork_colour_tags";
--> statement-breakpoint
CREATE POLICY maison_app_select_artwork_colour_tags ON "artwork_colour_tags" FOR SELECT TO maison_app USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_insert_artwork_colour_tags ON "artwork_colour_tags";
--> statement-breakpoint
CREATE POLICY maison_app_insert_artwork_colour_tags ON "artwork_colour_tags" FOR INSERT TO maison_app WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_update_artwork_colour_tags ON "artwork_colour_tags";
--> statement-breakpoint
CREATE POLICY maison_app_update_artwork_colour_tags ON "artwork_colour_tags" FOR UPDATE TO maison_app USING (true) WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_delete_artwork_colour_tags ON "artwork_colour_tags";
--> statement-breakpoint
CREATE POLICY maison_app_delete_artwork_colour_tags ON "artwork_colour_tags" FOR DELETE TO maison_app USING (true);
