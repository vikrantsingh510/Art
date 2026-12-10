import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { exploreHref, parseExploreQuery } from '../lib/explore-query.js';
import { artformCoverUrl, selectPublicArtforms } from '../lib/homepage-artforms.js';
import { artformExploreHref } from '../lib/storefront-nav.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('homepage artform tiles sit below Master Artists and use public artform records', () => {
  const page = read('app/(gallery)/(salon)/page.js');
  const tiles = read('components/homepage-artform-tiles.js');
  const styles = read('app/globals.css');
  const knowIndex = page.indexOf('<ArtistsToKnow');
  const artformIndex = page.indexOf('<HomepageArtformTiles');
  const categoryIndex = page.indexOf('<HomepageCategoryTiles');

  assert.match(page, /listArtforms\(\)\.catch/);
  assert.match(page, /selectPublicArtforms\(artformList\)/);
  assert.match(page, /<HomepageArtformTiles artforms=\{artforms\} \/>/);
  assert.ok(knowIndex > 0 && knowIndex < artformIndex);
  assert.ok(artformIndex > 0 && artformIndex < categoryIndex);

  assert.match(tiles, /Twelve living traditions/);
  assert.match(tiles, /Explore by artform/);
  assert.match(tiles, /All artforms/);
  assert.match(tiles, /href="\/explore"/);
  assert.match(tiles, /artformExploreHref\(artform\.slug\)/);
  assert.match(tiles, /artformCoverUrl\(artform\)/);
  assert.match(tiles, /selectPublicArtforms\(artforms\)/);
  assert.match(tiles, /home-artform-tile-empty/);
  assert.doesNotMatch(tiles, /pichwai|tanjore|madhubani|#shop-af/);
  assert.doesNotMatch(tiles, /categoryExploreHref|categoryId/);
  assert.doesNotMatch(page, /listArtworks\(\{ artform/);

  assert.match(styles, /\.home-artform-grid \{[\s\S]*repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(styles, /@media \(min-width: 768px\) \{\s*\.home-artform-grid \{[\s\S]*repeat\(3,/);
  assert.match(styles, /@media \(min-width: 1024px\) \{\s*\.home-artform-grid \{[\s\S]*repeat\(4,/);
  assert.match(styles, /@media \(min-width: 1280px\) \{\s*\.home-artform-grid \{[\s\S]*repeat\(6,/);
  assert.match(styles, /\.home-artform-tile:focus-visible/);
  assert.match(styles, /@media \(hover: hover\) and \(pointer: fine\)/);
});

test('public artform selection drops duplicates and never uses hotlinked covers', () => {
  const items = selectPublicArtforms([
    { id: '1', slug: 'pichwai', name: 'Pichwai' },
    { id: '1', slug: 'pichwai', name: 'Pichwai duplicate id' },
    { id: '2', slug: 'pichwai', name: 'Pichwai duplicate slug' },
    { id: '3', slug: 'gond', name: 'Gond' },
    { id: '4', name: 'Missing slug' },
    null,
  ]);
  assert.deepEqual(items.map((item) => item.slug), ['pichwai', 'gond']);

  assert.equal(artformCoverUrl({ coverImage: null }), null);
  assert.equal(artformCoverUrl({ coverImage: { storagePath: 'https://evil.example/pichwai.jpg' } }), null);
  assert.equal(
    artformCoverUrl({
      coverImage: { storagePath: '506b0baa-f6e2-4d19-9922-7979b314fa69/pichwai.jpg' },
    }),
    '/media/display/506b0baa-f6e2-4d19-9922-7979b314fa69/pichwai.jpg',
  );

  const publicUrl = (storagePath) => (
    `https://example.supabase.co/storage/v1/object/public/artwork-images/${storagePath}`
  );
  const dedicated = artformCoverUrl({
    coverImagePath: 'artforms/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/cover.webp',
    updatedAt: '2026-12-10T12:00:00.000Z',
    coverImage: { storagePath: '506b0baa-f6e2-4d19-9922-7979b314fa69/pichwai.jpg' },
  }, { publicUrl });
  assert.match(dedicated, /\/artforms\/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa\/cover\.webp/);
  assert.match(dedicated, /v=2026-12-10T12%3A00%3A00\.000Z/);
  assert.doesNotMatch(dedicated, /pichwai\.jpg/);

  assert.equal(
    artformCoverUrl({
      coverImagePath: 'https://evil.example/pichwai.jpg',
      coverImage: { storagePath: '506b0baa-f6e2-4d19-9922-7979b314fa69/pichwai.jpg' },
    }, { publicUrl }),
    null,
  );

  const later = artformCoverUrl({
    coverImagePath: 'artforms/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/cover.webp',
    updatedAt: '2026-12-11T12:00:00.000Z',
  }, { publicUrl });
  assert.notEqual(dedicated, later);

  assert.equal(artformCoverUrl({ coverImagePath: null, coverImage: null }), null);
});

test('artform cards navigate with the stable slug query used by Explore', () => {
  assert.equal(artformExploreHref('pichwai'), '/explore?artform=pichwai');
  assert.equal(artformExploreHref('Pichwai'), '/explore?artform=pichwai');
  assert.equal(artformExploreHref('not a slug'), '/explore');
  const parsed = parseExploreQuery(Object.fromEntries(new URL('https://example.test/explore?artform=pichwai').searchParams));
  assert.equal(parsed.artform, 'pichwai');
  assert.equal(exploreHref(parsed, 1), '/explore?artform=pichwai&page=1&limit=18');
});
