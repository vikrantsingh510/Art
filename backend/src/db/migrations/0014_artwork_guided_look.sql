-- Optional Guided Look JSONB on artworks. Forward-only. Does not edit 0000–0013.
-- Existing rows stay NULL and remain publishable without guided content.
--> statement-breakpoint
ALTER TABLE "artworks" ADD COLUMN "guided_look" jsonb;
--> statement-breakpoint
COMMENT ON COLUMN "artworks"."guided_look" IS
  'Optional Guided Look tour: { enabled, steps: [{ id, title, description, region, zoom }] }. Null means fallback steps.';
