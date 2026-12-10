-- Dedicated Artform cover images. Forward-only. Does not edit 0000–0016.
-- Does not rewrite names, slugs, exhibitions, artwork assignments or existing lots.
-- Existing Artform rows stay valid with a null cover.
--> statement-breakpoint
ALTER TABLE "artforms" ADD COLUMN "cover_image_path" text;
