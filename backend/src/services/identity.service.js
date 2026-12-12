import { and, eq, isNull, sql } from 'drizzle-orm';
import { db } from '../config/database.js';
import { adminEmailGrants, carts, profiles, userRoles, wishlists } from '../db/schema/index.js';
import { normalizeAdminEmail } from '../lib/admin-email.js';
import { isAdminGrantSchemaUnavailable } from '../utils/pg-error.js';
import { enqueueNotification } from './notification.service.js';
import { writeAuditLog } from './audit.service.js';

export async function provisionCustomerIdentity(
  { userId, fullName, email },
  { executor = db } = {},
) {
  await executor.transaction(async (tx) => {
    const [existing] = await tx
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.id, userId))
      .limit(1);

    if (existing) {
      return;
    }

    const inserted = await tx.insert(profiles).values({
      id: userId,
      fullName: fullName || null,
    }).onConflictDoNothing().returning({ id: profiles.id });

    await tx.execute(sql`SELECT public.provision_customer_role(${userId})`);

    await tx.insert(wishlists).values({
      userId,
    }).onConflictDoNothing();

    await tx.insert(carts).values({
      userId,
    }).onConflictDoNothing();

    if (inserted.length > 0) {
      await enqueueNotification({
        userId,
        eventType: 'customer.welcome',
        recipientEmail: email,
        payload: {
          fullName: fullName || null,
          email,
        },
        executor: tx,
      });
    }
  });
}

export async function getProfileWithRoles(userId) {
  const [profile] = await db.select().from(profiles).where(eq(profiles.id, userId)).limit(1);
  const roleRows = await db.select({
    role: userRoles.role,
  }).from(userRoles).where(eq(userRoles.userId, userId));

  return {
    profile: profile || null,
    roles: roleRows.map((row) => row.role),
  };
}

export async function activateMatchingAdminGrant(
  { userId, email },
  { executor = db } = {},
) {
  if (!userId) {
    return null;
  }

  const parsed = normalizeAdminEmail(email);
  if (!parsed.ok) {
    return null;
  }

  try {
    return await executor.transaction(async (tx) => {
      const [grant] = await tx
        .select()
        .from(adminEmailGrants)
        .where(eq(adminEmailGrants.email, parsed.email))
        .limit(1)
        .for('update');

      if (!grant) {
        return null;
      }

      if (grant.activatedUserId && grant.activatedUserId !== userId) {
        return null;
      }

      await tx.execute(sql`SELECT public.provision_admin_role(${userId})`);

      if (grant.activatedUserId === userId) {
        return grant;
      }

      const [updated] = await tx
        .update(adminEmailGrants)
        .set({
          activatedUserId: userId,
          activatedAt: new Date(),
        })
        .where(and(
          eq(adminEmailGrants.id, grant.id),
          isNull(adminEmailGrants.activatedUserId),
        ))
        .returning();

      if (!updated) {
        return { ...grant, activatedUserId: userId };
      }

      await writeAuditLog({
        actorUserId: userId,
        action: 'admin.activate',
        entityType: 'admin_email_grant',
        entityId: grant.id,
        metadata: {
          email: parsed.email,
          activatedUserId: userId,
        },
        executor: tx,
      });

      return updated;
    });
  } catch (error) {
    if (isAdminGrantSchemaUnavailable(error)) {
      return null;
    }
    throw error;
  }
}

export default {
  provisionCustomerIdentity,
  getProfileWithRoles,
  activateMatchingAdminGrant,
};
