import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { inArray } from 'drizzle-orm';
import { client, db } from '../src/config/database.js';
import { artforms } from '../src/db/schema/index.js';
import {
  assertCoverStoragePathForArtform,
  artformCoverStoragePath,
} from '../src/lib/artform-cover.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import { ApiError } from '../src/utils/ApiError.js';
import { uniqueSlug } from '../src/utils/slug.js';
import { artformBody, artformUpdateBody } from '../src/validators/catalog.validators.js';
import { api, stopTestServer } from './helpers/http.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const customerId = '11111111-1111-4111-8111-111111111111';
const adminId = '22222222-2222-4222-8222-222222222222';
const missingId = '99999999-9999-4999-8999-999999999999';

function mockIdentity(actorAdminId = adminId) {
  setAuthDependencies({
    verifyAccessToken: async (token) => {
      if (token === 'customer-token') {
        return { userId: customerId, email: 'customer@example.com', fullName: 'Customer' };
      }
      if (token === 'admin-token') {
        return { userId: actorAdminId, email: 'admin@example.com', fullName: 'Admin' };
      }
      throw new ApiError(401, 'Invalid or expired access token');
    },
    provisionIdentity: async () => {},
    loadProfileWithRoles: async (userId) => ({
      profile: { id: userId, fullName: userId === actorAdminId ? 'Admin' : 'Customer' },
      roles: userId === actorAdminId ? ['customer', 'admin'] : ['customer'],
    }),
  });
}

async function databaseReady() {
  const health = await api('/api/v1/health/db');
  return health.status === 200;
}

afterEach(() => {
  resetAuthDependencies();
});

after(async () => {
  await stopTestServer();
});

test('artform cover migration adds a nullable cover path without rewriting existing rows', () => {
  const sql = fs.readFileSync(
    path.join(backendRoot, 'src/db/migrations/0017_artform_cover_images.sql'),
    'utf8',
  );
  const journal = JSON.parse(
    fs.readFileSync(path.join(backendRoot, 'src/db/migrations/meta/_journal.json'), 'utf8'),
  );
  const snapshot = JSON.parse(
    fs.readFileSync(path.join(backendRoot, 'src/db/migrations/meta/0017_snapshot.json'), 'utf8'),
  );
  assert.match(sql, /ALTER TABLE "artforms" ADD COLUMN "cover_image_path" text/);
  assert.doesNotMatch(sql, /NOT NULL/);
  assert.doesNotMatch(sql, /UPDATE "artforms"/);
  assert.equal(journal.entries[17]?.tag, '0017_artform_cover_images');
  assert.equal(
    snapshot.tables['public.artforms'].columns.cover_image_path.notNull,
    false,
  );
});

test('cover path helper stores under artforms/{artformId}/cover.{ext}', () => {
  const artformId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const uniqueId = '11111111-1111-4111-8111-111111111111';
  assert.equal(
    artformCoverStoragePath(artformId, 'hero.PNG', uniqueId),
    `artforms/${artformId}/cover-${uniqueId}.png`,
  );
  assert.equal(
    artformCoverStoragePath(artformId, 'hero.JPEG', uniqueId),
    `artforms/${artformId}/cover-${uniqueId}.jpg`,
  );
  assert.match(
    artformCoverStoragePath(artformId, 'hero.PNG'),
    new RegExp(`^artforms/${artformId}/cover-[0-9a-f-]+\\.png$`),
  );
  assert.doesNotThrow(() => assertCoverStoragePathForArtform(artformId, `artforms/${artformId}/cover.jpg`));
  assert.doesNotThrow(() => assertCoverStoragePathForArtform(
    artformId,
    `artforms/${artformId}/cover-${uniqueId}.jpg`,
  ));
  assert.throws(
    () => assertCoverStoragePathForArtform(artformId, `${artformId}/cover.jpg`),
    (error) => error.statusCode === 400,
  );
  assert.throws(
    () => assertCoverStoragePathForArtform(artformId, `artforms/${artformId}/../secret.jpg`),
    (error) => error.statusCode === 400,
  );
  assert.throws(
    () => assertCoverStoragePathForArtform(artformId, 'collections/cover.jpg'),
    (error) => error.statusCode === 400,
  );
});

test('artform create rejects a cover path and update allows clearing it', () => {
  assert.equal(artformBody.safeParse({ name: 'Banithani' }).success, true);
  assert.equal(artformUpdateBody.safeParse({}).success, true);
  assert.equal(artformUpdateBody.parse({ coverImagePath: null }).coverImagePath, null);
  assert.equal(artformUpdateBody.parse({}).exhibition, undefined);
  assert.equal(artformUpdateBody.parse({ exhibition: '' }).exhibition, null);
});

test('customers cannot mutate artform covers', async () => {
  mockIdentity();
  const create = await api('/api/v1/admin/artforms', {
    method: 'POST',
    headers: { Authorization: 'Bearer customer-token' },
    body: { name: 'Forbidden artform' },
  });
  assert.equal(create.status, 403);

  const list = await api('/api/v1/admin/artforms', {
    headers: { Authorization: 'Bearer customer-token' },
  });
  assert.equal(list.status, 403);

  const patch = await api(`/api/v1/admin/artforms/${missingId}`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer customer-token' },
    body: { coverImagePath: null },
  });
  assert.equal(patch.status, 403);
});

test('unauthenticated callers cannot list or edit admin artforms', async () => {
  const list = await api('/api/v1/admin/artforms');
  assert.equal(list.status, 401);
  const patch = await api(`/api/v1/admin/artforms/${missingId}`, {
    method: 'PATCH',
    body: { coverImagePath: null },
  });
  assert.equal(patch.status, 401);
});

test('admins can attach, replace and remove artform covers without changing slugs', async (t) => {
  if (!await databaseReady()) {
    t.skip('database is not reachable from this environment');
    return;
  }

  const [adminRow] = await client`
    SELECT user_id
    FROM public.user_roles
    WHERE role = 'admin'
    LIMIT 1
  `;
  if (!adminRow?.user_id) {
    t.skip('no admin profile exists in this database');
    return;
  }

  mockIdentity(adminRow.user_id);
  const suffix = uniqueSlug('artform-cover');
  const createdIds = [];

  try {
    const rejectedCover = await api('/api/v1/admin/artforms', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        name: `Covered ${suffix}`,
        coverImagePath: 'artforms/cover.jpg',
      },
    });
    assert.equal(rejectedCover.status, 400);

    const created = await api('/api/v1/admin/artforms', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: { name: `Covered ${suffix}`, exhibition: 'gilded-edit' },
    });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    createdIds.push(created.json.data.id);
    assert.equal(created.json.data.coverImagePath, null);
    const originalSlug = created.json.data.slug;

    const publicBefore = await api('/api/v1/artforms');
    assert.equal(publicBefore.status, 200);
    const listedBefore = (publicBefore.json.data || []).find((item) => item.id === created.json.data.id);
    assert.equal(Boolean(listedBefore), true);
    assert.equal(listedBefore.coverImagePath, null);
    assert.equal(listedBefore.sortOrder, undefined);
    assert.equal(listedBefore.isActive, undefined);

    const firstPath = `artforms/${created.json.data.id}/cover.jpg`;
    const attached = await api(`/api/v1/admin/artforms/${created.json.data.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer admin-token' },
      body: { coverImagePath: firstPath },
    });
    assert.equal(attached.status, 200, JSON.stringify(attached.json));
    assert.equal(attached.json.data.coverImagePath, firstPath);
    assert.equal(attached.json.data.slug, originalSlug);
    assert.equal(attached.json.data.exhibition, 'gilded-edit');

    const publicCovered = await api('/api/v1/artforms');
    const listedCovered = (publicCovered.json.data || []).find((item) => item.id === created.json.data.id);
    assert.equal(listedCovered.coverImagePath, firstPath);
    assert.equal(listedCovered.sortOrder, undefined);

    const replacement = `artforms/${created.json.data.id}/cover-11111111-1111-4111-8111-111111111111.webp`;
    const replaced = await api(`/api/v1/admin/artforms/${created.json.data.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer admin-token' },
      body: { coverImagePath: replacement },
    });
    assert.equal(replaced.status, 200, JSON.stringify(replaced.json));
    assert.equal(replaced.json.data.coverImagePath, replacement);
    assert.equal(replaced.json.data.slug, originalSlug);

    const invalidCover = await api(`/api/v1/admin/artforms/${created.json.data.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer admin-token' },
      body: { coverImagePath: 'artworks/cover.jpg' },
    });
    assert.equal(invalidCover.status, 400);

    const afterInvalid = await api(`/api/v1/admin/artforms/${created.json.data.id}`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(afterInvalid.json.data.coverImagePath, replacement);
    assert.equal(afterInvalid.json.data.slug, originalSlug);

    const removed = await api(`/api/v1/admin/artforms/${created.json.data.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer admin-token' },
      body: { coverImagePath: null },
    });
    assert.equal(removed.status, 200, JSON.stringify(removed.json));
    assert.equal(removed.json.data.coverImagePath, null);
    assert.equal(removed.json.data.slug, originalSlug);

    const publicAfter = await api('/api/v1/artforms');
    const listedAfter = (publicAfter.json.data || []).find((item) => item.id === created.json.data.id);
    assert.equal(listedAfter.coverImagePath, null);
  } finally {
    if (createdIds.length > 0) {
      await db.delete(artforms).where(inArray(artforms.id, createdIds));
    }
  }
});
