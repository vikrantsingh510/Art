import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { eq } from 'drizzle-orm';
import { db } from '../src/config/database.js';
import {
  artists,
  artworkImages,
  artworks,
  blogs,
  categories,
} from '../src/db/schema/index.js';
import { SEARCH_LIMITS, escapeIlike } from '../src/services/search.service.js';
import { uniqueSlug } from '../src/utils/slug.js';
import { searchQuery } from '../src/validators/search.validators.js';
import { api, stopTestServer } from './helpers/http.js';

async function databaseReady() {
  const health = await api('/api/v1/health/db');
  return health.status === 200;
}

async function cleanup(ids) {
  if (ids.artworkIds?.length) {
    for (const id of ids.artworkIds) {
      await db.delete(artworks).where(eq(artworks.id, id));
    }
  }
  if (ids.artistIds?.length) {
    for (const id of ids.artistIds) {
      await db.delete(artists).where(eq(artists.id, id));
    }
  }
  if (ids.blogIds?.length) {
    for (const id of ids.blogIds) {
      await db.delete(blogs).where(eq(blogs.id, id));
    }
  }
  if (ids.categoryIds?.length) {
    for (const id of ids.categoryIds) {
      await db.delete(categories).where(eq(categories.id, id));
    }
  }
}

after(async () => {
  await stopTestServer();
});

test('search validator requires a trimmed query', () => {
  assert.equal(searchQuery.parse({ q: '  lotus  ' }).q, 'lotus');
  assert.throws(() => searchQuery.parse({ q: '' }));
  assert.throws(() => searchQuery.parse({ q: '   ' }));
  assert.equal(SEARCH_LIMITS.artworks, 6);
  assert.equal(escapeIlike('100%_off'), '100\\%\\_off');
});

test('public search rejects missing and empty queries', async () => {
  const missing = await api('/api/v1/search');
  assert.equal(missing.status, 400);
  const empty = await api('/api/v1/search?q=');
  assert.equal(empty.status, 400);
});

test('public search matches published records only, case-insensitively', async (t) => {
  if (!await databaseReady()) {
    t.skip('database unavailable');
    return;
  }

  const token = `srch${Date.now()}`;
  const ids = { artworkIds: [], artistIds: [], blogIds: [], categoryIds: [] };

  try {
    const [publishedArtist] = await db.insert(artists).values({
      name: `${token} Meera Live`,
      slug: uniqueSlug(`${token}-meera-live`),
      artisticStyle: 'Pichwai',
      medium: 'Natural pigment',
      status: 'published',
      publishedAt: new Date(),
    }).returning();
    const [draftArtist] = await db.insert(artists).values({
      name: `${token} Draft Artist`,
      slug: uniqueSlug(`${token}-draft-artist`),
      artisticStyle: 'Pichwai',
      status: 'draft',
    }).returning();
    ids.artistIds.push(publishedArtist.id, draftArtist.id);

    const [publishedArtwork] = await db.insert(artworks).values({
      title: `${token} Lotus Pond`,
      slug: uniqueSlug(`${token}-lotus-pond`),
      artistName: 'Published Atelier',
      medium: 'Pichwai',
      pricePaise: 18500000,
      status: 'published',
    }).returning();
    const [draftArtwork] = await db.insert(artworks).values({
      title: `${token} Hidden Lotus`,
      slug: uniqueSlug(`${token}-hidden-lotus`),
      artistName: 'Draft Atelier',
      medium: 'Pichwai',
      pricePaise: 1200000,
      status: 'draft',
    }).returning();
    ids.artworkIds.push(publishedArtwork.id, draftArtwork.id);

    await db.insert(artworkImages).values({
      artworkId: publishedArtwork.id,
      storagePath: `${publishedArtwork.id}/primary.jpg`,
      altText: 'Lotus pond',
      displayOrder: 0,
      isPrimary: true,
    });

    const [publishedBlog] = await db.insert(blogs).values({
      title: `${token} Reading Pichwai`,
      slug: uniqueSlug(`${token}-reading-pichwai`),
      excerpt: 'A note on Nathdwara ateliers.',
      body: 'Published journal body.',
      status: 'published',
      publishedAt: new Date(),
    }).returning();
    const [draftBlog] = await db.insert(blogs).values({
      title: `${token} Draft Pichwai`,
      slug: uniqueSlug(`${token}-draft-pichwai`),
      excerpt: 'Not public.',
      body: 'Draft body.',
      status: 'draft',
    }).returning();
    ids.blogIds.push(publishedBlog.id, draftBlog.id);

    const [activeCategory] = await db.insert(categories).values({
      name: `${token} Pichwai`,
      slug: uniqueSlug(`${token}-pichwai`),
      description: 'Temple painting from Nathdwara.',
      isActive: true,
    }).returning();
    const [inactiveCategory] = await db.insert(categories).values({
      name: `${token} Inactive Pichwai`,
      slug: uniqueSlug(`${token}-inactive-pichwai`),
      description: 'Hidden artform.',
      isActive: false,
    }).returning();
    ids.categoryIds.push(activeCategory.id, inactiveCategory.id);

    const partial = token.slice(0, Math.max(6, token.length - 3));
    const response = await api(`/api/v1/search?q=${encodeURIComponent(partial)}`);
    assert.equal(response.status, 200);
    assert.equal(response.json.success, true);

    const data = response.json.data;
    assert.equal(data.query, partial);
    assert.equal(Array.isArray(data.artworks), true);
    assert.equal(Array.isArray(data.artists), true);
    assert.equal(Array.isArray(data.articles), true);
    assert.equal(Array.isArray(data.artforms), true);

    assert.equal(data.artworks.some((item) => item.id === publishedArtwork.id), true);
    assert.equal(data.artworks.some((item) => item.id === draftArtwork.id), false);
    const artwork = data.artworks.find((item) => item.id === publishedArtwork.id);
    assert.equal(artwork.href, `/artwork/${publishedArtwork.id}`);
    assert.equal(artwork.pricePaise, 18500000);
    assert.equal(artwork.imagePath, `${publishedArtwork.id}/primary.jpg`);

    assert.equal(data.artists.some((item) => item.id === publishedArtist.id), true);
    assert.equal(data.artists.some((item) => item.id === draftArtist.id), false);
    const artist = data.artists.find((item) => item.id === publishedArtist.id);
    assert.equal(artist.href, `/artists/${publishedArtist.slug}`);
    assert.equal(artist.speciality, 'Pichwai');

    assert.equal(data.articles.some((item) => item.id === publishedBlog.id), true);
    assert.equal(data.articles.some((item) => item.id === draftBlog.id), false);
    const article = data.articles.find((item) => item.id === publishedBlog.id);
    assert.equal(article.href, `/journal/${publishedBlog.slug}`);

    assert.equal(data.artforms.some((item) => item.id === activeCategory.id), true);
    assert.equal(data.artforms.some((item) => item.id === inactiveCategory.id), false);
    const artform = data.artforms.find((item) => item.id === activeCategory.id);
    assert.equal(artform.href, `/explore?categoryId=${encodeURIComponent(activeCategory.id)}`);

    const upper = await api(`/api/v1/search?q=${encodeURIComponent(token.toUpperCase())}`);
    assert.equal(upper.status, 200);
    assert.equal(upper.json.data.artworks.some((item) => item.id === publishedArtwork.id), true);
  } finally {
    await cleanup(ids);
  }
});
