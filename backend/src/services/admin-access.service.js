import { desc, eq, sql } from 'drizzle-orm';
import { db } from '../config/database.js';
import { adminEmailGrants, profiles, userRoles } from '../db/schema/index.js';
import { normalizeAdminEmail } from '../lib/admin-email.js';
import { ApiError } from '../utils/ApiError.js';
import { isAdminGrantSchemaUnavailable, isLastAdminProtected, isUniqueViolation } from '../utils/pg-error.js';
import { writeAuditLog } from './audit.service.js';

function grantStatus(grant) {
  return grant.activatedUserId ? 'active' : 'pending';
}

function presentGrant(grant, { currentUserId, currentEmail, adminCount }) {
  const status = grantStatus(grant);
  const isCurrent = grant.activatedUserId === currentUserId
    || (!grant.activatedUserId && grant.email === currentEmail);
  const lastAdmin = adminCount <= 1 && status === 'active';
  return {
    id: grant.id,
    email: grant.email,
    status,
    grantedBy: grant.grantedBy
      ? {
        id: grant.grantedBy,
        fullName: grant.grantedByName || null,
      }
      : null,
    createdAt: grant.createdAt,
    activatedAt: grant.activatedAt || null,
    activatedUserId: grant.activatedUserId || null,
    isCurrent,
    canRevoke: !lastAdmin,
  };
}

async function countAdministrators(executor = db) {
  const [row] = await executor
    .select({ count: sql`count(*)::int`.as('count') })
    .from(userRoles)
    .where(eq(userRoles.role, 'admin'));
  return Number(row?.count || 0);
}

async function loadGrantRows(executor = db) {
  return executor
    .select({
      id: adminEmailGrants.id,
      email: adminEmailGrants.email,
      grantedBy: adminEmailGrants.grantedBy,
      grantedByName: profiles.fullName,
      activatedUserId: adminEmailGrants.activatedUserId,
      createdAt: adminEmailGrants.createdAt,
      activatedAt: adminEmailGrants.activatedAt,
    })
    .from(adminEmailGrants)
    .leftJoin(profiles, eq(profiles.id, adminEmailGrants.grantedBy))
    .orderBy(desc(adminEmailGrants.createdAt));
}

function translateGrantSchemaError(error) {
  if (isAdminGrantSchemaUnavailable(error)) {
    throw new ApiError(503, 'Administrator grants are not available yet.');
  }
  return error;
}

export async function listAdministratorGrants({ currentUserId, currentEmail } = {}) {
  const parsedCurrent = normalizeAdminEmail(currentEmail);
  const email = parsedCurrent.ok ? parsedCurrent.email : null;
  let rows;
  let adminCount;
  try {
    [rows, adminCount] = await Promise.all([
      loadGrantRows(),
      countAdministrators(),
    ]);
  } catch (error) {
    throw translateGrantSchemaError(error);
  }

  return {
    items: rows.map((grant) => presentGrant(grant, {
      currentUserId,
      currentEmail: email,
      adminCount,
    })),
    adminCount,
  };
}

export async function createAdministratorGrant({ email, actorUserId, actorEmail }) {
  const parsed = normalizeAdminEmail(email);
  if (!parsed.ok) {
    throw new ApiError(400, parsed.error);
  }

  const actorParsed = normalizeAdminEmail(actorEmail);
  const isSelf = actorParsed.ok && actorParsed.email === parsed.email;

  try {
    return await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(adminEmailGrants)
        .values({
          email: parsed.email,
          grantedBy: actorUserId || null,
          activatedUserId: isSelf ? actorUserId : null,
          activatedAt: isSelf ? new Date() : null,
        })
        .returning();

      if (isSelf) {
        await tx.execute(sql`SELECT public.provision_admin_role(${actorUserId})`);
      }

      await writeAuditLog({
        actorUserId,
        action: 'admin.grant',
        entityType: 'admin_email_grant',
        entityId: created.id,
        metadata: {
          email: parsed.email,
          self: isSelf,
        },
        executor: tx,
      });

      const [withName] = await tx
        .select({
          id: adminEmailGrants.id,
          email: adminEmailGrants.email,
          grantedBy: adminEmailGrants.grantedBy,
          grantedByName: profiles.fullName,
          activatedUserId: adminEmailGrants.activatedUserId,
          createdAt: adminEmailGrants.createdAt,
          activatedAt: adminEmailGrants.activatedAt,
        })
        .from(adminEmailGrants)
        .leftJoin(profiles, eq(profiles.id, adminEmailGrants.grantedBy))
        .where(eq(adminEmailGrants.id, created.id))
        .limit(1);

      const adminCount = await countAdministrators(tx);
      return presentGrant(withName || created, {
        currentUserId: actorUserId,
        currentEmail: actorParsed.ok ? actorParsed.email : null,
        adminCount,
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError(409, 'An administrator grant already exists for this email.');
    }
    throw translateGrantSchemaError(error);
  }
}

export async function revokeAdministratorGrant({ grantId, actorUserId }) {
  try {
    return await db.transaction(async (tx) => {
      const [grant] = await tx
        .select()
        .from(adminEmailGrants)
        .where(eq(adminEmailGrants.id, grantId))
        .limit(1)
        .for('update');

      if (!grant) {
        throw new ApiError(404, 'Administrator grant not found.');
      }

      if (grant.activatedUserId) {
        await tx.execute(sql`SELECT public.revoke_admin_role(${grant.activatedUserId})`);
      }

      await tx.delete(adminEmailGrants).where(eq(adminEmailGrants.id, grantId));

      await writeAuditLog({
        actorUserId,
        action: 'admin.revoke',
        entityType: 'admin_email_grant',
        entityId: grant.id,
        metadata: {
          email: grant.email,
          activatedUserId: grant.activatedUserId || null,
        },
        executor: tx,
      });

      return {
        id: grant.id,
        revoked: true,
      };
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (isLastAdminProtected(error)) {
      throw new ApiError(409, 'The last administrator cannot be revoked.');
    }
    throw translateGrantSchemaError(error);
  }
}

export default {
  listAdministratorGrants,
  createAdministratorGrant,
  revokeAdministratorGrant,
};
