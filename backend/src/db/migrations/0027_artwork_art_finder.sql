-- Optional Art Finder mood and room classifications on artworks.
-- Forward-only. Does not edit 0000–0026. Does not seed mood or room tags.
-- Existing lots stay unclassified; Art Finder must not infer themes from titles.
--> statement-breakpoint
ALTER TABLE "artworks" ADD COLUMN "mood_tags" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "artworks" ADD COLUMN "suitable_rooms" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
COMMENT ON COLUMN "artworks"."mood_tags" IS
  'Optional Art Finder mood tags: serene, vibrant, opulent, graphic. Empty means unclassified.';
--> statement-breakpoint
COMMENT ON COLUMN "artworks"."suitable_rooms" IS
  'Optional Art Finder room suitability. Empty means unclassified. Closed set matching the public quiz rooms.';
