import { index, pgTable, timestamp, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { profiles } from './profiles.schema.js';

/**
 * Gmail allowlist for administrator access. Email is stored normalized
 * (trim + lowercase). `profiles` has no email column, so `activated_user_id`
 * records which Auth UUID claimed the grant after a verified Google sign-in.
 * `maison_app` must not INSERT into `user_roles`; admin rows go through
 * `provision_admin_role`.
 */
export const adminEmailGrants = pgTable(
  'admin_email_grants',
  {
    id: uuid('id').defaultRandom().primaryKey().notNull(),
    email: varchar('email', { length: 255 }).notNull(),
    grantedBy: uuid('granted_by').references(() => profiles.id, { onDelete: 'set null' }),
    activatedUserId: uuid('activated_user_id').references(() => profiles.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    activatedAt: timestamp('activated_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    uniqueIndex('admin_email_grants_email_unique').on(table.email),
    index('admin_email_grants_activated_user_id_idx').on(table.activatedUserId),
    index('admin_email_grants_granted_by_idx').on(table.grantedBy),
  ],
);
