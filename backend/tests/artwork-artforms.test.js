import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { eq, inArray } from 'drizzle-orm';
import { client, db } from '../src/config/database.js';
import { artforms, artworkArtforms, artworkImages, artworks } from '../src/db/schema/index.js';
import {
  assignArtformCoverImages,
  parseArtformQuerySlugs,
  SEEDED_ARTFORM_SLUGS,
} from '../src/lib/artwork-classification.js';
import { artworkListQuery } from '../src/validators/artwork.validators.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import { ApiError } from '../src/utils/ApiError.js';
import { uniqueSlug } from '../src/utils/slug.js';
import { artworkCreateBody } from '../src/validators/artwork.validators.js';
import { artformBody } from '../src/validators/catalog.validators.js';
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

test('artform migration seeds traditions without rewriting medium or existing lots', () => {
  const sql = fs.readFileSync(
    path.join(backendRoot, 'src/db/migrations/0015_artwork_artforms.sql'),
    'utf8',
  );
  const journal = JSON.parse(
    fs.readFileSync(path.join(backendRoot, 'src/db/migrations/meta/_journal.json'), 'utf8'),
  );
  assert.match(sql, /CREATE TABLE "artforms"/);
  assert.match(sql, /CREATE TABLE "artwork_artforms"/);
  assert.match(sql, /ON CONFLICT \("slug"\) DO NOTHING/);
  assert.doesNotMatch(sql, /UPDATE "artworks"/);
  assert.doesNotMatch(sql, /Oil on Canvas/);
  assert.equal(journal.entries[14]?.tag, '0014_artwork_guided_look');
  assert.equal(journal.entries[15]?.tag, '0015_artwork_artforms');
  assert.equal(journal.entries[16]?.tag, '0016_artwork_colour_tags');
  assert.equal(journal.entries[17]?.tag, '0017_artform_cover_images');
  assert.equal(journal.entries[18]?.tag, '0018_certificates');
  assert.equal(journal.entries[19]?.tag, '0019_artwork_raking_images');
  assert.equal(journal.entries.at(-1).tag, '0029_storage_admin_private_buckets');
});

test('artform list query parses slugs and cover assignment prefers distinct published images', () => {
  assert.deepEqual(parseArtformQuerySlugs('pichwai'), ['pichwai']);
  assert.deepEqual(parseArtformQuerySlugs('pichwai,gond,pichwai'), ['pichwai', 'gond']);
  assert.deepEqual(parseArtformQuerySlugs(['warli', 'madhubani']), ['warli', 'madhubani']);
  assert.deepEqual(parseArtformQuerySlugs('Pichwai, ???, gond'), ['pichwai', 'gond']);
  assert.equal(artworkListQuery.safeParse({ artform: 'pichwai,gond' }).success, true);
  assert.equal(artworkListQuery.safeParse({ artform: ['pichwai', 'gond'] }).success, true);

  const covers = assignArtformCoverImages(
    ['af-pichwai', 'af-gond', 'af-warli', 'af-empty'],
    [
      { artformId: 'af-pichwai', artworkId: 'art-1', storagePath: 'art-1/a.jpg', altText: 'A' },
      { artformId: 'af-pichwai', artworkId: 'art-1', storagePath: 'art-1/a-dup.jpg', altText: 'dup' },
      { artformId: 'af-gond', artworkId: 'art-1', storagePath: 'art-1/a.jpg', altText: 'A' },
      { artformId: 'af-gond', artworkId: 'art-2', storagePath: 'art-2/b.jpg', altText: 'B' },
      { artformId: 'af-warli', artworkId: 'art-1', storagePath: 'art-1/a.jpg', altText: 'A' },
    ],
  );
  assert.equal(covers.get('af-pichwai').artworkId, 'art-1');
  assert.equal(covers.get('af-gond').artworkId, 'art-2');
  assert.equal(covers.get('af-warli').artworkId, 'art-1');
  assert.equal(covers.has('af-empty'), false);
});

test('artwork validators accept optional artform ids and reject an oversized medium', () => {
  const parsed = artworkCreateBody.safeParse({
    title: 'Lotus Grove',
    artistName: 'Studio',
    pricePaise: 1200,
    artformIds: ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
    medium: '',
  });
  assert.equal(parsed.success, true);
  assert.equal(parsed.data.medium, null);
  assert.deepEqual(parsed.data.artformIds, ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa']);

  const tooLong = artworkCreateBody.safeParse({
    title: 'Lotus Grove',
    artistName: 'Studio',
    pricePaise: 1200,
    medium: 'x'.repeat(151),
  });
  assert.equal(tooLong.success, false);
});

test('public artforms and artwork classification persist, update and stay private when unpublished', async (t) => {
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
  const suffix = uniqueSlug('artform');
  const createdIds = [];

  try {
    const listed = await api('/api/v1/artforms');
    assert.equal(listed.status, 200, JSON.stringify(listed.json));
    const artformRows = listed.json.data;
    assert.equal(Array.isArray(artformRows), true);
    const slugs = artformRows.map((item) => item.slug);
    for (const slug of SEEDED_ARTFORM_SLUGS) {
      assert.equal(slugs.includes(slug), true, `missing seeded artform ${slug}`);
    }
    const bySlug = Object.fromEntries(artformRows.map((item) => [item.slug, item]));
    assert.equal(bySlug.pichwai.exhibition, 'gilded-edit');
    assert.equal(bySlug.gond.exhibition, 'songs-of-the-forest');
    assert.equal(bySlug.pattachitra.exhibition, 'temple-and-scroll');
    assert.equal(bySlug.other.exhibition, null);
    assert.equal(bySlug.pichwai.sortOrder, undefined);
    assert.equal(bySlug.pichwai.isActive, undefined);
    assert.equal(Object.prototype.hasOwnProperty.call(bySlug.pichwai, 'coverImagePath'), true);

    const created = await api('/api/v1/admin/artworks', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        title: `Pichwai Gond ${suffix}`,
        artistName: 'Classification Studio',
        pricePaise: 14500000,
        status: 'draft',
        medium: 'Natural Pigments',
        technique: 'Hand painted',
        artformIds: [bySlug.pichwai.id, bySlug.gond.id, bySlug.pichwai.id],
      },
    });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    createdIds.push(created.json.data.id);
    assert.equal(created.json.data.medium, 'Natural Pigments');
    assert.equal(created.json.data.technique, 'Hand painted');
    assert.deepEqual(
      created.json.data.artforms.map((item) => item.slug).sort(),
      ['gond', 'pichwai'],
    );
    assert.equal(created.json.data.artformIds.length, 2);

    const [linkCount] = await db
      .select()
      .from(artworkArtforms)
      .where(eq(artworkArtforms.artworkId, created.json.data.id));
    assert.equal(Boolean(linkCount), true);

    const publicDraft = await api(`/api/v1/artworks/${created.json.data.id}`);
    assert.equal(publicDraft.status, 404);

    const updated = await api(`/api/v1/admin/artworks/${created.json.data.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        artformIds: [bySlug.pattachitra.id],
        medium: 'Gold Foil',
      },
    });
    assert.equal(updated.status, 200, JSON.stringify(updated.json));
    assert.deepEqual(updated.json.data.artforms.map((item) => item.slug), ['pattachitra']);
    assert.equal(updated.json.data.medium, 'Gold Foil');

    const [published] = await db.insert(artworks).values({
      title: `Published ${suffix}`,
      slug: uniqueSlug(`published-${suffix}`),
      artistName: 'Classification Studio',
      pricePaise: 1800000,
      status: 'published',
      medium: 'Tempera',
    }).returning();
    createdIds.push(published.id);
    await db.insert(artworkArtforms).values({
      artworkId: published.id,
      artformId: bySlug.pichwai.id,
    });

    const publicPublished = await api(`/api/v1/artworks/${published.id}`);
    assert.equal(publicPublished.status, 200, JSON.stringify(publicPublished.json));
    assert.deepEqual(publicPublished.json.data.artforms.map((item) => item.slug), ['pichwai']);
    assert.equal(publicPublished.json.data.medium, 'Tempera');
    assert.equal(publicPublished.json.data.exhibition, undefined);
    assert.equal(publicPublished.json.data.artforms[0].exhibition, 'gilded-edit');
    assert.equal(publicPublished.json.data.artforms[0].sortOrder, undefined);

    const invalid = await api('/api/v1/admin/artworks', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        title: `Invalid artform ${suffix}`,
        artistName: 'Classification Studio',
        pricePaise: 1000,
        artformIds: [missingId],
      },
    });
    assert.equal(invalid.status, 400);

    const [existing] = await db.insert(artworks).values({
      title: `Legacy oil ${suffix}`,
      slug: uniqueSlug(`legacy-oil-${suffix}`),
      artistName: 'Classification Studio',
      pricePaise: 9900000,
      medium: 'Oil on Canvas',
      technique: 'Impasto',
      status: 'published',
    }).returning();
    createdIds.push(existing.id);

    const preserved = await api(`/api/v1/artworks/${existing.id}`);
    assert.equal(preserved.status, 200);
    assert.equal(preserved.json.data.medium, 'Oil on Canvas');
    assert.equal(preserved.json.data.technique, 'Impasto');
    assert.deepEqual(preserved.json.data.artforms, []);
    assert.deepEqual(preserved.json.data.artformIds, []);
    assert.deepEqual(preserved.json.data.colourTags, []);

    const customerCreate = await api('/api/v1/admin/artworks', {
      method: 'POST',
      headers: { Authorization: 'Bearer customer-token' },
      body: {
        title: `Customer ${suffix}`,
        artistName: 'Nope',
        pricePaise: 1,
        artformIds: [bySlug.pichwai.id],
      },
    });
    assert.equal(customerCreate.status, 403);
  } finally {
    if (createdIds.length > 0) {
      await db.delete(artworks).where(inArray(artworks.id, createdIds));
    }
  }
});

test('artform create validator requires a name and allowlisted exhibitions', () => {
  const ok = artformBody.safeParse({ name: '  Banithani  ', exhibition: 'gilded-edit' });
  assert.equal(ok.success, true);
  assert.equal(ok.data.name, 'Banithani');
  assert.equal(ok.data.exhibition, 'gilded-edit');

  const none = artformBody.safeParse({ name: 'Studio Mixed', exhibition: '' });
  assert.equal(none.success, true);
  assert.equal(none.data.exhibition, null);

  const invalid = artformBody.safeParse({ name: 'Banithani', exhibition: 'the-salon' });
  assert.equal(invalid.success, false);

  const missing = artformBody.safeParse({ exhibition: 'gilded-edit' });
  assert.equal(missing.success, false);
});

test('admins can create artforms, duplicates and guests are rejected, and new ids save on artworks', async (t) => {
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
  const suffix = uniqueSlug('new-artform');
  const artworkIds = [];
  const artformIds = [];

  try {
    const anonymous = await api('/api/v1/admin/artforms', {
      method: 'POST',
      body: { name: `Anon ${suffix}`, exhibition: 'gilded-edit' },
    });
    assert.equal(anonymous.status, 401);

    const customer = await api('/api/v1/admin/artforms', {
      method: 'POST',
      headers: { Authorization: 'Bearer customer-token' },
      body: { name: `Customer ${suffix}`, exhibition: 'gilded-edit' },
    });
    assert.equal(customer.status, 403);

    const invalidExhibition = await api('/api/v1/admin/artforms', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: { name: `Bad room ${suffix}`, exhibition: 'the-salon' },
    });
    assert.equal(invalidExhibition.status, 400);

    const created = await api('/api/v1/admin/artforms', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: { name: `Banithani ${suffix}`, exhibition: 'gilded-edit' },
    });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    artformIds.push(created.json.data.id);
    assert.equal(created.json.data.name, `Banithani ${suffix}`);
    assert.match(created.json.data.slug, /^banithani-/);
    assert.equal(created.json.data.exhibition, 'gilded-edit');
    assert.equal(created.json.data.sortOrder, undefined);

    const listed = await api('/api/v1/artforms');
    assert.equal(listed.status, 200);
    assert.equal(
      listed.json.data.some((item) => item.id === created.json.data.id),
      true,
    );

    const duplicateName = await api('/api/v1/admin/artforms', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: { name: `BANITHANI ${suffix}`, exhibition: 'songs-of-the-forest' },
    });
    assert.equal(duplicateName.status, 409);
    assert.match(String(duplicateName.json?.error?.message || ''), /already exists/i);

    const duplicateSlug = await api('/api/v1/admin/artforms', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: { name: 'Pichwai!!!', exhibition: 'temple-and-scroll' },
    });
    assert.equal(duplicateSlug.status, 409);

    const unassigned = await api('/api/v1/admin/artforms', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: { name: `Studio Mix ${suffix}`, exhibition: '' },
    });
    assert.equal(unassigned.status, 201, JSON.stringify(unassigned.json));
    artformIds.push(unassigned.json.data.id);
    assert.equal(unassigned.json.data.exhibition, null);

    const artwork = await api('/api/v1/admin/artworks', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        title: `Classified ${suffix}`,
        artistName: 'Classification Studio',
        pricePaise: 2100000,
        status: 'draft',
        artformIds: [created.json.data.id, unassigned.json.data.id],
      },
    });
    assert.equal(artwork.status, 201, JSON.stringify(artwork.json));
    artworkIds.push(artwork.json.data.id);
    assert.deepEqual(
      artwork.json.data.artforms.map((item) => item.id).sort(),
      [created.json.data.id, unassigned.json.data.id].sort(),
    );
    assert.equal(
      artwork.json.data.artforms.find((item) => item.id === created.json.data.id).exhibition,
      'gilded-edit',
    );
  } finally {
    if (artworkIds.length > 0) {
      await db.delete(artworks).where(inArray(artworks.id, artworkIds));
    }
    if (artformIds.length > 0) {
      await db.delete(artforms).where(inArray(artforms.id, artformIds));
    }
  }
});

test('public artwork list filters by structured artform assignments without duplicates', async (t) => {
  if (!await databaseReady()) {
    t.skip('database is not reachable from this environment');
    return;
  }

  const listed = await api('/api/v1/artforms');
  assert.equal(listed.status, 200, JSON.stringify(listed.json));
  const bySlug = Object.fromEntries((listed.json.data || []).map((item) => [item.slug, item]));
  if (!bySlug.pichwai?.id || !bySlug.gond?.id) {
    t.skip('seeded artforms are not available');
    return;
  }

  const suffix = uniqueSlug('artform-filter');
  const createdIds = [];

  try {
    const [pichwaiA] = await db.insert(artworks).values({
      title: `Pichwai A ${suffix}`,
      slug: uniqueSlug(`pichwai-a-${suffix}`),
      artistName: 'Classification Studio',
      pricePaise: 1200000,
      status: 'published',
    }).returning();
    const [pichwaiB] = await db.insert(artworks).values({
      title: `Pichwai B ${suffix}`,
      slug: uniqueSlug(`pichwai-b-${suffix}`),
      artistName: 'Classification Studio',
      pricePaise: 1300000,
      status: 'published',
    }).returning();
    const [gondLot] = await db.insert(artworks).values({
      title: `Gond ${suffix}`,
      slug: uniqueSlug(`gond-${suffix}`),
      artistName: 'Classification Studio',
      pricePaise: 1400000,
      status: 'published',
    }).returning();
    const [dual] = await db.insert(artworks).values({
      title: `Dual ${suffix}`,
      slug: uniqueSlug(`dual-${suffix}`),
      artistName: 'Classification Studio',
      pricePaise: 1500000,
      status: 'published',
    }).returning();
    const [draft] = await db.insert(artworks).values({
      title: `Draft Pichwai ${suffix}`,
      slug: uniqueSlug(`draft-${suffix}`),
      artistName: 'Classification Studio',
      pricePaise: 1600000,
      status: 'draft',
    }).returning();
    const [unassigned] = await db.insert(artworks).values({
      title: `Unassigned ${suffix}`,
      slug: uniqueSlug(`unassigned-${suffix}`),
      artistName: 'Classification Studio',
      pricePaise: 1700000,
      status: 'published',
    }).returning();
    createdIds.push(pichwaiA.id, pichwaiB.id, gondLot.id, dual.id, draft.id, unassigned.id);

    await db.insert(artworkArtforms).values([
      { artworkId: pichwaiA.id, artformId: bySlug.pichwai.id },
      { artworkId: pichwaiB.id, artformId: bySlug.pichwai.id },
      { artworkId: gondLot.id, artformId: bySlug.gond.id },
      { artworkId: dual.id, artformId: bySlug.pichwai.id },
      { artworkId: dual.id, artformId: bySlug.gond.id },
      { artworkId: draft.id, artformId: bySlug.pichwai.id },
    ]);

    await db.insert(artworkImages).values({
      artworkId: pichwaiA.id,
      storagePath: `${pichwaiA.id}/cover.jpg`,
      altText: 'Pichwai cover',
      isPrimary: true,
      displayOrder: 0,
    });

    const q = encodeURIComponent(suffix);
    const pichwaiList = await api(`/api/v1/artworks?artform=pichwai&q=${q}&limit=50`);
    assert.equal(pichwaiList.status, 200, JSON.stringify(pichwaiList.json));
    const pichwaiIds = (pichwaiList.json.data.items || []).map((item) => item.id);
    assert.deepEqual(pichwaiIds.sort(), [pichwaiA.id, pichwaiB.id, dual.id].sort());
    assert.equal(pichwaiList.json.data.total, 3);
    assert.equal(pichwaiIds.includes(gondLot.id), false);
    assert.equal(pichwaiIds.includes(draft.id), false);
    assert.equal(pichwaiIds.includes(unassigned.id), false);

    const multi = await api(`/api/v1/artworks?artform=pichwai,gond&q=${q}&limit=50`);
    assert.equal(multi.status, 200, JSON.stringify(multi.json));
    const multiIds = (multi.json.data.items || []).map((item) => item.id);
    assert.equal(multi.json.data.total, 4);
    assert.equal(multiIds.filter((id) => id === dual.id).length, 1);
    assert.deepEqual(multiIds.sort(), [pichwaiA.id, pichwaiB.id, gondLot.id, dual.id].sort());

    const paged = await api(`/api/v1/artworks?artform=pichwai&q=${q}&limit=1&page=1`);
    assert.equal(paged.status, 200);
    assert.equal(paged.json.data.items.length, 1);
    assert.equal(paged.json.data.total, 3);
    const pageTwo = await api(`/api/v1/artworks?artform=pichwai&q=${q}&limit=1&page=2`);
    assert.equal(pageTwo.json.data.items.length, 1);
    assert.notEqual(pageTwo.json.data.items[0].id, paged.json.data.items[0].id);

    const unknown = await api(`/api/v1/artworks?artform=not-a-seeded-artform&q=${q}`);
    assert.equal(unknown.status, 200);
    assert.deepEqual(unknown.json.data.items, []);
    assert.equal(unknown.json.data.total, 0);

    const artformsAfter = await api('/api/v1/artforms');
    const pichwaiPublic = (artformsAfter.json.data || []).find((item) => item.slug === 'pichwai');
    assert.equal(Boolean(pichwaiPublic), true);
    assert.equal(pichwaiPublic.sortOrder, undefined);
    if (pichwaiPublic.coverImage) {
      assert.equal(typeof pichwaiPublic.coverImage.storagePath, 'string');
      assert.equal(/^https?:\/\//i.test(pichwaiPublic.coverImage.storagePath), false);
    }
  } finally {
    if (createdIds.length > 0) {
      await db.delete(artworks).where(inArray(artworks.id, createdIds));
    }
  }
});
