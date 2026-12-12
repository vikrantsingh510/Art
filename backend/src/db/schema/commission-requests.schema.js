import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { artforms } from './artforms.schema.js';
import { artists } from './artists.schema.js';
import { commissionRequestStatusEnum } from './enums.js';
import { profiles } from './profiles.schema.js';

export const commissionRequests = pgTable(
  'commission_requests',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    reference: varchar('reference', { length: 32 }).notNull(),
    status: commissionRequestStatusEnum('status').notNull().default('submitted'),
    artistId: uuid('artist_id')
      .notNull()
      .references(() => artists.id, { onDelete: 'restrict' }),
    artformId: uuid('artform_id')
      .notNull()
      .references(() => artforms.id, { onDelete: 'restrict' }),
    customerUserId: uuid('customer_user_id').references(() => profiles.id, { onDelete: 'set null' }),
    customerName: varchar('customer_name', { length: 150 }).notNull(),
    customerEmail: varchar('customer_email', { length: 255 }).notNull(),
    customerPhone: varchar('customer_phone', { length: 40 }).notNull(),
    originalDescription: text('original_description').notNull(),
    brief: text('brief').notNull(),
    preferredColours: jsonb('preferred_colours').notNull().default([]),
    requestedSize: varchar('requested_size', { length: 32 }).notNull(),
    displayLocation: varchar('display_location', { length: 32 }).notNull(),
    occasion: varchar('occasion', { length: 200 }),
    additionalNotes: text('additional_notes'),
    adminNotes: text('admin_notes'),
    quotedPricePaise: bigint('quoted_price_paise', { mode: 'number' }),
    estimatedTimeline: varchar('estimated_timeline', { length: 160 }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('commission_requests_reference_unique').on(table.reference),
    index('commission_requests_status_created_at_idx').on(table.status, table.createdAt),
    index('commission_requests_artist_id_idx').on(table.artistId),
    index('commission_requests_customer_email_idx').on(table.customerEmail),
    index('commission_requests_customer_user_id_idx').on(table.customerUserId),
    check(
      'commission_requests_quoted_price_non_negative',
      sql`${table.quotedPricePaise} IS NULL OR ${table.quotedPricePaise} >= 0`,
    ),
    check(
      'commission_requests_name_present',
      sql`char_length(trim(${table.customerName})) >= 1`,
    ),
    check(
      'commission_requests_description_present',
      sql`char_length(trim(${table.originalDescription})) >= 1`,
    ),
  ],
);
