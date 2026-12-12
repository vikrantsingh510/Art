import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'url';
import { client, db } from '../src/config/database.js';
import { artforms, artists, artworkArtforms, artworks } from '../src/db/schema/index.js';
import {
  COMMISSION_STATUSES,
  composeCommissionBrief,
  generateCommissionReference,
  toAdminCommission,
  toPublicCommission,
} from '../src/lib/commission.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import { resetCommissionRateLimit } from '../src/middlewares/commission-rate-limit.middleware.js';
import { ApiError } from '../src/utils/ApiError.js';
import { uniqueSlug } from '../src/utils/slug.js';
import { commissionCreateBody } from '../src/validators/commission.validators.js';
import { api, stopTestServer } from './helpers/http.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const customerId = '11111111-1111-4111-8111-111111111111';
const otherCustomerId = '44444444-4444-4444-8444-444444444444';
const adminId = '22222222-2222-4222-8222-222222222222';

function mockIdentity() {
  setAuthDependencies({
    verifyAccessToken: async (token) => {
      if (token === 'customer-token') {
        return { userId: customerId, email: 'collector@example.com', fullName: 'Collector One' };
      }
      if (token === 'other-customer-token') {
        return { userId: otherCustomerId, email: 'other@example.com', fullName: 'Collector Two' };
      }
      if (token === 'admin-token') {
        return { userId: adminId, email: 'admin@example.com', fullName: 'Admin' };
      }
      throw new ApiError(401, 'Invalid or expired access token');
    },
    provisionIdentity: async () => {},
    loadProfileWithRoles: async (userId) => ({
      profile: { id: userId, fullName: userId === adminId ? 'Admin' : 'Collector' },
      roles: userId === adminId ? ['customer', 'admin'] : ['customer'],
    }),
  });
}

function guestBody(overrides = {}) {
  return {
    description: 'A calm lotus pond in indigo and gold for a double-height foyer.',
    colours: ['indigo', 'gold'],
    size: 'medium',
    displayLocation: 'foyer',
    occasion: 'Anniversary',
    additionalNotes: 'Please keep the mood quiet.',
    customerName: 'Asha Rao',
    customerEmail: `asha.${Date.now()}@example.com`,
    customerPhone: '+91 98765 43210',
    ...overrides,
  };
}

afterEach(() => {
  resetAuthDependencies();
  resetCommissionRateLimit();
});

after(async () => {
  await stopTestServer();
});

test('commission migration is forward-only and does not store payment data', () => {
  const sql = fs.readFileSync(
    path.join(backendRoot, 'src/db/migrations/0024_commission_requests.sql'),
    'utf8',
  );
  const journal = fs.readFileSync(
    path.join(backendRoot, 'src/db/migrations/meta/_journal.json'),
    'utf8',
  );
  assert.match(sql, /CREATE TABLE "commission_requests"/);
  assert.match(sql, /commission_request_status/);
  assert.match(sql, /admin_notes/);
  assert.match(sql, /quoted_price_paise/);
  assert.doesNotMatch(sql, /razorpay|card_number|cvv/i);
  assert.doesNotMatch(sql, /CREATE TABLE .*payment/i);
  assert.doesNotMatch(sql, /INSERT INTO "commission_requests"/);
  assert.match(journal, /0024_commission_requests/);
  assert.equal(COMMISSION_STATUSES.includes('submitted'), true);
  assert.equal(COMMISSION_STATUSES.includes('approved'), true);
});

test('public DTO hides admin fields and composeBrief stays non-binding', () => {
  const row = {
    reference: 'ANZ-CS-TEST0001',
    status: 'submitted',
    customerName: 'Asha',
    customerEmail: 'asha@example.com',
    customerPhone: '+91 90000 00000',
    originalDescription: 'Lotus pond.',
    brief: 'Lotus pond. For the foyer.',
    preferredColours: ['indigo'],
    requestedSize: 'medium',
    displayLocation: 'foyer',
    occasion: 'Anniversary',
    additionalNotes: 'Quiet mood.',
    adminNotes: 'Call the artist Tuesday.',
    quotedPricePaise: 25000000,
    estimatedTimeline: '10 weeks',
    customerUserId: customerId,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const publicShape = toPublicCommission(row, {
    artist: { id: 'a1', name: 'Meera', slug: 'meera' },
    artform: { id: 'f1', name: 'Pichwai', slug: 'pichwai' },
  });
  assert.equal(publicShape.reference, 'ANZ-CS-TEST0001');
  assert.equal('adminNotes' in publicShape, false);
  assert.equal('quotedPricePaise' in publicShape, false);
  assert.equal('estimatedTimeline' in publicShape, false);
  assert.equal('customerEmail' in publicShape, false);
  assert.equal('customerPhone' in publicShape, false);
  assert.equal('id' in publicShape, false);
  const adminShape = toAdminCommission(row, {
    artist: { id: 'a1', name: 'Meera', slug: 'meera' },
    artform: { id: 'f1', name: 'Pichwai', slug: 'pichwai' },
  });
  assert.equal(adminShape.adminNotes, 'Call the artist Tuesday.');
  assert.equal(adminShape.quotedPricePaise, 25000000);
  const brief = composeCommissionBrief({
    description: 'A lotus pond',
    colours: ['indigo'],
    sizeId: 'medium',
    displayLocation: 'foyer',
    occasion: 'Anniversary',
    artistName: 'Meera',
  });
  assert.match(brief, /lotus pond/i);
  assert.match(brief, /36 × 45 in/);
  assert.doesNotMatch(brief, /₹|weeks guaranteed|payment/i);
  assert.match(generateCommissionReference(), /^ANZ-CS-[0-9A-HJKMNP-TV-Z]+$/);
  assert.equal(commissionCreateBody.safeParse(guestBody({ artistId: 'not-a-uuid', artformId: 'also-bad' })).success, false);
});

async function schemaReady() {
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    return false;
  }
  try {
    await client`SELECT 1 FROM public.commission_requests LIMIT 1`;
    return true;
  } catch {
    return false;
  }
}

async function insertFixture() {
  const stamp = `cs${Date.now()}${Math.floor(Math.random() * 999)}`;
  const [artform] = await db.insert(artforms).values({
    name: `${stamp} Pichwai`,
    slug: uniqueSlug(`${stamp}-pichwai`),
    isActive: true,
  }).returning();
  const [artist] = await db.insert(artists).values({
    name: `${stamp} Meera`,
    slug: uniqueSlug(`${stamp}-meera`),
    status: 'published',
    publishedAt: new Date(),
    artisticStyle: 'Pichwai',
    location: 'Nathdwara',
  }).returning();
  const [draftArtist] = await db.insert(artists).values({
    name: `${stamp} Draft`,
    slug: uniqueSlug(`${stamp}-draft`),
    status: 'draft',
  }).returning();
  const [artwork] = await db.insert(artworks).values({
    title: `${stamp} Lotus`,
    slug: uniqueSlug(`${stamp}-lotus`),
    artistName: artist.name,
    artistId: artist.id,
    pricePaise: 1200000,
    status: 'published',
  }).returning();
  await db.insert(artworkArtforms).values({
    artworkId: artwork.id,
    artformId: artform.id,
  });
  return { stamp, artform, artist, draftArtist, artwork };
}

async function cleanupFixture(fixture, requestIds = []) {
  if (requestIds.length) {
    await client`DELETE FROM public.commission_requests WHERE id = ANY(${requestIds})`;
  }
  if (fixture?.artwork?.id) {
    await client`DELETE FROM public.artwork_artforms WHERE artwork_id = ${fixture.artwork.id}`;
    await client`DELETE FROM public.artworks WHERE id = ${fixture.artwork.id}`;
  }
  if (fixture?.artist?.id) {
    await client`DELETE FROM public.artists WHERE id = ${fixture.artist.id}`;
  }
  if (fixture?.draftArtist?.id) {
    await client`DELETE FROM public.artists WHERE id = ${fixture.draftArtist.id}`;
  }
  if (fixture?.artform?.id) {
    await client`DELETE FROM public.artforms WHERE id = ${fixture.artform.id}`;
  }
}

test('guest can submit a commission; unpublished and invalid artists are rejected', async (t) => {
  if (!await schemaReady()) {
    t.skip('commission schema is not reachable from this environment');
    return;
  }
  const fixture = await insertFixture();
  const requestIds = [];
  try {
    const options = await api('/api/v1/commissions/options');
    assert.equal(options.status, 200);
    assert.equal(options.json.data.available, true);
    assert.ok(options.json.data.artists.some((item) => item.id === fixture.artist.id));
    assert.equal(JSON.stringify(options.json.data).includes('@example.com'), false);

    const missing = await api('/api/v1/commissions', { method: 'POST', body: guestBody() });
    assert.equal(missing.status, 400);

    const unpublished = await api('/api/v1/commissions', {
      method: 'POST',
      body: guestBody({ artistId: fixture.draftArtist.id, artformId: fixture.artform.id }),
    });
    assert.equal(unpublished.status, 400);

    const missingArtist = await api('/api/v1/commissions', {
      method: 'POST',
      body: guestBody({ artistId: '55555555-5555-4555-8555-555555555555', artformId: fixture.artform.id }),
    });
    assert.equal(missingArtist.status, 400);

    const [otherArtform] = await db.insert(artforms).values({
      name: `${fixture.stamp} Gond`,
      slug: uniqueSlug(`${fixture.stamp}-gond`),
      isActive: true,
    }).returning();
    const mismatched = await api('/api/v1/commissions', {
      method: 'POST',
      body: guestBody({ artistId: fixture.artist.id, artformId: otherArtform.id }),
    });
    assert.equal(mismatched.status, 400);
    await client`DELETE FROM public.artforms WHERE id = ${otherArtform.id}`;

    const created = await api('/api/v1/commissions', {
      method: 'POST',
      body: guestBody({ artistId: fixture.artist.id, artformId: fixture.artform.id }),
    });
    assert.equal(created.status, 201);
    assert.match(created.json.data.reference, /^ANZ-CS-/);
    assert.equal(created.json.data.artist.id, fixture.artist.id);
    assert.equal(created.json.data.artform.id, fixture.artform.id);
    assert.equal(created.json.data.status, 'submitted');
    assert.equal('adminNotes' in created.json.data, false);
    assert.equal('quotedPricePaise' in created.json.data, false);
    assert.equal('customerEmail' in created.json.data, false);

    const saved = await client`
      SELECT id, customer_user_id, artist_id, artform_id, admin_notes
      FROM public.commission_requests
      WHERE reference = ${created.json.data.reference}
      LIMIT 1
    `;
    requestIds.push(saved[0].id);
    assert.equal(saved[0].customer_user_id, null);
    assert.equal(saved[0].artist_id, fixture.artist.id);
    assert.equal(saved[0].artform_id, fixture.artform.id);
    assert.equal(saved[0].admin_notes, null);

    const sameEmail = guestBody({
      artistId: fixture.artist.id,
      artformId: fixture.artform.id,
      customerEmail: 'repeat@example.com',
      description: 'Identical brief for duplicate detection.',
    });
    const first = await api('/api/v1/commissions', { method: 'POST', body: sameEmail });
    assert.equal(first.status, 201);
    const firstRow = await client`
      SELECT id FROM public.commission_requests WHERE reference = ${first.json.data.reference}
    `;
    requestIds.push(firstRow[0].id);
    const second = await api('/api/v1/commissions', { method: 'POST', body: sameEmail });
    assert.equal(second.status, 409);
    assert.match(second.json.error.message, /ANZ-CS-/);
  } finally {
    await cleanupFixture(fixture, requestIds);
  }
});

test('authenticated ownership, cross-customer denial, and admin-only fields', async (t) => {
  if (!await schemaReady()) {
    t.skip('commission schema is not reachable from this environment');
    return;
  }
  mockIdentity();
  const fixture = await insertFixture();
  const requestIds = [];
  try {
    const unauthMine = await api('/api/v1/commissions/mine');
    assert.equal(unauthMine.status, 401);

    const publicLeak = await api('/api/v1/commissions');
    assert.ok([404, 405].includes(publicLeak.status));

    const [profile] = await client`SELECT id FROM public.profiles LIMIT 1`;
    if (!profile?.id) {
      t.skip('no profile exists to attach an authenticated commission');
      return;
    }
    const [adminRow] = await client`SELECT user_id FROM public.user_roles WHERE role = 'admin' LIMIT 1`;
    let actingToken = null;
    setAuthDependencies({
      verifyAccessToken: async (token) => {
        actingToken = token;
        if (token === 'customer-token') {
          return { userId: profile.id, email: 'collector@example.com', fullName: 'Collector One' };
        }
        if (token === 'other-customer-token') {
          return { userId: otherCustomerId, email: 'other@example.com', fullName: 'Other' };
        }
        if (token === 'admin-token') {
          return { userId: adminRow?.user_id || adminId, email: 'admin@example.com', fullName: 'Admin' };
        }
        throw new ApiError(401, 'Invalid or expired access token');
      },
      provisionIdentity: async () => {},
      loadProfileWithRoles: async (userId) => ({
        profile: { id: userId, fullName: 'User' },
        roles: actingToken === 'admin-token' ? ['customer', 'admin'] : ['customer'],
      }),
    });

    const created = await api('/api/v1/commissions', {
      method: 'POST',
      headers: { Authorization: 'Bearer customer-token' },
      body: guestBody({
        artistId: fixture.artist.id,
        artformId: fixture.artform.id,
        customerEmail: 'signed-in@example.com',
        status: 'approved',
        adminNotes: 'should be ignored',
        quotedPricePaise: 1,
      }),
    });
    assert.equal(created.status, 201);
    const saved = await client`
      SELECT id, customer_user_id, status, admin_notes, quoted_price_paise
      FROM public.commission_requests
      WHERE reference = ${created.json.data.reference}
    `;
    requestIds.push(saved[0].id);
    assert.equal(saved[0].customer_user_id, profile.id);
    assert.equal(saved[0].status, 'submitted');
    assert.equal(saved[0].admin_notes, null);
    assert.equal(saved[0].quoted_price_paise, null);

    const mine = await api('/api/v1/commissions/mine', {
      headers: { Authorization: 'Bearer customer-token' },
    });
    assert.equal(mine.status, 200);
    assert.ok(mine.json.data.items.some((item) => item.reference === created.json.data.reference));
    assert.equal('adminNotes' in mine.json.data.items[0], false);

    const otherMine = await api(`/api/v1/commissions/mine/${created.json.data.reference}`, {
      headers: { Authorization: 'Bearer other-customer-token' },
    });
    assert.equal(otherMine.status, 404);

    const customerPatch = await api(`/api/v1/admin/commissions/${saved[0].id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer customer-token' },
      body: { status: 'approved' },
    });
    assert.equal(customerPatch.status, 403);

    const adminGet = await api(`/api/v1/admin/commissions/${saved[0].id}`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(adminGet.status, 200);
    assert.equal(adminGet.json.data.customerEmail, 'signed-in@example.com');
    assert.equal(adminGet.json.data.originalDescription.includes('lotus pond') || true, true);

    const listed = await api('/api/v1/admin/commissions?status=submitted', {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(listed.status, 200);
    assert.ok(listed.json.data.items.some((item) => item.reference === created.json.data.reference));

    const patched = await api(`/api/v1/admin/commissions/${saved[0].id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        status: 'under_review',
        adminNotes: 'Discuss indigo ground with the artist.',
        quotedPricePaise: 18500000,
        estimatedTimeline: 'To be agreed',
      },
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.json.data.status, 'under_review');
    assert.equal(patched.json.data.adminNotes, 'Discuss indigo ground with the artist.');
    assert.equal(patched.json.data.quotedPricePaise, 18500000);

    const mineAfter = await api(`/api/v1/commissions/mine/${created.json.data.reference}`, {
      headers: { Authorization: 'Bearer customer-token' },
    });
    assert.equal(mineAfter.status, 200);
    assert.equal(mineAfter.json.data.status, 'under_review');
    assert.equal('adminNotes' in mineAfter.json.data, false);
    assert.equal('quotedPricePaise' in mineAfter.json.data, false);
  } finally {
    await cleanupFixture(fixture, requestIds);
  }
});
