-- Art DNA: per-customer Love/Pass votes on published catalogue works.
-- Forward-only. Does not edit 0000–0024.
--> statement-breakpoint
CREATE TABLE "art_dna_votes" (
  "user_id" uuid NOT NULL,
  "artwork_id" uuid NOT NULL,
  "vote" varchar(8) NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "art_dna_votes_pk" PRIMARY KEY("user_id","artwork_id"),
  CONSTRAINT "art_dna_votes_vote_allowed" CHECK ("vote" IN ('love', 'pass'))
);
--> statement-breakpoint
ALTER TABLE "art_dna_votes"
  ADD CONSTRAINT "art_dna_votes_user_id_profiles_id_fk"
  FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "art_dna_votes"
  ADD CONSTRAINT "art_dna_votes_artwork_id_artworks_id_fk"
  FOREIGN KEY ("artwork_id") REFERENCES "public"."artworks"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "art_dna_votes_user_id_idx" ON "art_dna_votes" ("user_id");
--> statement-breakpoint
CREATE INDEX "art_dna_votes_artwork_id_idx" ON "art_dna_votes" ("artwork_id");
--> statement-breakpoint
REVOKE ALL ON TABLE "art_dna_votes" FROM PUBLIC, anon, authenticated, service_role, maison_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "art_dna_votes" TO maison_app;
--> statement-breakpoint
ALTER TABLE "art_dna_votes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_select_art_dna_votes ON "art_dna_votes";
--> statement-breakpoint
CREATE POLICY maison_app_select_art_dna_votes ON "art_dna_votes" FOR SELECT TO maison_app USING (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_insert_art_dna_votes ON "art_dna_votes";
--> statement-breakpoint
CREATE POLICY maison_app_insert_art_dna_votes ON "art_dna_votes" FOR INSERT TO maison_app WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_update_art_dna_votes ON "art_dna_votes";
--> statement-breakpoint
CREATE POLICY maison_app_update_art_dna_votes ON "art_dna_votes" FOR UPDATE TO maison_app USING (true) WITH CHECK (true);
--> statement-breakpoint
DROP POLICY IF EXISTS maison_app_delete_art_dna_votes ON "art_dna_votes";
--> statement-breakpoint
CREATE POLICY maison_app_delete_art_dna_votes ON "art_dna_votes" FOR DELETE TO maison_app USING (true);
