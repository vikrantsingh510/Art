-- Per-artwork Raking Light storefront switch. Forward-only. Does not edit 0000–0019.
-- Existing rows default to false. Photographs in artwork_raking_images are unchanged.
--> statement-breakpoint
ALTER TABLE "artworks" ADD COLUMN "raking_light_enabled" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
COMMENT ON COLUMN "artworks"."raking_light_enabled" IS
  'When true, the storefront may show Raking Light if left, center and right photographs exist. False hides the control without deleting photographs.';
