import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { client } from '../src/config/database.js';
import { publicGuidedLook, serializeGuidedLookConfig } from '../src/lib/guided-look.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import { ApiError } from '../src/utils/ApiError.js';
import { artworkCreateBody, guidedLookConfig } from '../src/validators/artwork.validators.js';
import { api, stopTestServer } from './helpers/http.js';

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

test('guided look is an optional jsonb column with a forward-only migration', () => {
  const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const sql = fs.readFileSync(
    path.join(backendRoot, 'src/db/migrations/0014_artwork_guided_look.sql'),
    'utf8',
  );
  const journal = JSON.parse(
    fs.readFileSync(path.join(backendRoot, 'src/db/migrations/meta/_journal.json'), 'utf8'),
  );
  assert.match(sql, /ALTER TABLE "artworks" ADD COLUMN "guided_look" jsonb/);
  assert.doesNotMatch(sql, /NOT NULL/);
  assert.equal(journal.entries[14]?.tag, '0014_artwork_guided_look');
});

test('guided look config validates regions and is not required to publish', () => {
  const ok = guidedLookConfig.safeParse({
    steps: [{
      id: 'border',
      title: 'The border',
      description: 'A painted edge.',
      published: true,
      region: { x: 0, y: 0, width: 0.3, height: 0.3 },
    }],
  });
  assert.equal(ok.success, true);

  const overflow = guidedLookConfig.safeParse({
    steps: [{
      title: 'Bad crop',
      description: 'Outside the image.',
      published: true,
      region: { x: 0.8, y: 0.8, width: 0.5, height: 0.5 },
    }],
  });
  assert.equal(overflow.success, false);

  const artwork = artworkCreateBody.safeParse({
    title: 'Lotus in Moonlight',
    artistName: 'Studio',
    pricePaise: 100,
  });
  assert.equal(artwork.success, true);
  assert.equal(artwork.data.guidedLook, undefined);
  assert.deepEqual(publicGuidedLook({
    steps: [
      { title: 'Draft', description: 'Hidden', published: false, region: { x: 0, y: 0, width: 1, height: 1 } },
      { title: 'Live', description: 'Shown', published: true, region: { x: 0, y: 0, width: 1, height: 1 } },
    ],
  }).steps.map((step) => step.title), ['Live']);
  assert.equal(serializeGuidedLookConfig({ steps: [] }), null);
});

test('anonymous and customer callers cannot mutate guided look through admin artwork writes', async () => {
  const anonymous = await api('/api/v1/admin/artworks', {
    method: 'POST',
    body: {
      title: 'Guided look blocked',
      artistName: 'Studio',
      pricePaise: 1000,
      guidedLook: {
        steps: [{ title: 'Stop', description: 'Body', published: true, region: { x: 0, y: 0, width: 1, height: 1 } }],
      },
    },
  });
  mockIdentity();
  const customer = await api('/api/v1/admin/artworks', {
    method: 'POST',
    headers: { Authorization: 'Bearer customer-token' },
    body: {
      title: 'Guided look blocked',
      artistName: 'Studio',
      pricePaise: 1000,
    },
  });
  assert.equal(anonymous.status, 401);
  assert.equal(customer.status, 403);
});

test('admins receive validation errors for invalid guided-look coordinates', async () => {
  mockIdentity();
  const response = await api('/api/v1/admin/artworks', {
    method: 'POST',
    headers: { Authorization: 'Bearer admin-token' },
    body: {
      title: 'Bad crop',
      artistName: 'Studio',
      pricePaise: 1000,
      guidedLook: {
        steps: [{
          title: 'Bad crop',
          description: 'Outside.',
          published: true,
          region: { x: 0.8, y: 0.8, width: 0.5, height: 0.5 },
        }],
      },
    },
  });
  assert.equal(response.status, 400);
});

test('admin can publish guided-look stops and drafts stay off the public payload', async (t) => {
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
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
  const stamp = Date.now();
  const created = await api('/api/v1/admin/artworks', {
    method: 'POST',
    headers: { Authorization: 'Bearer admin-token' },
    body: {
      title: `Guided look verification ${stamp}`,
      slug: `guided-look-verification-${stamp}`,
      artistName: 'Verification Atelier',
      pricePaise: 1000,
      status: 'draft',
      guidedLook: {
        steps: [
          {
            id: 'edge',
            title: 'Painted edge',
            description: 'A recorded outer edge.',
            narration: 'Look at the edge.',
            published: false,
            region: { x: 0, y: 0, width: 0.4, height: 0.4 },
          },
          {
            id: 'centre',
            title: 'Centre',
            description: 'A recorded centre.',
            published: true,
            region: { x: 0.2, y: 0.2, width: 0.5, height: 0.5 },
          },
        ],
      },
    },
  });
  assert.equal(created.status, 201, created.json?.error?.message || 'artwork create failed');
  const lotId = created.json.data.id;
  assert.equal(created.json.data.guidedLook.available, true);
  assert.equal(created.json.data.guidedLook.steps.length, 2);
  assert.equal(created.json.data.guidedLook.steps[0].published, false);

  try {
    const publicDraft = await api(`/api/v1/artworks/${lotId}`);
    assert.equal(publicDraft.status, 404);

    const listed = await api('/api/v1/artworks?guidedLook=available&limit=100');
    assert.equal(listed.status, 200);
    assert.equal((listed.json.data.items || []).some((item) => item.id === lotId), false);
  } finally {
    await api(`/api/v1/admin/artworks/${lotId}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer admin-token' },
    });
  }
});
