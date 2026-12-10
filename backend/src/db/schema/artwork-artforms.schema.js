import { index, pgTable, primaryKey, uuid } from 'drizzle-orm/pg-core';
import { artforms } from './artforms.schema.js';
import { artworks } from './artworks.schema.js';

export const artworkArtforms = pgTable(
  'artwork_artforms',
  {
    artworkId: uuid('artwork_id')
      .notNull()
      .references(() => artworks.id, { onDelete: 'cascade' }),
    artformId: uuid('artform_id')
      .notNull()
      .references(() => artforms.id, { onDelete: 'restrict' }),
  },
  (table) => [
    primaryKey({
      name: 'artwork_artforms_pk',
      columns: [table.artworkId, table.artformId],
    }),
    index('artwork_artforms_artform_id_idx').on(table.artformId),
  ],
);
