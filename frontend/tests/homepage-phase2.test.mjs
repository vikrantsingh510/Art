import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseExploreQuery } from '../lib/explore-query.js';
import {
  selectHomepageArtworks,
  selectSpotlightArtworks,
  takeHomepageArtworkGrid,
  takeHomepageCuratorArtwork,
} from '../lib/homepage-artworks.js';
import { selectHomepageJournal } from '../lib/homepage-journal.js';
import { PRICE_BANDS, categoryExploreHref, priceBandHref } from '../lib/storefront-nav.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

function loadHomeSource(page) {
  const start = page.indexOf('async function loadHome()');
  const end = page.indexOf('async function loadHomeJournal()');
  assert.ok(start >= 0 && end > start);
  return page.slice(start, end);
}

test('budget tiles use production PRICE_BANDS and parse back through Explore', () => {
  assert.equal(PRICE_BANDS.length, 3);
  assert.equal(PRICE_BANDS[0].label, 'Under ₹1,00,000');
  assert.equal(priceBandHref(PRICE_BANDS[0]), '/explore?maxPricePaise=10000000');
  assert.equal(priceBandHref(PRICE_BANDS[1]), '/explore?minPricePaise=10000000&maxPricePaise=30000000');
  assert.equal(priceBandHref(PRICE_BANDS[2]), '/explore?minPricePaise=30000000');

  for (const band of PRICE_BANDS) {
    const href = priceBandHref(band);
    const parsed = parseExploreQuery(Object.fromEntries(new URL(`https://example.test${href}`).searchParams));
    assert.equal(parsed.minPricePaise, band.minPricePaise);
    assert.equal(parsed.maxPricePaise, band.maxPricePaise);
  }

  const budget = read('components/homepage-budget-bands.js');
  assert.match(budget, /PRICE_BANDS\.map/);
  assert.match(budget, /priceBandHref\(band\)/);
  assert.doesNotMatch(budget, /Under ₹25,000|#shop-bud/);
});

test('journal teaser loads independently so a blog failure cannot hide the catalogue', () => {
  const page = read('app/(gallery)/(salon)/page.js');
  const home = loadHomeSource(page);
  assert.match(page, /async function loadHomeJournal/);
  assert.match(page, /listBlogs\(\{ limit: 3 \}\)/);
  assert.match(page, /selectHomepageJournal/);
  assert.match(page, /loadHomeJournal\(\)/);
  assert.doesNotMatch(home, /listBlogs/);
  assert.doesNotMatch(home, /loadHomeJournal/);
  assert.match(page, /Promise\.all\(\[\s*loadHome\(\),\s*loadHomepageHero\(\),\s*loadHomepageFaq\(\),\s*loadHomeJournal\(\),\s*loadLiveStudioViewingOffered\(\),\s*loadCommissionAvailable\(\),\s*loadArtDnaAvailable\(\),\s*\]\)/);

  const empty = selectHomepageJournal(null);
  assert.deepEqual(empty, []);
  assert.deepEqual(selectHomepageJournal([{ slug: 'note', title: 'Studio note' }, { title: 'Missing slug' }]), [
    { slug: 'note', title: 'Studio note' },
  ]);
  assert.deepEqual(
    selectHomepageJournal([
      { slug: 'draft', title: 'Hidden', status: 'draft' },
      { slug: 'live', title: 'Published note', status: 'published' },
    ]),
    [{ slug: 'live', title: 'Published note', status: 'published' }],
  );
  assert.equal(
    selectHomepageJournal([
      { slug: 'a', title: 'A' },
      { slug: 'b', title: 'B' },
      { slug: 'c', title: 'C' },
      { slug: 'd', title: 'D' },
    ]).length,
    3,
  );
});

test('empty categories and collections omit fake tiles and keep UUID/slug destinations', () => {
  const page = read('app/(gallery)/(salon)/page.js');
  const categories = read('components/homepage-category-tiles.js');
  const curator = read('components/homepage-curator-choice.js');
  const journal = read('components/homepage-journal-teaser.js');
  const showcase = read('components/homepage-collection-showcase.js');

  assert.match(categories, /if \(items\.length === 0\) \{\s*return null;/);
  assert.match(categories, /categoryExploreHref\(category\.id\)/);
  assert.equal(categoryExploreHref('11111111-1111-4111-8111-111111111111'), '/explore?categoryId=11111111-1111-4111-8111-111111111111');
  assert.match(page, /collections\.length > 0/);
  assert.match(page, /<HomepageCollectionShowcase collections=\{collections\} \/>/);
  assert.match(showcase, /href=\{`\/collections\/\$\{collection\.id\}`\}/);
  assert.match(curator, /href=\{`\/artwork\/\$\{artwork\.id\}`\}/);
  assert.match(journal, /href="\/journal"/);
  assert.match(journal, /Read the journal/);
  assert.match(journal, /Stories, guides and care/);
  assert.match(journal, /<JournalCard/);
  assert.match(journal, /variant="homepage"/);
  assert.match(journal, /items\.length === 0/);
  assert.doesNotMatch(categories, /pichwai|madhubani|#shop-af/);
  assert.doesNotMatch(page, /#home|#advisory|#journal/);
});

test('featured artist pinning, spotlight works query and FAQ remain production-backed', () => {
  const page = read('app/(gallery)/(salon)/page.js');
  const home = loadHomeSource(page);
  const focus = read('components/artist-in-focus.js');
  const trust = read('components/homepage-trust-strip.js');
  const advisory = read('components/homepage-advisory.js');

  assert.match(page, /loadHomepageFeaturedArtist\(\)/);
  assert.match(page, /featuredArtist: pinnedArtist/);
  assert.match(page, /<ArtistInFocus artist=\{featuredArtist\} works=\{spotlightWorks\}/);
  assert.match(page, /loadHomepageFaq\(\)/);
  assert.match(page, /<HomepageFaq faq=\{faq\} \/>/);
  assert.match(page, /loadHomepageHero\(\)/);
  assert.match(page, /HomepageHeroCarousel/);
  assert.match(read('components/homepage-hero-carousel.js'), /hero-frame/);
  assert.match(home, /listArtworks\(\{ featured: 'true', limit: 8 \}\)/);
  assert.doesNotMatch(home, /artistId/);
  assert.match(page, /listArtworks\(\{ artistId: artist\.id, limit: 3 \}\)/);
  assert.match(page, /selectSpotlightArtworks\(data\?\.items, \{ artist \}\)/);
  assert.match(focus, /Artist spotlight/);
  assert.match(focus, /home-spotlight/);
  assert.doesNotMatch(focus, /bg-plum/);
  assert.match(advisory, /href="\/contact"/);
  assert.doesNotMatch(advisory, /Book a consultation|toast|data-form/);
  assert.doesNotMatch(trust, /worldwide|customs|guaranteed certification|signed by every artist|curators on call/i);
  assert.doesNotMatch(page, /Subscribe|newsletter|localStorage/);
});

test('curator highlight uses the first real selected artwork and leaves the rest in the grid', () => {
  const featured = { id: 'a', title: 'Lotus' };
  const later = { id: 'b', title: 'River' };
  const selected = selectHomepageArtworks([featured], [later, featured], { limit: 8 });
  assert.equal(takeHomepageCuratorArtwork(selected).id, 'a');
  assert.deepEqual(takeHomepageArtworkGrid(selected).map((item) => item.id), ['b']);
  assert.equal(takeHomepageCuratorArtwork([]), null);
  assert.deepEqual(selectSpotlightArtworks([{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }]).map((item) => item.id), [
    '1',
    '2',
    '3',
  ]);
  assert.deepEqual(selectSpotlightArtworks([], { artist: { id: 'a1' } }), []);
  assert.deepEqual(
    selectSpotlightArtworks(
      [{ id: 'other', artist: { id: 'a2' } }, { id: 'mine', artist: { id: 'a1' } }],
      { artist: { id: 'a1' } },
    ).map((item) => item.id),
    ['mine'],
  );
});
