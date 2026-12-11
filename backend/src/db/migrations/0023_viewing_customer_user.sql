-- Associate viewing bookings with an optional authenticated collector.
-- Guest rows stay valid (NULL customer_user_id). Existing bookings, references
-- and manage tokens are not rewritten or deleted.
--> statement-breakpoint
ALTER TABLE "viewing_bookings"
  ADD COLUMN "customer_user_id" uuid;
--> statement-breakpoint
ALTER TABLE "viewing_bookings"
  ADD CONSTRAINT "viewing_bookings_customer_user_id_fk"
  FOREIGN KEY ("customer_user_id") REFERENCES "public"."profiles"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "viewing_bookings_customer_user_id_idx"
  ON "viewing_bookings" ("customer_user_id");
