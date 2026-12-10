import { sql } from 'drizzle-orm';
import { check, index, pgTable, primaryKey, uuid, varchar } from 'drizzle-orm/pg-core';
import { artworks } from './artworks.schema.js';

/**
 * Closed colour vocabulary for Match My Room. Identifiers are constrained
 * in SQL; admins assign tags in CMS. Existing lots start with zero rows.
 */
export const artworkColourTags = pgTable(
  'artwork_colour_tags',
  {
    artworkId: uuid('artwork_id')
      .notNull()
      .references(() => artworks.id, { onDelete: 'cascade' }),
    colour: varchar('colour', { length: 20 }).notNull(),
  },
  (table) => [
    primaryKey({
      name: 'artwork_colour_tags_pk',
      columns: [table.artworkId, table.colour],
    }),
    index('artwork_colour_tags_colour_idx').on(table.colour),
    check(
      'artwork_colour_tags_colour_allowed',
      sql`${table.colour} IN ('vermilion', 'indigo', 'emerald', 'gold', 'earth', 'ivory', 'noir')`,
    ),
  ],
);
