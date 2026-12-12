import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'url';
import {
  adminHandSigns,
  assertHandSignCoordinate,
  assertHandSignDetailPath,
  publicHandSigns,
} from '../src/lib/artwork-hand-signs.js';
import { artworkHandSignsPutBody } from '../src/validators/artwork-hand-signs.validators.js';
import { artworkListQuery } from '../src/validators/artwork.validators.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import {
  resetStorageConstraintsDependencies,
  setStorageConstraintsDependencies,
} from '../src/services/storage-constraints.service.js';
import { client } from '../src/config/database.js';
import { ApiError } from '../src/utils/ApiError.js';
import { api, stopTestServer } from './helpers/http.js';

const bucketConstraints = {
  id: 'artwork-images',
  file_size_limit: 10_485_760,
  allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
};

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const customerId = '11111111-1111-4111-8111-111111111111';
const adminId = '22222222-2222-4222-8222-222222222222';
const artworkId = '44444444-4444-4444-8444-444444444444';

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

function point(overrides = {}) {
  return {
    key: 'living-line',
    x: 30,
    y: 52,
    title: 'A living line',
    body: 'Outlines swell with the brush on this original.',
    published: true,
    ...overrides,
  };
}

afterEach(() => {
  resetAuthDependencies();
  resetStorageConstraintsDependencies();
});

after(async () => {
  await stopTestServer();
});

test('hand-signs migration is forward-only and does not seed inspection points', () => {
  const sql = fs.readFileSync(path.join(backendRoot, 'src/db/migrations/0026_artwork_hand_signs.sql'), 'utf8');
  const journal = JSON.parse(
    fs.readFileSync(path.join(backendRoot, 'src/db/migrations/meta/_journal.json'), 'utf8'),
  );
  assert.match(sql, /CREATE TABLE "artwork_hand_signs"/);
  assert.match(sql, /artwork_hand_signs_artwork_key_unique/);
  assert.match(sql, /artwork_hand_signs_x_range/);
  assert.match(sql, /ON DELETE cascade/);
  assert.match(sql, /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "artwork_hand_signs" TO maison_app/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.doesNotMatch(sql, /INSERT INTO "artwork_hand_signs"/);
  assert.doesNotMatch(sql, /A living line|gold leaf/);
  assert.equal(journal.entries.at(-1).tag, '0029_storage_admin_private_buckets');
});

test('public payload includes published points only and omits draft coordinates', () => {
  const rows = [
    {
      id: 'pub',
      pointKey: 'living-line',
      x: '30.000',
      y: '52.000',
      title: 'A living line',
      body: 'Recorded on this original.',
      published: true,
      sortOrder: 0,
      detailStoragePath: `${artworkId}/detail.jpg`,
    },
    {
      id: 'draft',
      pointKey: 'draft-note',
      x: '12.000',
      y: '88.000',
      title: 'Draft observation',
      body: 'Not ready.',
      published: false,
      sortOrder: 1,
    },
  ];
  const published = publicHandSigns(rows);
  assert.equal(published.available, true);
  assert.equal(published.points.length, 1);
  assert.equal(published.points[0].key, 'living-line');
  assert.equal(published.points[0].x, 30);
  assert.equal('published' in published.points[0], false);
  assert.equal(publicHandSigns([rows[1]]), null);
  const admin = adminHandSigns(rows);
  assert.equal(admin.available, true);
  assert.equal(admin.points.length, 2);
  assert.equal(admin.points[1].published, false);
});

test('hand-sign validators reject invalid coordinates, urls and oversized lists', () => {
  assert.equal(artworkListQuery.safeParse({ handSigns: 'available' }).success, true);
  assert.equal(artworkListQuery.safeParse({ handSigns: 'draft' }).success, false);
  assert.equal(artworkHandSignsPutBody.safeParse({ points: [point()] }).success, true);
  assert.equal(artworkHandSignsPutBody.safeParse({ points: [point({ x: 101 })] }).success, false);
  assert.equal(artworkHandSignsPutBody.safeParse({ points: [point({ y: -1 })] }).success, false);
  assert.equal(artworkHandSignsPutBody.safeParse({
    points: [point({ detailStoragePath: 'https://cdn.example/detail.jpg' })],
  }).success, false);
  assert.equal(artworkHandSignsPutBody.safeParse({
    points: Array.from({ length: 13 }, (_, index) => point({ key: `point-${index + 1}` })),
  }).success, false);
  assert.throws(() => assertHandSignCoordinate(140, 'x'), (error) => error.statusCode === 400);
  assert.throws(
    () => assertHandSignDetailPath(artworkId, 'https://cdn.example/detail.jpg'),
    (error) => error.statusCode === 400,
  );
  assert.doesNotThrow(() => assertHandSignDetailPath(artworkId, `${artworkId}/hero.jpg`));
});

test('anonymous and customer callers cannot mutate inspection points', async () => {
  const anonymous = await api(`/api/v1/admin/artworks/${artworkId}/hand-signs`, {
    method: 'PUT',
    body: { points: [point()] },
  });
  mockIdentity();
  const customer = await api(`/api/v1/admin/artworks/${artworkId}/hand-signs`, {
    method: 'PUT',
    headers: { Authorization: 'Bearer customer-token' },
    body: { points: [point()] },
  });
  assert.equal(anonymous.status, 401);
  assert.equal(customer.status, 403);
});

test('admins receive validation errors for invalid inspection coordinates', async () => {
  mockIdentity();
  const response = await api(`/api/v1/admin/artworks/${artworkId}/hand-signs`, {
    method: 'PUT',
    headers: { Authorization: 'Bearer admin-token' },
    body: { points: [point({ x: 140 })] },
  });
  assert.equal(response.status, 400);
});

test('admin can publish artwork-specific inspection points and drafts stay off the public payload', async (t) => {
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    t.skip('database is not reachable from this environment');
    return;
  }
  try {
    await client`SELECT 1 FROM public.artwork_hand_signs LIMIT 1`;
  } catch {
    t.skip('artwork_hand_signs is not migrated in this environment');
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

  const stamp = Date.now();
  const created = await api('/api/v1/admin/artworks', {
    method: 'POST',
    headers: { Authorization: 'Bearer admin-token' },
    body: {
      title: `Hand signs verification ${stamp}`,
      slug: `hand-signs-verification-${stamp}`,
      artistName: 'Verification Atelier',
      pricePaise: 1000,
      status: 'draft',
    },
  });
  assert.equal(created.status, 201, created.json?.error?.message || 'artwork create failed');
  const lotId = created.json.data.id;
  assert.equal(created.json.data.handSigns.available, false);
  assert.equal(created.json.data.handSigns.points.length, 0);
  const headers = { Authorization: 'Bearer admin-token' };

  try {
    const saved = await api(`/api/v1/admin/artworks/${lotId}/hand-signs`, {
      method: 'PUT',
      headers,
      body: {
        points: [
          point({ key: 'living-line', published: true }),
          point({
            key: 'draft-note',
            title: 'Unpublished note',
            body: 'Not ready for collectors.',
            x: 12,
            y: 88,
            published: false,
          }),
        ],
      },
    });
    assert.equal(saved.status, 200, saved.json?.error?.message || 'hand-signs save failed');
    assert.equal(saved.json.data.handSigns.points.length, 2);
    assert.equal(saved.json.data.handSigns.available, true);

    const unpublished = await api(`/api/v1/artworks/${lotId}`);
    assert.equal(unpublished.status, 404);

    setStorageConstraintsDependencies({
      loadArtworkImagesBucket: async () => bucketConstraints,
    });
    const image = await api(`/api/v1/admin/artworks/${lotId}/images`, {
      method: 'POST',
      headers,
      body: {
        storagePath: `${lotId}/cover.jpg`,
        mimeType: 'image/jpeg',
        fileSizeBytes: 2048,
        isPrimary: true,
      },
    });
    assert.equal(image.status, 201, image.json?.error?.message || 'image register failed');
    const published = await api(`/api/v1/admin/artworks/${lotId}`, {
      method: 'PATCH',
      headers,
      body: { status: 'published' },
    });
    assert.equal(published.status, 200, published.json?.error?.message || 'publish failed');

    const publicLot = await api(`/api/v1/artworks/${lotId}`);
    assert.equal(publicLot.status, 200);
    assert.equal(publicLot.json.data.handSigns.available, true);
    assert.equal(publicLot.json.data.handSigns.points.length, 1);
    assert.equal(publicLot.json.data.handSigns.points[0].key, 'living-line');
    assert.equal(publicLot.json.data.handSigns.points.some((item) => item.key === 'draft-note'), false);
    assert.equal('published' in publicLot.json.data.handSigns.points[0], false);

    const listed = await api('/api/v1/artworks?handSigns=available&limit=100');
    assert.equal(listed.status, 200);
    assert.equal(listed.json.data.items.some((item) => item.id === lotId), true);

    const empty = await api(`/api/v1/admin/artworks/${lotId}/hand-signs`, {
      method: 'PUT',
      headers,
      body: { points: [] },
    });
    assert.equal(empty.status, 200);
    const publicEmpty = await api(`/api/v1/artworks/${lotId}`);
    assert.equal(publicEmpty.json.data.handSigns, null);
  } finally {
    await api(`/api/v1/admin/artworks/${lotId}/hand-signs`, {
      method: 'PUT',
      headers,
      body: { points: [] },
    });
    await api(`/api/v1/admin/artworks/${lotId}`, { method: 'DELETE', headers });
  }
});
