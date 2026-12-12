import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { artworks } from './artworks.schema.js';

/**
 * Artwork-specific Signs of the Hand inspection points. Coordinates are
 * percentages (0–100) of the displayed catalogue photograph. Public
 * storefronts receive published points only. Never seeds generic observations.
 */
export const artworkHandSigns = pgTable(
  'artwork_hand_signs',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    artworkId: uuid('artwork_id')
      .notNull()
      .references(() => artworks.id, { onDelete: 'cascade' }),
    pointKey: varchar('point_key', { length: 64 }).notNull(),
    x: numeric('x', { precision: 7, scale: 3 }).notNull(),
    y: numeric('y', { precision: 7, scale: 3 }).notNull(),
    title: varchar('title', { length: 120 }).notNull(),
    body: text('body').notNull(),
    detailStoragePath: text('detail_storage_path'),
    published: boolean('published').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('artwork_hand_signs_artwork_id_idx').on(table.artworkId),
    index('artwork_hand_signs_artwork_published_idx').on(table.artworkId, table.published),
    uniqueIndex('artwork_hand_signs_artwork_key_unique').on(table.artworkId, table.pointKey),
    check(
      'artwork_hand_signs_x_range',
      sql`${table.x} >= 0 AND ${table.x} <= 100`,
    ),
    check(
      'artwork_hand_signs_y_range',
      sql`${table.y} >= 0 AND ${table.y} <= 100`,
    ),
    check(
      'artwork_hand_signs_title_present',
      sql`length(trim(${table.title})) > 0`,
    ),
    check(
      'artwork_hand_signs_body_present',
      sql`length(trim(${table.body})) > 0`,
    ),
    check(
      'artwork_hand_signs_key_format',
      sql`${table.pointKey} ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'`,
    ),
  ],
);
