import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  PRICE_BANDS,
  applyExploreChipClear,
  clearedExploreQuery,
  exploreFilterChips,
  exploreHasActiveFilters,
  exploreHref,
  parseArtformSlugs,
  parseExploreQuery,
  priceBandLabel,
} from '../lib/explore-query.js';
import { parseColourQueryIds } from '../lib/artwork-classification.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('explore query keeps search, category, collection, featured and valuation and ignores empty values', () => {
  const parsed = parseExploreQuery({
    q: 'ochre',
    categoryId: '11111111-1111-4111-8111-111111111111',
    collectionId: '22222222-2222-4222-8222-222222222222',
    featured: 'true',
    minPricePaise: '10000000',
    maxPricePaise: '30000000',
    page: '2',
  });
  assert.equal(parsed.q, 'ochre');
  assert.equal(parsed.limit, '18');
  assert.equal(parsed.collectionId, '22222222-2222-4222-8222-222222222222');
  assert.equal(parsed.featured, 'true');
  assert.equal(
    exploreHref(parsed, parsed.page),
    '/explore?q=ochre&categoryId=11111111-1111-4111-8111-111111111111&collectionId=22222222-2222-4222-8222-222222222222&minPricePaise=10000000&maxPricePaise=30000000&featured=true&page=2&limit=18',
  );
  assert.equal(exploreHref(clearedExploreQuery(parsed), 1), '/explore?page=1&limit=18');
});

test('featured=false is not an active filter and is omitted from hrefs', () => {
  const parsed = parseExploreQuery({ featured: 'false', page: '1' });
  assert.equal(exploreHasActiveFilters(parsed), false);
  assert.equal(exploreFilterChips(parsed).length, 0);
  assert.equal(exploreHref(parsed, 1), '/explore?page=1&limit=18');
});

test('active filter helpers drive chips including collection and featured', () => {
  assert.equal(exploreHasActiveFilters(parseExploreQuery({})), false);
  assert.equal(exploreHasActiveFilters(parseExploreQuery({ page: '2' })), false);
  assert.equal(exploreHasActiveFilters(parseExploreQuery({ q: 'lotus' })), true);
  assert.equal(exploreHasActiveFilters(parseExploreQuery({ featured: 'true' })), true);

  const categories = [{ id: 'cat-1', name: 'Contemporary' }];
  const collections = [{ id: 'col-1', name: 'Rivers & Rituals' }];
  const chips = exploreFilterChips(
    parseExploreQuery({
      q: 'lotus',
      categoryId: 'cat-1',
      collectionId: 'col-1',
      minPricePaise: '',
      maxPricePaise: '10000000',
      featured: 'true',
    }),
    { categories, collections },
  );
  assert.deepEqual(chips.map((chip) => chip.id), ['q', 'categoryId', 'collectionId', 'price', 'featured']);
  assert.equal(chips[1].label, 'Contemporary');
  assert.equal(chips[2].label, 'Rivers & Rituals');
  assert.equal(chips[3].label, PRICE_BANDS[0].label);
  assert.equal(chips[4].label, 'Featured lots');
  assert.equal(priceBandLabel('30000000', ''), '₹3,00,000+');
  assert.equal(exploreFilterChips(parseExploreQuery({ page: '3' })).length, 0);
});

test('removing one chip preserves remaining filters and resets page', () => {
  const current = parseExploreQuery({
    q: 'lotus',
    categoryId: 'cat-1',
    collectionId: 'col-1',
    featured: 'true',
    minPricePaise: '10000000',
    maxPricePaise: '30000000',
    page: '4',
    limit: '18',
  });
  const chips = exploreFilterChips(current, {
    categories: [{ id: 'cat-1', name: 'Contemporary' }],
    collections: [{ id: 'col-1', name: 'Rivers & Rituals' }],
  });
  const withoutCollection = applyExploreChipClear(current, chips.find((chip) => chip.id === 'collectionId').clear);
  assert.equal(withoutCollection.collectionId, '');
  assert.equal(withoutCollection.q, 'lotus');
  assert.equal(withoutCollection.categoryId, 'cat-1');
  assert.equal(withoutCollection.featured, 'true');
  assert.equal(withoutCollection.minPricePaise, '10000000');
  assert.equal(withoutCollection.page, 1);
  assert.match(
    exploreHref(withoutCollection, withoutCollection.page),
    /q=lotus/,
  );
  assert.match(
    exploreHref(withoutCollection, withoutCollection.page),
    /categoryId=cat-1/,
  );
  assert.match(
    exploreHref(withoutCollection, withoutCollection.page),
    /featured=true/,
  );
  assert.doesNotMatch(
    exploreHref(withoutCollection, withoutCollection.page),
    /collectionId=/,
  );

  const cleared = clearedExploreQuery(current);
  assert.equal(cleared.q, '');
  assert.equal(cleared.artform, '');
  assert.equal(cleared.colour, '');
  assert.equal(cleared.collectionId, '');
  assert.equal(cleared.featured, '');
  assert.equal(cleared.limit, '18');
});

test('artform query hydrates slugs, chips and explore hrefs without mixing taxonomies', () => {
  assert.deepEqual(parseArtformSlugs('pichwai'), ['pichwai']);
  assert.deepEqual(parseArtformSlugs('pichwai,gond,pichwai'), ['pichwai', 'gond']);
  assert.deepEqual(parseArtformSlugs(['warli', 'madhubani']), ['warli', 'madhubani']);
  assert.deepEqual(parseArtformSlugs('Pichwai, not a slug!,gond'), ['pichwai', 'gond']);

  const parsed = parseExploreQuery({
    artform: 'pichwai',
    categoryId: '11111111-1111-4111-8111-111111111111',
    page: '1',
  });
  assert.equal(parsed.artform, 'pichwai');
  assert.equal(exploreHasActiveFilters(parsed), true);
  assert.equal(exploreHref(parsed, 1), '/explore?artform=pichwai&categoryId=11111111-1111-4111-8111-111111111111&page=1&limit=18');
  assert.equal(exploreHref({ artform: 'pichwai' }), '/explore?artform=pichwai');

  const multi = parseExploreQuery({ artform: ['pichwai', 'gond'] });
  assert.equal(multi.artform, 'pichwai,gond');
  const chips = exploreFilterChips(multi, {
    artforms: [
      { id: 'af-1', slug: 'pichwai', name: 'Pichwai' },
      { id: 'af-2', slug: 'gond', name: 'Gond' },
    ],
  });
  assert.deepEqual(chips.map((chip) => chip.id), ['artform-pichwai', 'artform-gond']);
  assert.equal(chips[0].label, 'Pichwai');
  const withoutPichwai = applyExploreChipClear(multi, chips[0].clear);
  assert.equal(withoutPichwai.artform, 'gond');
  assert.equal(withoutPichwai.page, 1);
  assert.equal(exploreHref(clearedExploreQuery(multi), 1), '/explore?page=1&limit=18');
});

test('colour query hydrates canonical ids, chips and combined artform hrefs', () => {
  assert.deepEqual(parseColourQueryIds('vermilion'), ['vermilion']);
  assert.deepEqual(parseColourQueryIds('vermilion,gold,vermilion'), ['vermilion', 'gold']);
  assert.deepEqual(parseColourQueryIds('red,green,black'), ['vermilion', 'emerald', 'noir']);
  assert.deepEqual(parseColourQueryIds(['indigo', 'not-a-colour']), ['indigo']);

  const parsed = parseExploreQuery({
    colour: 'vermilion',
    artform: 'pichwai',
    page: '1',
  });
  assert.equal(parsed.colour, 'vermilion');
  assert.equal(parsed.artform, 'pichwai');
  assert.equal(exploreHasActiveFilters(parsed), true);
  assert.equal(
    exploreHref(parsed, 1),
    '/explore?artform=pichwai&colour=vermilion&page=1&limit=18',
  );
  assert.equal(exploreHref({ colour: 'vermilion' }), '/explore?colour=vermilion');
  assert.doesNotMatch(exploreHref({ colour: 'red' }), /colour=red/);
  assert.equal(exploreHref({ colour: 'red' }), '/explore?colour=vermilion');

  const aliased = parseExploreQuery({ colour: 'red,gold' });
  assert.equal(aliased.colour, 'vermilion,gold');
  const chips = exploreFilterChips(aliased);
  assert.deepEqual(chips.map((chip) => chip.id), ['colour-vermilion', 'colour-gold']);
  assert.equal(chips[0].label, 'Vermilion');
  const withoutVermilion = applyExploreChipClear(aliased, chips[0].clear);
  assert.equal(withoutVermilion.colour, 'gold');
  assert.equal(withoutVermilion.page, 1);
  assert.equal(exploreHref(clearedExploreQuery(aliased), 1), '/explore?page=1&limit=18');
});

test('production PRICE_BANDS stay three paise bands', () => {
  assert.equal(PRICE_BANDS.length, 3);
  assert.equal(priceBandLabel('', '10000000'), 'Under ₹1,00,000');
  assert.equal(
    exploreHref({ minPricePaise: PRICE_BANDS[0].minPricePaise, maxPricePaise: PRICE_BANDS[0].maxPricePaise }, 1),
    '/explore?maxPricePaise=10000000&page=1',
  );
  assert.equal(
    exploreHref({ minPricePaise: PRICE_BANDS[2].minPricePaise, maxPricePaise: PRICE_BANDS[2].maxPricePaise }, 1),
    '/explore?minPricePaise=30000000&page=1',
  );
});

test('catalogue filter UI keeps live controls and hides unsupported facets', () => {
  const filters = read('components/explore-filters.js');
  const layout = read('app/(gallery)/explore/layout.js');
  const page = read('app/(gallery)/explore/page.js');

  assert.match(filters, /Apply filters/);
  assert.match(filters, /Clear all/);
  assert.match(filters, /exploreFilterChips/);
  assert.match(filters, /name="q"/);
  assert.match(filters, /name="artform"/);
  assert.match(filters, /getAll\('artform'\)/);
  assert.match(filters, /id="explore-artform-filter"/);
  assert.match(filters, /name="colour"/);
  assert.match(filters, /getAll\('colour'\)/);
  assert.match(filters, /id="explore-colour-filter"/);
  assert.match(filters, /ARTWORK_COLOUR_SWATCHES/);
  assert.match(filters, /name="categoryId"/);
  assert.match(filters, /name="collectionId"/);
  assert.match(filters, /name="featured"/);
  assert.match(filters, />Artform</);
  assert.match(filters, /PRICE_BANDS/);
  assert.match(filters, /Budget/);
  assert.match(filters, /explore-shop/);
  assert.match(filters, /data-act="togglef"|explore-filter-toggle/);
  assert.doesNotMatch(filters, /lg:grid-cols-12/);
  assert.doesNotMatch(filters, /Medium|Scale|Movement/);
  assert.doesNotMatch(filters, /does not filter/);
  assert.doesNotMatch(filters, /id="sort"|name="sort"|Sort </);
  assert.doesNotMatch(filters, /Ready to ship|New arrivals|Room|Theme|Shade|artistId/);
  assert.match(filters, />Colour</);
  assert.doesNotMatch(layout, /Medium, scale and movement/);
  assert.match(layout, /listCollections/);
  assert.match(layout, /listCategories/);
  assert.match(layout, /listArtforms/);
  assert.match(layout, /artform, colour, series, collection, budget or featured lots/);
  assert.match(page, /Clear all filters/);
  assert.match(page, /exploreHasActiveFilters/);
  assert.match(page, /listArtworks/);
  assert.match(page, /artform: params.artform/);
  assert.match(page, /colour: params.colour/);
  assert.match(page, /collectionId: params.collectionId/);
  assert.match(page, /featured: params.featured/);
  assert.doesNotMatch(page, /medium|orientation|movement|artistId/);
});

test('explore filter navigation still pushes query state and keeps aria-busy', () => {
  const filters = read('components/explore-filters.js');
  const pending = read('components/explore-pending.js');
  const layout = read('app/(gallery)/explore/layout.js');
  const loading = read('app/(gallery)/explore/loading.js');
  const styles = read('app/globals.css');
  const page = read('app/(gallery)/explore/page.js');

  assert.match(filters, /aria-busy=\{pending\}/);
  assert.match(filters, /pendingButtonProps\(pending\)/);
  assert.match(filters, /router\.push\(href\)/);
  assert.match(filters, /setPending\(true\)/);
  assert.match(filters, /useExplorePending/);
  assert.match(pending, /aria-busy=\{pending\}/);
  assert.match(pending, /explore-results is-pending/);
  assert.match(pending, /isExploreLoadingChild/);
  assert.match(layout, /ExplorePendingProvider/);
  assert.match(layout, /ExploreResults/);
  assert.match(loading, /ExploreLoadingMarker/);
  assert.doesNotMatch(loading, /ArtworkGridSkeleton/);
  assert.match(styles, /\.explore-results\.is-pending[\s\S]*opacity:\s*0\.72/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce[\s\S]*\.explore-results\.is-pending[\s\S]*opacity:\s*1/);
  assert.match(page, /ArtworkCard/);
  assert.doesNotMatch(page, /'use client'/);
  assert.doesNotMatch(page, /<Reveal/);
  assert.doesNotMatch(styles, /\.explore-results[\s\S]{0,180}scale\(/);
  assert.doesNotMatch(filters, /animate-spin/);
  assert.doesNotMatch(pending, /animate-spin|shimmer/i);
});

test('explore search stays a submit field with unchanged keyboard behaviour', () => {
  const filters = read('components/explore-filters.js');
  const searchInput = filters.split('placeholder="Title, artist, monograph"')[0].slice(-320);

  assert.match(filters, /onSubmit=\{/);
  assert.match(filters, /event\.preventDefault\(\)/);
  assert.match(filters, /name="q"/);
  assert.match(filters, /autoComplete="off"/);
  assert.match(searchInput, /className="field-input"/);
  assert.match(searchInput, /name="q"/);
  assert.doesNotMatch(searchInput, /onChange|onKeyDown|onInput|onKeyUp/);
  assert.doesNotMatch(filters, /router\.push\([^)]*q/);
});

test('empty published categories and collections stay honest', () => {
  const filters = read('components/explore-filters.js');
  assert.match(filters, /Categories appear here when published/);
  assert.match(filters, /Collections appear here when published/);
  assert.match(filters, /Artforms appear here when published/);
  assert.doesNotMatch(filters, /pichwai|Meera Joshi|The Gilded Edit/);
});

test('mobile filter drawer uses existing form state and accessible close behaviour', () => {
  const filters = read('components/explore-filters.js');
  const styles = read('app/globals.css');

  assert.match(filters, /aria-expanded=\{drawerOpen\}/);
  assert.match(filters, /aria-controls=\{drawerId\}/);
  assert.match(filters, /aria-modal': 'true'/);
  assert.match(filters, /Escape/);
  assert.match(filters, /Close filters/);
  assert.match(filters, /setDrawerOpen\(false\)/);
  assert.match(filters, /document\.body\.style\.overflow = 'hidden'/);
  assert.match(styles, /@media \(max-width: 1023\.98px\)[\s\S]*\.explore-filt\.is-open/);
  assert.match(styles, /@media \(max-width: 767\.98px\)[\s\S]*\.explore-filt\.is-open[\s\S]*max-height:/);
  assert.match(styles, /\.explore-filt-overlay\.is-open/);
  assert.doesNotMatch(filters, /from 'vaul'|@radix-ui|headlessui/);
});

test('explore page keeps pagination filter preservation and honest error handling', () => {
  const page = read('app/(gallery)/explore/page.js');
  assert.match(page, /exploreHref\(params, page\)/);
  assert.match(page, /ErrorState error=\{error\} retryHref="\/explore"/);
  assert.match(page, /clearedExploreQuery\(params\)/);
  assert.doesNotMatch(page, /sort/);
});
