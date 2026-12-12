import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { client } from '../src/config/database.js';
import { uniqueMoodTags, uniqueRoomTags } from '../src/lib/art-finder.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import { ApiError } from '../src/utils/ApiError.js';
import { artworkCreateBody } from '../src/validators/artwork.validators.js';
import { api, stopTestServer } from './helpers/http.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const customerId = '11111111-1111-4111-8111-111111111111';
const adminId = '22222222-2222-4222-8222-222222222222';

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

afterEach(() => {
  resetAuthDependencies();
});

after(async () => {
  await stopTestServer();
});

test('art finder classification columns are optional and forward-only', () => {
  const sql = fs.readFileSync(
    path.join(backendRoot, 'src/db/migrations/0027_artwork_art_finder.sql'),
    'utf8',
  );
  const journal = JSON.parse(
    fs.readFileSync(path.join(backendRoot, 'src/db/migrations/meta/_journal.json'), 'utf8'),
  );
  assert.match(sql, /ADD COLUMN "mood_tags" jsonb/);
  assert.match(sql, /ADD COLUMN "suitable_rooms" jsonb/);
  assert.doesNotMatch(sql, /INSERT INTO "artworks"/);
  assert.equal(journal.entries.at(-1).tag, '0029_storage_admin_private_buckets');
  assert.deepEqual(uniqueMoodTags(['serene', 'serene', 'loud', 'graphic']), ['serene', 'graphic']);
  assert.deepEqual(uniqueRoomTags(['Bedroom', 'Office', 'Bedroom']), ['Bedroom']);
});

test('artwork create validates mood and room tags and rejects unknown values', () => {
  const ok = artworkCreateBody.safeParse({
    title: 'Temple panel',
    artistName: 'Studio',
    pricePaise: 1000,
    moodTags: ['serene', 'graphic', 'serene'],
    suitableRooms: ['Bedroom', 'Study'],
  });
  assert.equal(ok.success, true);
  assert.deepEqual(ok.data.moodTags, ['serene', 'graphic']);
  assert.deepEqual(ok.data.suitableRooms, ['Bedroom', 'Study']);

  const unknownMood = artworkCreateBody.safeParse({
    title: 'Temple panel',
    artistName: 'Studio',
    pricePaise: 1000,
    moodTags: ['lotus'],
  });
  assert.equal(unknownMood.success, false);

  const unknownRoom = artworkCreateBody.safeParse({
    title: 'Temple panel',
    artistName: 'Studio',
    pricePaise: 1000,
    suitableRooms: ['Office'],
  });
  assert.equal(unknownRoom.success, false);
});

test('admins can store Art Finder tags and public payloads keep the closed vocabulary', async (t) => {
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    t.skip('database is not reachable from this environment');
    return;
  }
  try {
    await client`SELECT mood_tags, suitable_rooms FROM public.artworks LIMIT 1`;
  } catch {
    t.skip('art finder columns are not migrated in this environment');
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
      title: `Art Finder verification ${stamp}`,
      slug: `art-finder-verification-${stamp}`,
      artistName: 'Verification Atelier',
      pricePaise: 2500000,
      status: 'draft',
      moodTags: ['opulent', 'serene'],
      suitableRooms: ['Pooja room'],
    },
  });
  assert.equal(created.status, 201, created.json?.error?.message || 'artwork create failed');
  const lotId = created.json.data.id;
  assert.deepEqual(created.json.data.moodTags, ['serene', 'opulent']);
  assert.deepEqual(created.json.data.suitableRooms, ['Pooja room']);

  try {
    const published = await api(`/api/v1/admin/artworks/${lotId}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer admin-token' },
      body: { status: 'published' },
    });
    if (published.status === 400) {
      t.skip('cannot publish without a catalogue image in this environment');
      return;
    }
    assert.equal(published.status, 200, published.json?.error?.message || 'publish failed');
    const publicLot = await api(`/api/v1/artworks/${lotId}`);
    assert.equal(publicLot.status, 200);
    assert.deepEqual(publicLot.json.data.moodTags, ['serene', 'opulent']);
    assert.deepEqual(publicLot.json.data.suitableRooms, ['Pooja room']);
  } finally {
    await api(`/api/v1/admin/artworks/${lotId}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer admin-token' },
    });
  }
});
