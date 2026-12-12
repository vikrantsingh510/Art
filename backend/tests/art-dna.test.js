import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'url';
import { eq } from 'drizzle-orm';
import { client, db } from '../src/config/database.js';
import {
  artDnaVotes,
  artforms,
  artists,
  artworkArtforms,
  artworkColourTags,
  artworkImages,
  artworks,
} from '../src/db/schema/index.js';
import {
  ART_DNA_DECK_LIMIT,
  ART_DNA_TRAITS,
  buildArtDnaProfile,
  isEmptyArtDnaGuest,
  mapPublicDnaArtwork,
  mergeArtDnaVotes,
  rankArtDnaRecommendations,
  selectArtDnaDeck,
  uniqueArtworkIds,
} from '../src/lib/art-dna.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import { resetArtDnaRateLimit } from '../src/middlewares/art-dna-rate-limit.middleware.js';
import { ApiError } from '../src/utils/ApiError.js';
import { uniqueSlug } from '../src/utils/slug.js';
import { artDnaVoteIdsBody } from '../src/validators/art-dna.validators.js';
import { api, stopTestServer } from './helpers/http.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const otherCustomerId = '44444444-4444-4444-8444-444444444444';

function uuid(n) {
  return `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`;
}

function work(overrides = {}) {
  return {
    id: uuid(1),
    title: 'Lotus',
    artistName: 'Meera',
    medium: 'Natural Pigments',
    createdAt: '2026-01-01T00:00:00.000Z',
    isFeatured: false,
    images: [{ storagePath: 'a/cover.jpg', altText: 'Lotus', isPrimary: true, displayOrder: 0 }],
    artforms: [{ id: 'af-pichwai', slug: 'pichwai', name: 'Pichwai' }],
    colourTags: ['indigo'],
    ...overrides,
  };
}

function mockIdentity(customerId, secondId = otherCustomerId) {
  setAuthDependencies({
    verifyAccessToken: async (token) => {
      if (token === 'customer-token') {
        return { userId: customerId, email: 'collector@example.com', fullName: 'Collector One' };
      }
      if (token === 'other-customer-token') {
        return { userId: secondId, email: 'other@example.com', fullName: 'Collector Two' };
      }
      throw new ApiError(401, 'Invalid or expired access token');
    },
    provisionIdentity: async () => {},
    loadProfileWithRoles: async (userId) => ({
      profile: { id: userId, fullName: 'Collector' },
      roles: ['customer'],
    }),
  });
}

async function databaseReady() {
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    return false;
  }
  try {
    await client`SELECT 1 FROM public.art_dna_votes LIMIT 1`;
    return true;
  } catch {
    return false;
  }
}

afterEach(() => {
  resetAuthDependencies();
  resetArtDnaRateLimit();
});

after(async () => {
  await stopTestServer();
});

test('art dna migration is forward-only and grants maison_app only', () => {
  const sql = fs.readFileSync(
    path.join(backendRoot, 'src/db/migrations/0025_art_dna_votes.sql'),
    'utf8',
  );
  const journal = JSON.parse(
    fs.readFileSync(path.join(backendRoot, 'src/db/migrations/meta/_journal.json'), 'utf8'),
  );
  assert.match(sql, /CREATE TABLE "art_dna_votes"/);
  assert.match(sql, /art_dna_votes_pk/);
  assert.match(sql, /CHECK \("vote" IN \('love', 'pass'\)\)/);
  assert.match(sql, /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "art_dna_votes" TO maison_app/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.doesNotMatch(sql, /GRANT .* TO authenticated/);
  assert.doesNotMatch(sql, /INSERT INTO "art_dna_votes"/);
  assert.doesNotMatch(sql, /UPDATE "artworks"/);
  assert.equal(journal.entries.at(-1).tag, '0029_storage_admin_private_buckets');
});

test('deck selection uses unique published image works and round-robins traditions', () => {
  const pichwai = Array.from({ length: 12 }, (_, index) => work({
    id: uuid(index + 1),
    artforms: [{ slug: 'pichwai', name: 'Pichwai' }],
    title: `Pichwai ${index}`,
  }));
  const gond = work({
    id: uuid(20),
    artforms: [{ slug: 'gond', name: 'Gond' }],
    title: 'Gond grove',
  });
  const duplicate = work({ id: uuid(1), title: 'Dup' });
  const noImage = work({ id: uuid(21), images: [] });
  const picked = selectArtDnaDeck([...pichwai, gond, duplicate, noImage]);
  assert.equal(picked.length, ART_DNA_DECK_LIMIT);
  assert.equal(new Set(picked.map((item) => item.id)).size, 12);
  assert.equal(picked.some((item) => item.id === gond.id), true);
  assert.equal(picked.some((item) => item.id === noImage.id), false);
  assert.deepEqual(selectArtDnaDeck([]), []);
  assert.equal(selectArtDnaDeck(pichwai.slice(0, 3)).length, 3);
});

test('public dna DTO strips admin catalogue fields', () => {
  const mapped = mapPublicDnaArtwork({
    ...work(),
    status: 'published',
    inventoryQuantity: 4,
    rakingLightEnabled: true,
    exhibition: 'secret',
    pricePaise: 9900000,
    artforms: [{ id: 'af1', slug: 'pichwai', name: 'Pichwai', exhibition: 'gilded-edit', sortOrder: 3 }],
  });
  assert.equal(mapped.id, uuid(1));
  assert.equal(mapped.title, 'Lotus');
  assert.equal('status' in mapped, false);
  assert.equal('inventoryQuantity' in mapped, false);
  assert.equal('rakingLightEnabled' in mapped, false);
  assert.equal('pricePaise' in mapped, false);
  assert.equal('exhibition' in mapped, false);
  assert.equal(mapped.artforms[0].exhibition, undefined);
  assert.equal(mapped.artforms[0].sortOrder, undefined);
  assert.equal(mapPublicDnaArtwork({ ...work(), images: [] }), null);
});

test('trait scores use liked works only and mark unsupported traits unavailable', () => {
  const goldTanjore = work({
    id: uuid(1),
    colourTags: ['gold'],
    artforms: [{ slug: 'tanjore', name: 'Tanjore' }],
    medium: 'Gold Foil',
  });
  const passed = work({
    id: uuid(2),
    colourTags: ['noir'],
    artforms: [{ slug: 'warli', name: 'Warli' }],
    medium: 'Ink on Paper',
  });
  const catalogue = [goldTanjore];
  const profile = buildArtDnaProfile([goldTanjore], catalogue);
  const byId = Object.fromEntries(profile.traits.map((trait) => [trait.id, trait]));
  assert.equal(profile.likedCount, 1);
  assert.equal(profile.archetype.id, 'gilded-and-opulent');
  assert.equal(byId['gilded-and-opulent'].percent, 100);
  assert.equal(byId['gilded-and-opulent'].matchingCount, 1);
  assert.equal(byId['gilded-and-opulent'].likedCount, 1);
  assert.equal(byId['the-storyteller'].available, false);
  assert.equal(byId['the-storyteller'].percent, null);
  assert.equal(byId['graphic-and-modern'].available, false);
  assert.deepEqual(profile.traditions.map((item) => item.slug), ['tanjore']);
  assert.deepEqual(profile.colours.map((item) => item.id), ['gold']);
  assert.match(profile.disclaimer, /not a personality assessment/);
  const ignoredPass = buildArtDnaProfile([], [goldTanjore, passed]);
  assert.equal(ignoredPass.likedCount, 0);
  assert.equal(ignoredPass.archetype, null);
});

test('recommendations rank by liked metadata, exclude likes, and stay within eight', () => {
  const liked = work({
    id: uuid(1),
    colourTags: ['gold'],
    artforms: [{ slug: 'tanjore', name: 'Tanjore' }],
  });
  const match = work({
    id: uuid(2),
    title: 'Gilded pair',
    colourTags: ['gold'],
    artforms: [{ slug: 'tanjore', name: 'Tanjore' }],
    createdAt: '2026-02-01T00:00:00.000Z',
  });
  const weaker = work({
    id: uuid(3),
    title: 'Ivory quiet',
    colourTags: ['ivory'],
    artforms: [{ slug: 'pichwai', name: 'Pichwai' }],
  });
  const featuredTie = work({
    id: uuid(4),
    title: 'Featured gold',
    colourTags: ['gold'],
    artforms: [{ slug: 'tanjore', name: 'Tanjore' }],
    isFeatured: true,
    createdAt: '2026-01-15T00:00:00.000Z',
  });
  const unpublishedShape = work({ id: uuid(5), images: [] });
  const extras = Array.from({ length: 10 }, (_, index) => work({
    id: uuid(30 + index),
    colourTags: ['ivory'],
    artforms: [{ slug: 'pichwai', name: 'Pichwai' }],
    title: `Extra ${index}`,
  }));
  const profile = buildArtDnaProfile([liked], [liked, match, weaker, featuredTie, unpublishedShape, ...extras]);
  const ranked = rankArtDnaRecommendations(
    [liked, match, weaker, featuredTie, unpublishedShape, ...extras],
    { likedIds: [liked.id], profile },
  );
  assert.equal(ranked.some((item) => item.id === liked.id), false);
  assert.equal(ranked.some((item) => item.id === unpublishedShape.id), false);
  assert.equal(ranked[0].id, featuredTie.id);
  assert.equal(ranked[1].id, match.id);
  assert.equal(ranked.length <= 8, true);
});

test('merge unions love, never lets guest pass override account love, and ignores empty guests', () => {
  const a = uuid(1);
  const b = uuid(2);
  const c = uuid(3);
  const merged = mergeArtDnaVotes(
    { likedIds: [a], passedIds: [b] },
    { likedIds: [b, c], passedIds: [a] },
  );
  assert.deepEqual(merged.likedIds, [a, b, c]);
  assert.deepEqual(merged.passedIds, []);
  assert.equal(isEmptyArtDnaGuest({ likedIds: [], passedIds: [] }), true);
  assert.equal(isEmptyArtDnaGuest({ likedIds: [a], passedIds: [] }), false);
  const empty = mergeArtDnaVotes({ likedIds: [a], passedIds: [b] }, { likedIds: [], passedIds: [] });
  assert.deepEqual(empty.likedIds, [a]);
  assert.deepEqual(empty.passedIds, [b]);
});

test('vote body rejects client-supplied user ids and invalid artwork ids', () => {
  const ok = artDnaVoteIdsBody.safeParse({ likedIds: [uuid(1)], passedIds: [uuid(2)] });
  assert.equal(ok.success, true);
  const extra = artDnaVoteIdsBody.safeParse({ likedIds: [], passedIds: [], userId: uuid(9) });
  assert.equal(extra.success, false);
  const bad = artDnaVoteIdsBody.safeParse({ likedIds: ['not-a-uuid'], passedIds: [] });
  assert.equal(bad.success, false);
  assert.deepEqual(uniqueArtworkIds([uuid(1), uuid(1), 'nope']), [uuid(1)]);
});

test('public deck and preview use published image works only', async (t) => {
  if (!await databaseReady()) {
    t.skip('art dna schema is not reachable from this environment');
    return;
  }

  const stamp = uniqueSlug('dna');
  const created = [];
  let artformId = null;
  let artistId = null;
  try {
    const before = await api('/api/v1/art-dna/deck');
    assert.equal(before.status, 200, JSON.stringify(before.json));
    assert.equal(Array.isArray(before.json.data.items), true);
    assert.equal(before.json.data.items.length <= 12, true);
    const ids = before.json.data.items.map((item) => item.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const item of before.json.data.items) {
      assert.equal('status' in item, false);
      assert.equal('inventoryQuantity' in item, false);
      assert.equal('rakingLightEnabled' in item, false);
      assert.equal('pricePaise' in item, false);
      assert.ok(item.images?.some((image) => image.storagePath));
    }

    const listed = await api('/api/v1/artforms');
    const pichwai = (listed.json.data || []).find((item) => item.slug === 'pichwai');
    const [artform] = await db.insert(artforms).values({
      name: `${stamp} Pichwai`,
      slug: uniqueSlug(`${stamp}-pichwai`),
      isActive: true,
    }).returning();
    artformId = artform.id;
    const [artist] = await db.insert(artists).values({
      name: `${stamp} Meera`,
      slug: uniqueSlug(`${stamp}-meera`),
      status: 'published',
      publishedAt: new Date(),
    }).returning();
    artistId = artist.id;

    const [published] = await db.insert(artworks).values({
      title: `${stamp} Published`,
      slug: uniqueSlug(`${stamp}-pub`),
      artistName: artist.name,
      artistId: artist.id,
      pricePaise: 1200000,
      status: 'published',
      medium: 'Gold Foil',
    }).returning();
    const [draft] = await db.insert(artworks).values({
      title: `${stamp} Draft`,
      slug: uniqueSlug(`${stamp}-draft`),
      artistName: artist.name,
      artistId: artist.id,
      pricePaise: 1200000,
      status: 'draft',
    }).returning();
    const [blank] = await db.insert(artworks).values({
      title: `${stamp} Blank`,
      slug: uniqueSlug(`${stamp}-blank`),
      artistName: artist.name,
      artistId: artist.id,
      pricePaise: 1200000,
      status: 'published',
    }).returning();
    created.push(published.id, draft.id, blank.id);

    await db.insert(artworkArtforms).values({
      artworkId: published.id,
      artformId: pichwai?.id || artform.id,
    });
    await db.insert(artworkColourTags).values({
      artworkId: published.id,
      colour: 'gold',
    });
    await db.insert(artworkImages).values({
      artworkId: published.id,
      storagePath: `${published.id}/cover.jpg`,
      altText: 'Cover',
      isPrimary: true,
      displayOrder: 0,
    });

    const after = await api('/api/v1/art-dna/deck');
    assert.equal(after.status, 200);
    assert.equal(after.json.data.totalEligible, before.json.data.totalEligible + 1);
    assert.equal(after.json.data.items.some((item) => item.id === draft.id), false);
    assert.equal(after.json.data.items.some((item) => item.id === blank.id), false);
    assert.equal(after.json.data.available, after.json.data.totalEligible > 0);

    const preview = await api('/api/v1/art-dna/preview', {
      method: 'POST',
      body: { likedIds: [published.id, draft.id], passedIds: [blank.id] },
    });
    assert.equal(preview.status, 200, JSON.stringify(preview.json));
    assert.deepEqual(preview.json.data.likedIds, [published.id]);
    assert.equal(preview.json.data.passedIds.includes(blank.id), false);
    assert.equal(preview.json.data.recommendations.some((item) => item.id === published.id), false);
    assert.equal(preview.json.data.recommendations.some((item) => item.id === draft.id), false);
    assert.equal(preview.json.data.profile.traditions.length >= 0, true);
    ART_DNA_TRAITS.forEach((trait) => {
      const scored = preview.json.data.profile.traits.find((item) => item.id === trait.id);
      assert.ok(scored);
      if (!scored.available) {
        assert.equal(scored.percent, null);
      }
    });
  } finally {
    if (created.length) {
      await client`DELETE FROM public.artwork_images WHERE artwork_id = ANY(${created})`;
      await client`DELETE FROM public.artwork_colour_tags WHERE artwork_id = ANY(${created})`;
      await client`DELETE FROM public.artwork_artforms WHERE artwork_id = ANY(${created})`;
      await client`DELETE FROM public.artworks WHERE id = ANY(${created})`;
    }
    if (artistId) {
      await client`DELETE FROM public.artists WHERE id = ${artistId}`;
    }
    if (artformId) {
      await client`DELETE FROM public.artforms WHERE id = ${artformId}`;
    }
  }
});

test('authenticated save, retrieve, ownership, merge conflict and idempotency', async (t) => {
  if (!await databaseReady()) {
    t.skip('art dna schema is not reachable from this environment');
    return;
  }

  const profiles = await client`SELECT id FROM public.profiles LIMIT 2`;
  if (!profiles[0]?.id) {
    t.skip('no profile exists for authenticated art dna tests');
    return;
  }
  const customerId = profiles[0].id;
  const secondId = profiles[1]?.id || otherCustomerId;
  mockIdentity(customerId, secondId);

  const unauth = await api('/api/v1/art-dna/me');
  assert.equal(unauth.status, 401);
  const unauthSave = await api('/api/v1/art-dna/me', { method: 'PUT', body: { likedIds: [], passedIds: [] } });
  assert.equal(unauthSave.status, 401);
  const publicLeak = await api('/api/v1/art-dna/deck');
  assert.equal(JSON.stringify(publicLeak.json).includes(customerId), false);

  const stamp = uniqueSlug('dna-auth');
  const created = [];
  let artistId = null;
  try {
    const [artist] = await db.insert(artists).values({
      name: `${stamp} Studio`,
      slug: uniqueSlug(`${stamp}-studio`),
      status: 'published',
      publishedAt: new Date(),
    }).returning();
    artistId = artist.id;

    async function insertPublished(label, colour) {
      const [row] = await db.insert(artworks).values({
        title: `${stamp} ${label}`,
        slug: uniqueSlug(`${stamp}-${label}`),
        artistName: artist.name,
        artistId: artist.id,
        pricePaise: 1500000,
        status: 'published',
      }).returning();
      created.push(row.id);
      await db.insert(artworkImages).values({
        artworkId: row.id,
        storagePath: `${row.id}/cover.jpg`,
        altText: label,
        isPrimary: true,
        displayOrder: 0,
      });
      if (colour) {
        await db.insert(artworkColourTags).values({ artworkId: row.id, colour });
      }
      return row;
    }

    const loveA = await insertPublished('love-a', 'gold');
    const passB = await insertPublished('pass-b', 'noir');
    const loveC = await insertPublished('love-c', 'emerald');
    const [draft] = await db.insert(artworks).values({
      title: `${stamp} Draft`,
      slug: uniqueSlug(`${stamp}-draft-auth`),
      artistName: artist.name,
      artistId: artist.id,
      pricePaise: 1000,
      status: 'draft',
    }).returning();
    created.push(draft.id);

    const rejected = await api('/api/v1/art-dna/me', {
      method: 'PUT',
      headers: { Authorization: 'Bearer customer-token' },
      body: { likedIds: [draft.id], passedIds: [], userId: secondId },
    });
    assert.equal(rejected.status, 400);

    const invalid = await api('/api/v1/art-dna/me', {
      method: 'PUT',
      headers: { Authorization: 'Bearer customer-token' },
      body: { likedIds: [draft.id], passedIds: [] },
    });
    assert.equal(invalid.status, 400);

    const saved = await api('/api/v1/art-dna/me', {
      method: 'PUT',
      headers: { Authorization: 'Bearer customer-token' },
      body: { likedIds: [loveA.id], passedIds: [passB.id] },
    });
    assert.equal(saved.status, 200, JSON.stringify(saved.json));
    assert.deepEqual(saved.json.data.likedIds, [loveA.id]);
    assert.deepEqual(saved.json.data.passedIds, [passB.id]);
    assert.equal(saved.json.data.recommendations.some((item) => item.id === loveA.id), false);

    const mine = await api('/api/v1/art-dna/me', {
      headers: { Authorization: 'Bearer customer-token' },
    });
    assert.equal(mine.status, 200);
    assert.deepEqual(mine.json.data.likedIds, [loveA.id]);

    const other = await api('/api/v1/art-dna/me', {
      headers: { Authorization: 'Bearer other-customer-token' },
    });
    assert.equal(other.status, 200);
    assert.equal(other.json.data.likedIds.includes(loveA.id), false);

    const emptyMerge = await api('/api/v1/art-dna/me/merge', {
      method: 'POST',
      headers: { Authorization: 'Bearer customer-token' },
      body: { likedIds: [], passedIds: [] },
    });
    assert.equal(emptyMerge.status, 200);
    assert.deepEqual(emptyMerge.json.data.likedIds, [loveA.id]);
    assert.deepEqual(emptyMerge.json.data.passedIds, [passB.id]);

    const merged = await api('/api/v1/art-dna/me/merge', {
      method: 'POST',
      headers: { Authorization: 'Bearer customer-token' },
      body: { likedIds: [passB.id, loveC.id], passedIds: [loveA.id] },
    });
    assert.equal(merged.status, 200, JSON.stringify(merged.json));
    assert.deepEqual(merged.json.data.likedIds.sort(), [loveA.id, passB.id, loveC.id].sort());
    assert.equal(merged.json.data.passedIds.includes(loveA.id), false);

    const again = await api('/api/v1/art-dna/me/merge', {
      method: 'POST',
      headers: { Authorization: 'Bearer customer-token' },
      body: { likedIds: [passB.id, loveC.id], passedIds: [loveA.id] },
    });
    assert.equal(again.status, 200);
    assert.deepEqual(again.json.data.likedIds.sort(), merged.json.data.likedIds.sort());
    const rows = await db.select().from(artDnaVotes).where(eq(artDnaVotes.userId, customerId));
    const byArtwork = new Map(rows.map((row) => [row.artworkId, row.vote]));
    assert.equal(byArtwork.size, rows.length);
    assert.equal(byArtwork.get(loveA.id), 'love');
    assert.equal(byArtwork.get(passB.id), 'love');
    assert.equal(byArtwork.get(loveC.id), 'love');
  } finally {
    if (created.length) {
      await client`DELETE FROM public.art_dna_votes WHERE artwork_id = ANY(${created})`;
      await client`DELETE FROM public.artwork_images WHERE artwork_id = ANY(${created})`;
      await client`DELETE FROM public.artwork_colour_tags WHERE artwork_id = ANY(${created})`;
      await client`DELETE FROM public.artwork_artforms WHERE artwork_id = ANY(${created})`;
      await client`DELETE FROM public.artworks WHERE id = ANY(${created})`;
    }
    if (artistId) {
      await client`DELETE FROM public.artists WHERE id = ${artistId}`;
    }
  }
});
