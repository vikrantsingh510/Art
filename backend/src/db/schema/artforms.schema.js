import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

/**
 * Reusable artistic traditions. Distinct from shop `categories` and from
 * `artworks.medium` (material). Exhibition keys match the 3D gallery rooms.
 */
export const artforms = pgTable(
  'artforms',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    name: varchar('name', { length: 150 }).notNull(),
    slug: varchar('slug', { length: 255 }).notNull().unique(),
    exhibition: varchar('exhibition', { length: 80 }),
    coverImagePath: text('cover_image_path'),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('artforms_is_active_idx').on(table.isActive),
    index('artforms_sort_order_idx').on(table.sortOrder),
    index('artforms_exhibition_idx').on(table.exhibition),
  ],
);
