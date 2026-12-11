import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { artworks } from './artworks.schema.js';

/**
 * Photographed raking-light stills. Objects live in the public `artwork-images`
 * bucket under `{artworkId}/raking/{angle}-…`. These rows are never mixed into
 * the catalogue gallery (`artwork_images`).
 */
export const artworkRakingImages = pgTable(
  'artwork_raking_images',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    artworkId: uuid('artwork_id')
      .notNull()
      .references(() => artworks.id, { onDelete: 'cascade' }),
    lightingAngle: varchar('lighting_angle', { length: 16 }).notNull(),
    storagePath: text('storage_path').notNull(),
    altText: text('alt_text'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('artwork_raking_images_artwork_id_idx').on(table.artworkId),
    uniqueIndex('artwork_raking_images_artwork_angle_unique').on(
      table.artworkId,
      table.lightingAngle,
    ),
    uniqueIndex('artwork_raking_images_storage_path_unique').on(table.storagePath),
    check(
      'artwork_raking_images_angle_allowed',
      sql`${table.lightingAngle} IN ('left', 'center', 'right')`,
    ),
  ],
);
