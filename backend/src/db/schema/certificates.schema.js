import { sql } from 'drizzle-orm';
import {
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
import { profiles } from './profiles.schema.js';

/**
 * Production authenticity registry. Certificate rows are never recycled and
 * must not be cascade-deleted when an artwork is archived. Application DML
 * updates issued rows only for revocation and recoverable document status.
 * Events are INSERT-only. Private document paths stay server-side.
 */
export const certificates = pgTable(
  'certificates',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    publicNumber: varchar('public_number', { length: 40 }).notNull(),
    artworkId: uuid('artwork_id')
      .notNull()
      .references(() => artworks.id, { onDelete: 'restrict' }),
    status: varchar('status', { length: 20 }).notNull().default('issued'),
    fingerprintSha256: varchar('fingerprint_sha256', { length: 64 }).notNull(),
    fingerprintPayload: jsonb('fingerprint_payload').notNull(),
    imageSha256: varchar('image_sha256', { length: 64 }).notNull(),
    issuedAt: timestamp('issued_at', { withTimezone: true, mode: 'date' }).notNull(),
    issuedByUserId: uuid('issued_by_user_id').references(() => profiles.id, { onDelete: 'set null' }),
    revokedAt: timestamp('revoked_at', { withTimezone: true, mode: 'date' }),
    revokedByUserId: uuid('revoked_by_user_id').references(() => profiles.id, { onDelete: 'set null' }),
    revocationReason: text('revocation_reason'),
    reissuedFromCertificateId: uuid('reissued_from_certificate_id'),
    documentStatus: varchar('document_status', { length: 20 }).notNull().default('pending'),
    documentBucket: varchar('document_bucket', { length: 64 }),
    documentStoragePath: text('document_storage_path'),
    documentError: text('document_error'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('certificates_public_number_unique').on(table.publicNumber),
    uniqueIndex('certificates_one_issued_per_artwork')
      .on(table.artworkId)
      .where(sql`${table.status} = 'issued'`),
    index('certificates_artwork_id_idx').on(table.artworkId),
    index('certificates_status_idx').on(table.status),
  ],
);

export const certificateEvents = pgTable(
  'certificate_events',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    certificateId: uuid('certificate_id')
      .notNull()
      .references(() => certificates.id, { onDelete: 'restrict' }),
    eventType: varchar('event_type', { length: 40 }).notNull(),
    actorUserId: uuid('actor_user_id').references(() => profiles.id, { onDelete: 'set null' }),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('certificate_events_certificate_id_idx').on(table.certificateId),
    index('certificate_events_created_at_idx').on(table.createdAt),
  ],
);

export const certificateVerifyAttempts = pgTable(
  'certificate_verify_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    clientKey: varchar('client_key', { length: 64 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('certificate_verify_attempts_client_created_idx').on(table.clientKey, table.createdAt),
  ],
);

export default certificates;
