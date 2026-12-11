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
 * One optional Inside a Masterpiece story per artwork. `enabled` is the
 * admin publish flag. Storefront still requires a published artwork,
 * intro copy, and at least one valid step. Never stores display URLs.
 */
export const artworkMasterpieceStories = pgTable(
  'artwork_masterpiece_stories',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    artworkId: uuid('artwork_id')
      .notNull()
      .references(() => artworks.id, { onDelete: 'cascade' }),
    enabled: boolean('enabled').notNull().default(false),
    introLabel: varchar('intro_label', { length: 80 }),
    introHeading: varchar('intro_heading', { length: 160 }).notNull().default(''),
    introDescription: text('intro_description').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('artwork_masterpiece_stories_artwork_id_unique').on(table.artworkId),
  ],
);

/**
 * Ordered story stops. Region columns are normalised 0–1 fractions of the
 * catalogue artwork image. Separate from Guided Look jsonb and raking-light
 * photographs.
 */
export const artworkMasterpieceStorySteps = pgTable(
  'artwork_masterpiece_story_steps',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    storyId: uuid('story_id')
      .notNull()
      .references(() => artworkMasterpieceStories.id, { onDelete: 'cascade' }),
    heading: varchar('heading', { length: 160 }).notNull(),
    description: text('description').notNull(),
    regionX: numeric('region_x', { precision: 8, scale: 6 }).notNull(),
    regionY: numeric('region_y', { precision: 8, scale: 6 }).notNull(),
    regionWidth: numeric('region_width', { precision: 8, scale: 6 }).notNull(),
    regionHeight: numeric('region_height', { precision: 8, scale: 6 }).notNull(),
    displayOrder: integer('display_order').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('artwork_masterpiece_story_steps_story_id_idx').on(table.storyId),
    uniqueIndex('artwork_masterpiece_story_steps_story_order_unique').on(
      table.storyId,
      table.displayOrder,
    ),
    check(
      'artwork_masterpiece_story_steps_region_x_range',
      sql`${table.regionX} >= 0 AND ${table.regionX} <= 1`,
    ),
    check(
      'artwork_masterpiece_story_steps_region_y_range',
      sql`${table.regionY} >= 0 AND ${table.regionY} <= 1`,
    ),
    check(
      'artwork_masterpiece_story_steps_region_width_range',
      sql`${table.regionWidth} >= 0.04 AND ${table.regionWidth} <= 1`,
    ),
    check(
      'artwork_masterpiece_story_steps_region_height_range',
      sql`${table.regionHeight} >= 0.04 AND ${table.regionHeight} <= 1`,
    ),
    check(
      'artwork_masterpiece_story_steps_region_x_bounds',
      sql`${table.regionX} + ${table.regionWidth} <= 1.000001`,
    ),
    check(
      'artwork_masterpiece_story_steps_region_y_bounds',
      sql`${table.regionY} + ${table.regionHeight} <= 1.000001`,
    ),
    check(
      'artwork_masterpiece_story_steps_order_non_negative',
      sql`${table.displayOrder} >= 0`,
    ),
  ],
);
