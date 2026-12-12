import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { eq, inArray } from 'drizzle-orm';
import { client, db } from '../src/config/database.js';
import { artworkArtforms, artworkColourTags, artworks } from '../src/db/schema/index.js';
import {
  ARTWORK_COLOUR_IDS,
  parseColourQueryIds,
  uniqueColourTags,
} from '../src/lib/artwork-classification.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import { ApiError } from '../src/utils/ApiError.js';
import { uniqueSlug } from '../src/utils/slug.js';
import { artworkCreateBody, artworkListQuery, artworkUpdateBody } from '../src/validators/artwork.validators.js';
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

test('colour-tag migration adds a constrained join table without tagging existing lots', () => {
  const sql = fs.readFileSync(
    path.join(backendRoot, 'src/db/migrations/0016_artwork_colour_tags.sql'),
    'utf8',
  );
  const journal = JSON.parse(
    fs.readFileSync(path.join(backendRoot, 'src/db/migrations/meta/_journal.json'), 'utf8'),
  );
  const snapshot = JSON.parse(
    fs.readFileSync(path.join(backendRoot, 'src/db/migrations/meta/0016_snapshot.json'), 'utf8'),
  );

  assert.match(sql, /CREATE TABLE "artwork_colour_tags"/);
  assert.match(sql, /CONSTRAINT "artwork_colour_tags_pk" PRIMARY KEY\("artwork_id","colour"\)/);
  assert.match(sql, /artwork_colour_tags_colour_allowed/);
  assert.match(sql, /ON DELETE cascade/);
  assert.doesNotMatch(sql, /UPDATE "artworks"/);
  assert.doesNotMatch(sql, /INSERT INTO "artwork_colour_tags"/);
  for (const colour of ARTWORK_COLOUR_IDS) {
    assert.match(sql, new RegExp(`'${colour}'`));
  }
  assert.equal(journal.entries[16]?.tag, '0016_artwork_colour_tags');
  assert.equal(journal.entries[17]?.tag, '0017_artform_cover_images');
  assert.equal(journal.entries[18]?.tag, '0018_certificates');
  assert.equal(journal.entries[19]?.tag, '0019_artwork_raking_images');
  assert.equal(journal.entries.at(-1).tag, '0029_storage_admin_private_buckets');
  assert.equal(Boolean(snapshot.tables['public.artwork_colour_tags']), true);
});

test('artwork validators accept unique colour tags and reject unknown identifiers', () => {
  const parsed = artworkCreateBody.safeParse({
    title: 'Ivory Chamber',
    artistName: 'Studio',
    pricePaise: 1200,
    colourTags: ['gold', 'vermilion', 'gold', 'ivory'],
  });
  assert.equal(parsed.success, true);
  assert.deepEqual(parsed.data.colourTags, ['vermilion', 'gold', 'ivory']);

  const omitted = artworkCreateBody.safeParse({
    title: 'Ivory Chamber',
    artistName: 'Studio',
    pricePaise: 1200,
  });
  assert.equal(omitted.success, true);
  assert.deepEqual(omitted.data.colourTags, []);

  const invalid = artworkCreateBody.safeParse({
    title: 'Ivory Chamber',
    artistName: 'Studio',
    pricePaise: 1200,
    colourTags: ['vermilion', 'blue'],
  });
  assert.equal(invalid.success, false);

  const updateOmitted = artworkUpdateBody.safeParse({ title: 'Still untitled' });
  assert.equal(updateOmitted.success, true);
  assert.equal(Object.hasOwn(updateOmitted.data, 'colourTags'), false);

  const updateEmpty = artworkUpdateBody.safeParse({ colourTags: [] });
  assert.equal(updateEmpty.success, true);
  assert.deepEqual(updateEmpty.data.colourTags, []);

  assert.deepEqual(uniqueColourTags(['noir', 'noir', 'not-a-colour', 'emerald']), ['emerald', 'noir']);
  assert.deepEqual(parseColourQueryIds('red,gold,green,black'), ['vermilion', 'emerald', 'gold', 'noir']);
  assert.equal(artworkListQuery.safeParse({ colourClassification: 'classified' }).success, true);
  assert.equal(artworkListQuery.safeParse({ colourClassification: 'unclassified' }).success, true);
  assert.equal(artworkListQuery.safeParse({ colourClassification: 'rainbow' }).success, false);
  assert.equal(artworkListQuery.safeParse({ colour: 'vermilion,gold' }).success, true);
  assert.equal(artworkListQuery.safeParse({ colour: ['indigo', 'noir'] }).success, true);
});

test('artwork colour tags persist, replace, preserve on omit, clear, and stay private when unpublished', async (t) => {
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
  const suffix = uniqueSlug('colour-tag');
  const createdIds = [];

  try {
    const created = await api('/api/v1/admin/artworks', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        title: `Palette ${suffix}`,
        artistName: 'Colour Studio',
        pricePaise: 14500000,
        status: 'draft',
        medium: 'Natural Pigments',
        colourTags: ['indigo', 'gold', 'indigo', 'earth'],
      },
    });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    createdIds.push(created.json.data.id);
    assert.deepEqual(created.json.data.colourTags, ['indigo', 'gold', 'earth']);
    assert.equal(created.json.data.medium, 'Natural Pigments');

    const savedRows = await db
      .select()
      .from(artworkColourTags)
      .where(eq(artworkColourTags.artworkId, created.json.data.id));
    assert.equal(savedRows.length, 3);

    const publicDraft = await api(`/api/v1/artworks/${created.json.data.id}`);
    assert.equal(publicDraft.status, 404);

    const replaced = await api(`/api/v1/admin/artworks/${created.json.data.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        colourTags: ['vermilion', 'noir'],
      },
    });
    assert.equal(replaced.status, 200, JSON.stringify(replaced.json));
    assert.deepEqual(replaced.json.data.colourTags, ['vermilion', 'noir']);

    const preserved = await api(`/api/v1/admin/artworks/${created.json.data.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        title: `Palette ${suffix} renamed`,
      },
    });
    assert.equal(preserved.status, 200, JSON.stringify(preserved.json));
    assert.equal(preserved.json.data.title, `Palette ${suffix} renamed`);
    assert.deepEqual(preserved.json.data.colourTags, ['vermilion', 'noir']);

    const cleared = await api(`/api/v1/admin/artworks/${created.json.data.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        colourTags: [],
      },
    });
    assert.equal(cleared.status, 200, JSON.stringify(cleared.json));
    assert.deepEqual(cleared.json.data.colourTags, []);

    const invalid = await api('/api/v1/admin/artworks', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        title: `Invalid colour ${suffix}`,
        artistName: 'Colour Studio',
        pricePaise: 1000,
        colourTags: ['cerulean'],
      },
    });
    assert.equal(invalid.status, 400);
    assert.match(String(invalid.json?.error?.message || JSON.stringify(invalid.json)), /validation failed/i);

    const [published] = await db.insert(artworks).values({
      title: `Published palette ${suffix}`,
      slug: uniqueSlug(`published-palette-${suffix}`),
      artistName: 'Colour Studio',
      pricePaise: 1800000,
      status: 'published',
      medium: 'Tempera',
    }).returning();
    createdIds.push(published.id);
    await db.insert(artworkColourTags).values([
      { artworkId: published.id, colour: 'ivory' },
      { artworkId: published.id, colour: 'gold' },
    ]);

    const publicPublished = await api(`/api/v1/artworks/${published.id}`);
    assert.equal(publicPublished.status, 200, JSON.stringify(publicPublished.json));
    assert.deepEqual(publicPublished.json.data.colourTags, ['gold', 'ivory']);
    assert.equal(publicPublished.json.data.medium, 'Tempera');

    const listed = await api(`/api/v1/artworks?q=${encodeURIComponent(published.title)}`);
    assert.equal(listed.status, 200);
    const listedItem = listed.json.data.items.find((item) => item.id === published.id);
    assert.equal(Boolean(listedItem), true);
    assert.deepEqual(listedItem.colourTags, ['gold', 'ivory']);

    const [legacy] = await db.insert(artworks).values({
      title: `Legacy untagged ${suffix}`,
      slug: uniqueSlug(`legacy-untagged-${suffix}`),
      artistName: 'Colour Studio',
      pricePaise: 9900000,
      medium: 'Oil on Canvas',
      status: 'published',
    }).returning();
    createdIds.push(legacy.id);

    const unclassified = await api(`/api/v1/artworks/${legacy.id}`);
    assert.equal(unclassified.status, 200);
    assert.equal(unclassified.json.data.medium, 'Oil on Canvas');
    assert.deepEqual(unclassified.json.data.colourTags, []);

    const customerCreate = await api('/api/v1/admin/artworks', {
      method: 'POST',
      headers: { Authorization: 'Bearer customer-token' },
      body: {
        title: `Customer ${suffix}`,
        artistName: 'Nope',
        pricePaise: 1,
        colourTags: ['vermilion'],
      },
    });
    assert.equal(customerCreate.status, 403);

    const classified = await api(
      `/api/v1/admin/artworks?q=${encodeURIComponent(suffix)}&colourClassification=classified&limit=100`,
      { headers: { Authorization: 'Bearer admin-token' } },
    );
    assert.equal(classified.status, 200, JSON.stringify(classified.json));
    const classifiedIds = classified.json.data.items.map((item) => item.id);
    assert.equal(classifiedIds.includes(published.id), true);
    assert.equal(classifiedIds.includes(legacy.id), false);

    const adminUnclassified = await api(
      `/api/v1/admin/artworks?q=${encodeURIComponent(suffix)}&colourClassification=unclassified&limit=100`,
      { headers: { Authorization: 'Bearer admin-token' } },
    );
    assert.equal(adminUnclassified.status, 200, JSON.stringify(adminUnclassified.json));
    const unclassifiedIds = adminUnclassified.json.data.items.map((item) => item.id);
    assert.equal(unclassifiedIds.includes(legacy.id), true);
    assert.equal(unclassifiedIds.includes(published.id), false);

    const publicIgnoresFilter = await api(
      `/api/v1/artworks?q=${encodeURIComponent(published.title)}&colourClassification=unclassified`,
    );
    assert.equal(publicIgnoresFilter.status, 200);
    assert.equal(
      publicIgnoresFilter.json.data.items.some((item) => item.id === published.id),
      true,
    );
  } finally {
    if (createdIds.length > 0) {
      await db.delete(artworks).where(inArray(artworks.id, createdIds));
    }
  }
});

test('public artwork list filters by canonical colour tags without duplicates', async (t) => {
  if (!await databaseReady()) {
    t.skip('database is not reachable from this environment');
    return;
  }

  const listed = await api('/api/v1/artforms');
  const bySlug = Object.fromEntries((listed.json.data || []).map((item) => [item.slug, item]));
  const suffix = uniqueSlug('colour-filter');
  const createdIds = [];

  try {
    const [vermilionLot] = await db.insert(artworks).values({
      title: `Vermilion ${suffix}`,
      slug: uniqueSlug(`vermilion-${suffix}`),
      artistName: 'Colour Studio',
      pricePaise: 1100000,
      status: 'published',
    }).returning();
    const [goldLot] = await db.insert(artworks).values({
      title: `Gold ${suffix}`,
      slug: uniqueSlug(`gold-${suffix}`),
      artistName: 'Colour Studio',
      pricePaise: 1200000,
      status: 'published',
    }).returning();
    const [dual] = await db.insert(artworks).values({
      title: `Dual ${suffix}`,
      slug: uniqueSlug(`dual-colour-${suffix}`),
      artistName: 'Colour Studio',
      pricePaise: 1300000,
      status: 'published',
    }).returning();
    const [draft] = await db.insert(artworks).values({
      title: `Draft vermilion ${suffix}`,
      slug: uniqueSlug(`draft-colour-${suffix}`),
      artistName: 'Colour Studio',
      pricePaise: 1400000,
      status: 'draft',
    }).returning();
    const [untagged] = await db.insert(artworks).values({
      title: `Untagged ${suffix}`,
      slug: uniqueSlug(`untagged-colour-${suffix}`),
      artistName: 'Colour Studio',
      pricePaise: 1500000,
      status: 'published',
    }).returning();
    createdIds.push(vermilionLot.id, goldLot.id, dual.id, draft.id, untagged.id);

    await db.insert(artworkColourTags).values([
      { artworkId: vermilionLot.id, colour: 'vermilion' },
      { artworkId: goldLot.id, colour: 'gold' },
      { artworkId: dual.id, colour: 'vermilion' },
      { artworkId: dual.id, colour: 'gold' },
      { artworkId: draft.id, colour: 'vermilion' },
    ]);

    if (bySlug.pichwai?.id) {
      await db.insert(artworkArtforms).values([
        { artworkId: vermilionLot.id, artformId: bySlug.pichwai.id },
        { artworkId: goldLot.id, artformId: bySlug.pichwai.id },
      ]);
    }

    const q = encodeURIComponent(suffix);
    const vermilionList = await api(`/api/v1/artworks?colour=vermilion&q=${q}&limit=50`);
    assert.equal(vermilionList.status, 200, JSON.stringify(vermilionList.json));
    const vermilionIds = (vermilionList.json.data.items || []).map((item) => item.id);
    assert.deepEqual(vermilionIds.sort(), [vermilionLot.id, dual.id].sort());
    assert.equal(vermilionList.json.data.total, 2);
    assert.equal(vermilionIds.includes(goldLot.id), false);
    assert.equal(vermilionIds.includes(draft.id), false);
    assert.equal(vermilionIds.includes(untagged.id), false);

    const multi = await api(`/api/v1/artworks?colour=vermilion,gold&q=${q}&limit=50`);
    assert.equal(multi.status, 200, JSON.stringify(multi.json));
    const multiIds = (multi.json.data.items || []).map((item) => item.id);
    assert.equal(multi.json.data.total, 3);
    assert.equal(multiIds.filter((id) => id === dual.id).length, 1);
    assert.deepEqual(multiIds.sort(), [vermilionLot.id, goldLot.id, dual.id].sort());

    const aliased = await api(`/api/v1/artworks?colour=red&q=${q}&limit=50`);
    assert.equal(aliased.status, 200);
    assert.deepEqual(
      (aliased.json.data.items || []).map((item) => item.id).sort(),
      [vermilionLot.id, dual.id].sort(),
    );

    const paged = await api(`/api/v1/artworks?colour=vermilion&q=${q}&limit=1&page=1`);
    assert.equal(paged.status, 200);
    assert.equal(paged.json.data.items.length, 1);
    assert.equal(paged.json.data.total, 2);
    const pageTwo = await api(`/api/v1/artworks?colour=vermilion&q=${q}&limit=1&page=2`);
    assert.equal(pageTwo.json.data.items.length, 1);
    assert.notEqual(pageTwo.json.data.items[0].id, paged.json.data.items[0].id);

    const empty = await api(`/api/v1/artworks?colour=cerulean&q=${q}`);
    assert.equal(empty.status, 200);
    assert.deepEqual(empty.json.data.items, []);
    assert.equal(empty.json.data.total, 0);

    if (bySlug.pichwai?.id) {
      const combined = await api(`/api/v1/artworks?colour=gold&artform=pichwai&q=${q}&limit=50`);
      assert.equal(combined.status, 200, JSON.stringify(combined.json));
      const combinedIds = (combined.json.data.items || []).map((item) => item.id);
      assert.deepEqual(combinedIds, [goldLot.id]);
      assert.equal(combined.json.data.total, 1);
    }
  } finally {
    if (createdIds.length > 0) {
      await db.delete(artworks).where(inArray(artworks.id, createdIds));
    }
  }
});
