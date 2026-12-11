import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { artists } from './artists.schema.js';
import { viewingExceptionTypeEnum, viewingResourceTypeEnum } from './enums.js';

export const viewingResources = pgTable(
  'viewing_resources',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    displayName: varchar('display_name', { length: 150 }).notNull(),
    resourceType: viewingResourceTypeEnum('resource_type').notNull(),
    artistId: uuid('artist_id').references(() => artists.id, { onDelete: 'set null' }),
    isActive: boolean('is_active').notNull().default(true),
    supportedModes: jsonb('supported_modes').notNull().default([]),
    timezone: varchar('timezone', { length: 64 }).notNull().default('Asia/Kolkata'),
    bufferMinutes: integer('buffer_minutes').notNull().default(0),
    locationLabel: varchar('location_label', { length: 255 }),
    hostEmail: varchar('host_email', { length: 255 }),
    googleCalendarId: varchar('google_calendar_id', { length: 255 }).notNull().default('primary'),
    googleRefreshToken: text('google_refresh_token'),
    googleAccessToken: text('google_access_token'),
    googleTokenExpiresAt: timestamp('google_token_expires_at', { withTimezone: true, mode: 'date' }),
    googleConnectedEmail: varchar('google_connected_email', { length: 255 }),
    googleConnectedAt: timestamp('google_connected_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('viewing_resources_type_active_idx').on(table.resourceType, table.isActive),
    index('viewing_resources_artist_id_idx').on(table.artistId),
    check('viewing_resources_buffer_non_negative', sql`${table.bufferMinutes} >= 0 AND ${table.bufferMinutes} <= 120`),
  ],
);

export const viewingResourceHours = pgTable(
  'viewing_resource_hours',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    resourceId: uuid('resource_id')
      .notNull()
      .references(() => viewingResources.id, { onDelete: 'cascade' }),
    weekday: integer('weekday').notNull(),
    startMinute: integer('start_minute').notNull(),
    endMinute: integer('end_minute').notNull(),
    timezone: varchar('timezone', { length: 64 }).notNull().default('Asia/Kolkata'),
    isEnabled: boolean('is_enabled').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('viewing_resource_hours_resource_weekday_unique').on(table.resourceId, table.weekday),
    check('viewing_resource_hours_weekday_range', sql`${table.weekday} >= 0 AND ${table.weekday} <= 6`),
    check('viewing_resource_hours_window', sql`${table.endMinute} > ${table.startMinute}`),
  ],
);

export const viewingResourceExceptions = pgTable(
  'viewing_resource_exceptions',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    resourceId: uuid('resource_id')
      .notNull()
      .references(() => viewingResources.id, { onDelete: 'cascade' }),
    startsAt: timestamp('starts_at', { withTimezone: true, mode: 'date' }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true, mode: 'date' }).notNull(),
    exceptionType: viewingExceptionTypeEnum('exception_type').notNull().default('blocked'),
    reason: text('reason'),
    createdBy: uuid('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('viewing_resource_exceptions_resource_range_idx').on(
      table.resourceId,
      table.startsAt,
      table.endsAt,
    ),
    check('viewing_resource_exceptions_window', sql`${table.endsAt} > ${table.startsAt}`),
  ],
);
