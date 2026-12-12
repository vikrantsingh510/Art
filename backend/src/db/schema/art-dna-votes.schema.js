import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  primaryKey,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { artworks } from './artworks.schema.js';
import { profiles } from './profiles.schema.js';

export const artDnaVotes = pgTable(
  'art_dna_votes',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    artworkId: uuid('artwork_id')
      .notNull()
      .references(() => artworks.id, { onDelete: 'cascade' }),
    vote: varchar('vote', { length: 8 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    primaryKey({
      name: 'art_dna_votes_pk',
      columns: [table.userId, table.artworkId],
    }),
    index('art_dna_votes_user_id_idx').on(table.userId),
    index('art_dna_votes_artwork_id_idx').on(table.artworkId),
    check(
      'art_dna_votes_vote_allowed',
      sql`${table.vote} IN ('love', 'pass')`,
    ),
  ],
);
