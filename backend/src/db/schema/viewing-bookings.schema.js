import { sql } from 'drizzle-orm';
import {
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
import { artworks } from './artworks.schema.js';
import { viewingBookingStatusEnum, viewingModeEnum } from './enums.js';
import { profiles } from './profiles.schema.js';
import { viewingResources } from './viewing-resources.schema.js';

export const viewingBookings = pgTable(
  'viewing_bookings',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    reference: varchar('reference', { length: 32 }).notNull(),
    manageToken: varchar('manage_token', { length: 64 }).notNull(),
    status: viewingBookingStatusEnum('status').notNull().default('pending_approval'),
    mode: viewingModeEnum('mode').notNull(),
    resourceId: uuid('resource_id').references(() => viewingResources.id, { onDelete: 'restrict' }),
    startsAt: timestamp('starts_at', { withTimezone: true, mode: 'date' }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true, mode: 'date' }).notNull(),
    customerUserId: uuid('customer_user_id').references(() => profiles.id, { onDelete: 'set null' }),
    customerName: varchar('customer_name', { length: 150 }).notNull(),
    customerEmail: varchar('customer_email', { length: 255 }).notNull(),
    customerPhone: varchar('customer_phone', { length: 40 }).notNull(),
    customerTimezone: varchar('customer_timezone', { length: 64 }).notNull(),
    customerNotes: text('customer_notes'),
    adminNotes: text('admin_notes'),
    rejectionReason: text('rejection_reason'),
    cancellationReason: text('cancellation_reason'),
    cancelledBy: varchar('cancelled_by', { length: 20 }),
    calendarEventId: varchar('calendar_event_id', { length: 255 }),
    calendarRequestId: varchar('calendar_request_id', { length: 64 }),
    meetUrl: text('meet_url'),
    calendarError: text('calendar_error'),
    previousStartsAt: timestamp('previous_starts_at', { withTimezone: true, mode: 'date' }),
    previousEndsAt: timestamp('previous_ends_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('viewing_bookings_reference_unique').on(table.reference),
    uniqueIndex('viewing_bookings_manage_token_unique').on(table.manageToken),
    index('viewing_bookings_status_starts_at_idx').on(table.status, table.startsAt),
    index('viewing_bookings_resource_starts_at_idx').on(table.resourceId, table.startsAt),
    index('viewing_bookings_customer_email_idx').on(table.customerEmail),
    index('viewing_bookings_customer_user_id_idx').on(table.customerUserId),
    check(
      'viewing_bookings_session_duration',
      sql`${table.endsAt} - ${table.startsAt} = interval '30 minutes'`,
    ),
  ],
);

export const viewingBookingArtworks = pgTable(
  'viewing_booking_artworks',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => viewingBookings.id, { onDelete: 'cascade' }),
    artworkId: uuid('artwork_id')
      .notNull()
      .references(() => artworks.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('viewing_booking_artworks_unique').on(table.bookingId, table.artworkId),
  ],
);

export const viewingBookingEvents = pgTable(
  'viewing_booking_events',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => viewingBookings.id, { onDelete: 'cascade' }),
    eventType: varchar('event_type', { length: 80 }).notNull(),
    actorType: varchar('actor_type', { length: 20 }).notNull(),
    actorUserId: uuid('actor_user_id').references(() => profiles.id, { onDelete: 'set null' }),
    payload: jsonb('payload').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('viewing_booking_events_booking_id_idx').on(table.bookingId, table.createdAt),
  ],
);
