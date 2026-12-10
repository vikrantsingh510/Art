-- Structured artforms (traditions) and artwork_artforms M2M.
-- Forward-only. Does not edit 0000–0014. Does not rewrite artworks.medium,
-- technique, categories, images or prices. Existing lots stay unclassified.
--> statement-breakpoint
CREATE TABLE "artforms" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" varchar(150) NOT NULL,
  "slug" varchar(255) NOT NULL,
  "exhibition" varchar(80),
  "sort_order" integer DEFAULT 0 NOT NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "artforms_slug_unique" UNIQUE("slug"),
  CONSTRAINT "artforms_exhibition_allowed" CHECK (
    "exhibition" IS NULL
    OR "exhibition" IN ('gilded-edit', 'songs-of-the-forest', 'temple-and-scroll')
  )
);
--> statement-breakpoint
CREATE INDEX "artforms_is_active_idx" ON "artforms" ("is_active");
--> statement-breakpoint
CREATE INDEX "artforms_sort_order_idx" ON "artforms" ("sort_order");
--> statement-breakpoint
CREATE INDEX "artforms_exhibition_idx" ON "artforms" ("exhibition");
--> statement-breakpoint
CREATE TABLE "artwork_artforms" (
  "artwork_id" uuid NOT NULL,
  "artform_id" uuid NOT NULL,
  CONSTRAINT "artwork_artforms_pk" PRIMARY KEY("artwork_id","artform_id")
);
--> statement-breakpoint
ALTER TABLE "artwork_artforms"
  ADD CONSTRAINT "artwork_artforms_artwork_id_artworks_id_fk"
  FOREIGN KEY ("artwork_id") REFERENCES "public"."artworks"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "artwork_artforms"
  ADD CONSTRAINT "artwork_artforms_artform_id_artforms_id_fk"
  FOREIGN KEY ("artform_id") REFERENCES "public"."artforms"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "artwork_artforms_artform_id_idx" ON "artwork_artforms" ("artform_id");
--> statement-breakpoint
INSERT INTO "artforms" ("name", "slug", "exhibition", "sort_order", "is_active")
VALUES
  ('Pichwai', 'pichwai', 'gilded-edit', 1, true),
  ('Tanjore', 'tanjore', 'gilded-edit', 2, true),
  ('Thanjavur', 'thanjavur', 'gilded-edit', 3, true),
  ('Miniature', 'miniature', 'gilded-edit', 4, true),
  ('Nathdwara', 'nathdwara', 'gilded-edit', 5, true),
  ('Gond', 'gond', 'songs-of-the-forest', 6, true),
  ('Warli', 'warli', 'songs-of-the-forest', 7, true),
  ('Madhubani', 'madhubani', 'songs-of-the-forest', 8, true),
  ('Mithila', 'mithila', 'songs-of-the-forest', 9, true),
  ('Kalighat', 'kalighat', 'songs-of-the-forest', 10, true),
  ('Mural', 'mural', 'temple-and-scroll', 11, true),
  ('Pattachitra', 'pattachitra', 'temple-and-scroll', 12, true),
  ('Phad', 'phad', 'temple-and-scroll', 13, true),
  ('Kalamkari', 'kalamkari', 'temple-and-scroll', 14, true),
  ('Lippan', 'lippan', 'temple-and-scroll', 15, true),
  ('Other', 'other', NULL, 16, true)
ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
REVOKE ALL ON TABLE "artforms" FROM PUBLIC, anon, authenticated, service_role, maison_app;
--> statement-breakpoint
REVOKE ALL ON TABLE "artwork_artforms" FROM PUBLIC, anon, authenticated, service_role, maison_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "artforms" TO maison_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "artwork_artforms" TO maison_app;
--> statement-breakpoint
ALTER TABLE "artforms" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "artwork_artforms" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_select_artforms ON "artforms";
--> statement-breakpoint
CREATE POLICY maison_app_select_artforms ON "artforms" FOR SELECT TO maison_app USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_insert_artforms ON "artforms";
--> statement-breakpoint
CREATE POLICY maison_app_insert_artforms ON "artforms" FOR INSERT TO maison_app WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_update_artforms ON "artforms";
--> statement-breakpoint
CREATE POLICY maison_app_update_artforms ON "artforms" FOR UPDATE TO maison_app USING (true) WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_delete_artforms ON "artforms";
--> statement-breakpoint
CREATE POLICY maison_app_delete_artforms ON "artforms" FOR DELETE TO maison_app USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_select_artwork_artforms ON "artwork_artforms";
--> statement-breakpoint
CREATE POLICY maison_app_select_artwork_artforms ON "artwork_artforms" FOR SELECT TO maison_app USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_insert_artwork_artforms ON "artwork_artforms";
--> statement-breakpoint
CREATE POLICY maison_app_insert_artwork_artforms ON "artwork_artforms" FOR INSERT TO maison_app WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_update_artwork_artforms ON "artwork_artforms";
--> statement-breakpoint
CREATE POLICY maison_app_update_artwork_artforms ON "artwork_artforms" FOR UPDATE TO maison_app USING (true) WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_delete_artwork_artforms ON "artwork_artforms";
--> statement-breakpoint
CREATE POLICY maison_app_delete_artwork_artforms ON "artwork_artforms" FOR DELETE TO maison_app USING (true);
