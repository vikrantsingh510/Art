import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import { ADMIN_EMAIL_DOMAIN_ERROR, normalizeAdminEmail } from '../src/lib/admin-email.js';
import { activateMatchingAdminGrant } from '../src/services/identity.service.js';
import { ApiError } from '../src/utils/ApiError.js';
import { isAdminGrantSchemaUnavailable, isLastAdminProtected } from '../src/utils/pg-error.js';
import { api, stopTestServer } from './helpers/http.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const customerId = '11111111-1111-4111-8111-111111111111';
const adminId = '22222222-2222-4222-8222-222222222222';
const grantId = '33333333-3333-4333-8333-333333333333';

function thenable(value) {
  return {
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
}

function mockAdmin() {
  setAuthDependencies({
    verifyAccessToken: async (token) => {
      if (token !== 'admin-token') {
        throw new ApiError(401, 'Invalid or expired access token');
      }
      return { userId: adminId, email: 'owner@gmail.com', fullName: 'Owner' };
    },
    provisionIdentity: async () => {},
    loadProfileWithRoles: async () => ({
      profile: { id: adminId, fullName: 'Owner' },
      roles: ['customer', 'admin'],
    }),
  });
}

function mockCustomer() {
  setAuthDependencies({
    verifyAccessToken: async (token) => {
      if (token !== 'customer-token') {
        throw new ApiError(401, 'Invalid or expired access token');
      }
      return { userId: customerId, email: 'customer@gmail.com', fullName: 'Customer' };
    },
    provisionIdentity: async () => {},
    loadProfileWithRoles: async () => ({
      profile: { id: customerId, fullName: 'Customer' },
      roles: ['customer'],
    }),
  });
}

afterEach(() => {
  resetAuthDependencies();
});

after(async () => {
  await stopTestServer();
});

test('normalizeAdminEmail trims, lowercases and enforces Gmail domains', () => {
  assert.deepEqual(normalizeAdminEmail('  Name.Plus@Gmail.COM  '), { ok: true, email: 'name.plus@gmail.com' });
  assert.equal(normalizeAdminEmail('user@googlemail.com').ok, true);
  assert.equal(normalizeAdminEmail('user+tag@gmail.com').ok, true);
  assert.equal(normalizeAdminEmail('').error, 'Enter an email address.');
  assert.equal(normalizeAdminEmail('not-an-email').ok, false);
  assert.equal(normalizeAdminEmail('user@example.com').error, ADMIN_EMAIL_DOMAIN_ERROR);
  assert.equal(normalizeAdminEmail('user@google.com').ok, false);
  assert.equal(normalizeAdminEmail('user@gmail.com.evil.com').ok, false);
});

test('isLastAdminProtected recognises the database raise', () => {
  assert.equal(isLastAdminProtected({ code: 'P0001', message: 'Cannot revoke the last administrator' }), true);
  assert.equal(isLastAdminProtected({ message: 'Cannot revoke the last administrator' }), true);
  assert.equal(isLastAdminProtected({ code: '23505' }), false);
});

test('unauthenticated administrator routes return 401', async () => {
  const list = await api('/api/v1/admin/administrators');
  const create = await api('/api/v1/admin/administrators', {
    method: 'POST',
    body: { email: 'new@gmail.com' },
  });
  const revoke = await api(`/api/v1/admin/administrators/${grantId}`, { method: 'DELETE' });
  assert.equal(list.status, 401);
  assert.equal(create.status, 401);
  assert.equal(revoke.status, 401);
});

test('customers cannot list, grant or revoke administrators', async () => {
  mockCustomer();
  const list = await api('/api/v1/admin/administrators', {
    headers: { Authorization: 'Bearer customer-token' },
  });
  const create = await api('/api/v1/admin/administrators', {
    method: 'POST',
    headers: { Authorization: 'Bearer customer-token' },
    body: { email: 'new@gmail.com', isAdmin: true, roles: ['admin'] },
  });
  const revoke = await api(`/api/v1/admin/administrators/${grantId}`, {
    method: 'DELETE',
    headers: { Authorization: 'Bearer customer-token' },
  });
  assert.equal(list.status, 403);
  assert.equal(create.status, 403);
  assert.equal(revoke.status, 403);
});

test('invalid and non-gmail grants return 400 for an administrator', async () => {
  mockAdmin();
  const empty = await api('/api/v1/admin/administrators', {
    method: 'POST',
    headers: { Authorization: 'Bearer admin-token' },
    body: { email: '   ' },
  });
  const malformed = await api('/api/v1/admin/administrators', {
    method: 'POST',
    headers: { Authorization: 'Bearer admin-token' },
    body: { email: 'not-an-email' },
  });
  const domain = await api('/api/v1/admin/administrators', {
    method: 'POST',
    headers: { Authorization: 'Bearer admin-token' },
    body: { email: 'someone@outlook.com' },
  });
  const forged = await api('/api/v1/admin/administrators', {
    method: 'POST',
    headers: { Authorization: 'Bearer admin-token' },
    body: { email: 'ok@gmail.com', isAdmin: true, roles: ['admin'] },
  });
  assert.equal(empty.status, 400);
  assert.equal(malformed.status, 400);
  assert.equal(domain.status, 400);
  assert.match(String(domain.json?.error?.message || ''), /Gmail/i);
  assert.equal(forged.status, 400);
});

test('unknown grant id returns 400 for a non-uuid and 404 path uses uuid validation', async () => {
  mockAdmin();
  const badId = await api('/api/v1/admin/administrators/not-a-uuid', {
    method: 'DELETE',
    headers: { Authorization: 'Bearer admin-token' },
  });
  assert.equal(badId.status, 400);
});

test('activation uses verified Auth email and provision_admin_role, never client email', async () => {
  const identity = fs.readFileSync(path.join(backendRoot, 'src/services/identity.service.js'), 'utf8');
  const middleware = fs.readFileSync(path.join(backendRoot, 'src/middlewares/auth.middleware.js'), 'utf8');
  const controller = fs.readFileSync(path.join(backendRoot, 'src/controllers/auth.controller.js'), 'utf8');

  assert.match(middleware, /await activateGrantSafely\(identity\)/);
  assert.match(middleware, /email: identity\.email/);
  assert.doesNotMatch(middleware, /req\.body\.email/);
  assert.match(identity, /SELECT public\.provision_admin_role\(\$\{userId\}\)/);
  assert.doesNotMatch(identity, /insert\(userRoles\)/);
  assert.doesNotMatch(identity, /VIEWING_ADMIN_EMAIL|COMMISSION_ADMIN_EMAIL/);
  assert.doesNotMatch(controller, /req\.body\.roles|req\.body\.isAdmin/);
});

test('missing admin_email_grants does not fail /auth/me', async () => {
  setAuthDependencies({
    verifyAccessToken: async () => ({
      userId: customerId,
      email: 'tsinghvishall@gmail.com',
      fullName: 'Customer',
    }),
    provisionIdentity: async () => {},
    activateAdminGrant: async () => {
      throw new Error('Failed query: select from "admin_email_grants" for update');
    },
    loadProfileWithRoles: async () => ({
      profile: { id: customerId, fullName: 'Customer' },
      roles: ['customer'],
    }),
  });

  const me = await api('/api/v1/auth/me', {
    headers: { Authorization: 'Bearer customer-token' },
  });
  assert.equal(me.status, 200);
  assert.equal(me.json.data.isAdmin, false);
  assert.equal(me.json.data.email, 'tsinghvishall@gmail.com');
});

test('activateMatchingAdminGrant fails closed when the grant table is missing', async () => {
  const missing = Object.assign(
    new Error('Failed query: select "id" from "admin_email_grants" where "email" = $1'),
    { code: '42P01' },
  );
  const executor = {
    async transaction() {
      throw missing;
    },
  };

  assert.equal(isAdminGrantSchemaUnavailable(missing), true);
  assert.equal(await activateMatchingAdminGrant({
    userId: customerId,
    email: 'user@gmail.com',
  }, { executor }), null);
});

test('activateMatchingAdminGrant ignores non-gmail and missing grants', async () => {
  const calls = [];
  const executor = {
    async transaction(callback) {
      calls.push('tx');
      return callback({
        select() { throw new Error('should not query grants'); },
      });
    },
  };

  assert.equal(await activateMatchingAdminGrant({ userId: adminId, email: 'user@outlook.com' }, { executor }), null);
  assert.equal(await activateMatchingAdminGrant({ userId: adminId, email: '' }, { executor }), null);
  assert.equal(await activateMatchingAdminGrant({ userId: null, email: 'user@gmail.com' }, { executor }), null);
  assert.equal(calls.length, 0);
});

test('activateMatchingAdminGrant provisions admin for a matching unused grant', async () => {
  const executes = [];
  const updates = [];
  const audits = [];
  const grant = {
    id: grantId,
    email: 'newadmin@gmail.com',
    activatedUserId: null,
    grantedBy: adminId,
  };
  const executor = {
    async transaction(callback) {
      const tx = {
        select() {
          const query = {
            from() { return query; },
            where() { return query; },
            limit() { return query; },
            for() { return query; },
            then(resolve, reject) {
              return Promise.resolve([grant]).then(resolve, reject);
            },
          };
          return query;
        },
        execute(query) {
          executes.push(query);
          return Promise.resolve({ rows: [] });
        },
        update() {
          return {
            set(values) {
              updates.push(values);
              return this;
            },
            where() { return this; },
            returning() {
              return thenable([{ ...grant, activatedUserId: customerId, activatedAt: new Date() }]);
            },
          };
        },
        insert(table) {
          return {
            values(values) {
              if (values?.action) {
                audits.push(values);
              }
              return this;
            },
            then(resolve, reject) {
              return Promise.resolve({ rowCount: 1 }).then(resolve, reject);
            },
          };
        },
      };
      return callback(tx);
    },
  };

  const result = await activateMatchingAdminGrant({
    userId: customerId,
    email: '  NewAdmin@Gmail.com ',
  }, { executor });

  assert.equal(result.activatedUserId, customerId);
  assert.equal(executes.length, 1);
  assert.equal(updates.length, 1);
  assert.equal(updates[0].activatedUserId, customerId);
  assert.equal(audits[0]?.action, 'admin.activate');
});

test('activateMatchingAdminGrant does not rebind a grant already claimed by another user', async () => {
  const executes = [];
  const grant = {
    id: grantId,
    email: 'newadmin@gmail.com',
    activatedUserId: adminId,
  };
  const executor = {
    async transaction(callback) {
      const tx = {
        select() {
          const query = {
            from() { return query; },
            where() { return query; },
            limit() { return query; },
            for() { return query; },
            then(resolve, reject) {
              return Promise.resolve([grant]).then(resolve, reject);
            },
          };
          return query;
        },
        execute(query) {
          executes.push(query);
          return Promise.resolve({ rows: [] });
        },
      };
      return callback(tx);
    },
  };

  const result = await activateMatchingAdminGrant({
    userId: customerId,
    email: 'newadmin@gmail.com',
  }, { executor });
  assert.equal(result, null);
  assert.equal(executes.length, 0);
});

test('matching login activates admin on /auth/me without trusting body flags', async () => {
  let roles = ['customer'];
  setAuthDependencies({
    verifyAccessToken: async (token) => {
      if (token !== 'invitee-token') {
        throw new ApiError(401, 'Invalid or expired access token');
      }
      return { userId: customerId, email: 'newadmin@gmail.com', fullName: 'Invitee' };
    },
    provisionIdentity: async () => {},
    activateAdminGrant: async ({ email }) => {
      if (email === 'newadmin@gmail.com') {
        roles = ['customer', 'admin'];
      }
    },
    loadProfileWithRoles: async () => ({
      profile: { id: customerId, fullName: 'Invitee' },
      roles,
    }),
  });

  const wrong = await api('/api/v1/auth/me', {
    headers: { Authorization: 'Bearer invitee-token' },
  });
  assert.equal(wrong.status, 200);
  assert.equal(wrong.json.data.isAdmin, true);
  assert.deepEqual(wrong.json.data.roles, ['customer', 'admin']);

  const patched = await api('/api/v1/auth/me', {
    method: 'PATCH',
    headers: { Authorization: 'Bearer invitee-token' },
    body: { fullName: 'Invitee', isAdmin: false, roles: ['customer'] },
  });
  assert.equal(patched.status, 400);
});

test('wrong Google email does not receive admin from a pending grant mock', async () => {
  setAuthDependencies({
    verifyAccessToken: async () => ({
      userId: customerId,
      email: 'other@gmail.com',
      fullName: 'Other',
    }),
    provisionIdentity: async () => {},
    activateAdminGrant: async () => null,
    loadProfileWithRoles: async () => ({
      profile: { id: customerId, fullName: 'Other' },
      roles: ['customer'],
    }),
  });

  const me = await api('/api/v1/auth/me', {
    headers: { Authorization: 'Bearer anything' },
  });
  assert.equal(me.status, 200);
  assert.equal(me.json.data.isAdmin, false);
});

test('revoked administrator loses admin on the next protected request', async () => {
  let roles = ['customer', 'admin'];
  setAuthDependencies({
    verifyAccessToken: async (token) => {
      if (token !== 'admin-token') {
        throw new ApiError(401, 'Invalid or expired access token');
      }
      return { userId: adminId, email: 'owner@gmail.com', fullName: 'Owner' };
    },
    provisionIdentity: async () => {},
    loadProfileWithRoles: async () => ({
      profile: { id: adminId, fullName: 'Owner' },
      roles,
    }),
  });

  const allowed = await api('/api/v1/admin/ping', {
    headers: { Authorization: 'Bearer admin-token' },
  });
  assert.equal(allowed.status, 200);

  roles = ['customer'];
  const revoked = await api('/api/v1/admin/administrators', {
    headers: { Authorization: 'Bearer admin-token' },
  });
  assert.equal(revoked.status, 403);
});

test('forward-only 0028 provisions admin role without granting user_roles INSERT', () => {
  const migrationsDir = path.join(backendRoot, 'src/db/migrations');
  const sql = fs.readFileSync(path.join(migrationsDir, '0028_admin_email_grants.sql'), 'utf8');
  const storage = fs.readFileSync(path.join(migrationsDir, '0029_storage_admin_private_buckets.sql'), 'utf8');
  const journal = JSON.parse(fs.readFileSync(path.join(migrationsDir, 'meta/_journal.json'), 'utf8'));
  const hardening = fs.readFileSync(path.join(migrationsDir, '0005_security_hardening.sql'), 'utf8');

  const entry0028 = journal.entries.find((entry) => entry.tag === '0028_admin_email_grants');
  const entry0029 = journal.entries.find((entry) => entry.tag === '0029_storage_admin_private_buckets');
  assert.equal(entry0028?.idx, 28);
  assert.equal(entry0029?.idx, 29);
  assert.equal(journal.entries.at(-1).tag, '0029_storage_admin_private_buckets');
  assert.match(sql, /CREATE TABLE "admin_email_grants"/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.provision_admin_role\(p_user_id uuid\)/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.revoke_admin_role\(p_user_id uuid\)/);
  assert.match(sql, /SECURITY DEFINER/);
  assert.match(sql, /SET search_path = pg_catalog, public/);
  assert.match(sql, /VALUES \(p_user_id, 'admin'\)/);
  assert.match(sql, /ON CONFLICT \(user_id, role\) DO NOTHING/);
  assert.match(sql, /pg_advisory_xact_lock\(hashtext\('art_nzuri\.revoke_admin_role'\)\)/);
  assert.match(sql, /WHERE role = 'admin'\s+FOR UPDATE/);
  assert.match(sql, /SELECT COUNT\(\*\)::integer\s+INTO admin_count\s+FROM public\.user_roles/);
  assert.match(sql, /Cannot revoke the last administrator/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.provision_admin_role\(uuid\) TO maison_app/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.revoke_admin_role\(uuid\) TO maison_app/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.provision_admin_role\(uuid\) FROM PUBLIC, anon, authenticated, service_role/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.revoke_admin_role\(uuid\) FROM PUBLIC, anon, authenticated, service_role/);
  assert.doesNotMatch(sql, /GRANT (INSERT|UPDATE|DELETE) ON TABLE "user_roles"/);
  assert.doesNotMatch(sql, /GRANT INSERT ON TABLE "user_roles"/);
  assert.doesNotMatch(sql, /TO authenticated/);
  assert.doesNotMatch(sql, /ALTER TABLE "profiles"/);
  assert.match(hardening, /GRANT SELECT ON TABLE "user_roles" TO maison_app/);
  assert.match(storage, /Admins can upload private artwork media/);
  assert.match(storage, /public\.current_user_is_admin\(\)/);
  assert.doesNotMatch(storage, /app_metadata/);
  assert.doesNotMatch(storage, /TO anon/);
  assert.match(storage, /artwork-videos/);
  assert.match(storage, /artwork-documents/);
  assert.doesNotMatch(storage, /bucket_id = 'artwork-images'[\s\S]*FOR SELECT[\s\S]*anon/);
});
