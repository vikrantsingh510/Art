import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createMatchRoomColourSession, detectColoursFromHex } from '../lib/match-room-colour.js';
import {
  MATCH_ROOM_CATALOGUE_MAX_PAGES,
  MATCH_ROOM_CATALOGUE_PAGE_SIZE,
  MATCH_ROOM_RECOMMENDATION_LIMIT,
  MATCH_ROOM_NEUTRAL_CONTRAST_CATEGORIES,
  MATCH_ROOM_SATURATED_CONTRAST_CATEGORIES,
  contrastCategoriesFor,
  isMatchRoomEligibleArtwork,
  isNeutralRoomPalette,
  loadMatchRoomCatalogue,
  matchRoomActiveCategories,
  matchRoomRecommendationView,
  recommendContrast,
  recommendHarmonise,
  recommendMatchRoomArtworks,
} from '../lib/match-room-recommendations.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

function work({
  id,
  title = id,
  colourTags = [],
  pricePaise = 100000,
  status = 'published',
  images = [{ storagePath: `${id}/primary.jpg`, isPrimary: true, displayOrder: 0 }],
  artistName = 'Studio',
} = {}) {
  return { id, title, colourTags, pricePaise, status, images, artistName };
}

const catalogue = [
  work({ id: 'a-gold-ivory', colourTags: ['gold', 'ivory'], pricePaise: 200000 }),
  work({ id: 'b-gold', colourTags: ['gold'], pricePaise: 900000 }),
  work({ id: 'c-ivory-earth-gold', colourTags: ['ivory', 'earth', 'gold'], pricePaise: 150000 }),
  work({ id: 'd-vermilion', colourTags: ['vermilion'], pricePaise: 800000 }),
  work({ id: 'e-indigo', colourTags: ['indigo'], pricePaise: 700000 }),
  work({ id: 'f-emerald', colourTags: ['emerald'], pricePaise: 650000 }),
  work({ id: 'g-noir', colourTags: ['noir'], pricePaise: 120000 }),
  work({ id: 'h-untagged', colourTags: [], pricePaise: 999999 }),
  work({ id: 'i-draft', colourTags: ['gold'], status: 'draft', pricePaise: 500000 }),
  work({ id: 'j-no-image', colourTags: ['gold'], images: [], pricePaise: 400000 }),
  work({ id: 'k-duplicate', colourTags: ['gold'], pricePaise: 100000 }),
];

test('harmonise matches colour-tag overlap, scores, empties, cap and deterministic order', () => {
  const detected = ['ivory', 'earth', 'gold'];
  const result = recommendHarmonise(catalogue, detected);
  assert.deepEqual(result.map((item) => item.id), ['c-ivory-earth-gold', 'a-gold-ivory', 'b-gold']);
  assert.equal(result.length, 3);
  assert.equal(result.some((item) => item.id === 'h-untagged'), false);
  assert.equal(result.some((item) => item.id === 'i-draft'), false);
  assert.equal(result.some((item) => item.id === 'j-no-image'), false);

  const none = recommendHarmonise(catalogue, ['vermilion']);
  assert.deepEqual(none.map((item) => item.id), ['d-vermilion']);

  assert.deepEqual(recommendHarmonise(catalogue, ['ivory', 'earth', 'gold', 'noir']).length, 3);
  assert.deepEqual(recommendHarmonise(catalogue, []), []);
  assert.deepEqual(recommendHarmonise([work({ id: 'empty', colourTags: [] })], ['gold']), []);

  const dupes = recommendHarmonise([
    work({ id: 'same', colourTags: ['gold'] }),
    work({ id: 'same', colourTags: ['gold', 'ivory'] }),
  ], ['gold', 'ivory']);
  assert.deepEqual(dupes.map((item) => item.id), ['same']);

  const first = recommendHarmonise(catalogue, detected).map((item) => item.id);
  const second = recommendHarmonise(catalogue, detected).map((item) => item.id);
  assert.deepEqual(first, second);
});

test('statement contrast follows the prototype neutral-room rule and highest price', () => {
  assert.equal(isNeutralRoomPalette(['ivory', 'earth', 'noir']), true);
  assert.equal(isNeutralRoomPalette(['ivory']), true);
  assert.equal(isNeutralRoomPalette(['ivory', 'gold']), false);
  assert.equal(isNeutralRoomPalette([]), false);
  assert.deepEqual(contrastCategoriesFor(['ivory', 'earth']), MATCH_ROOM_NEUTRAL_CONTRAST_CATEGORIES);
  assert.deepEqual(contrastCategoriesFor(['vermilion']), MATCH_ROOM_SATURATED_CONTRAST_CATEGORIES);

  const neutral = recommendContrast(catalogue, ['ivory', 'earth']);
  assert.deepEqual(neutral.map((item) => item.id), ['b-gold', 'd-vermilion', 'e-indigo']);

  const saturated = recommendContrast(catalogue, ['vermilion']);
  assert.deepEqual(saturated.map((item) => item.id), ['b-gold', 'a-gold-ivory', 'c-ivory-earth-gold']);

  const combined = recommendMatchRoomArtworks(catalogue, ['ivory', 'earth', 'gold']);
  assert.deepEqual(combined.harmonise.map((item) => item.id), ['c-ivory-earth-gold', 'a-gold-ivory', 'b-gold']);
  assert.equal(combined.contrast.some((item) => combined.harmoniseAll.some((harm) => harm.id === item.id)), false);
  assert.deepEqual(combined.contrast.map((item) => item.id), []);
  assert.ok(combined.harmoniseAll.some((item) => item.id === 'k-duplicate'));

  const neutralRoom = recommendMatchRoomArtworks(catalogue, ['ivory', 'earth']);
  assert.equal(neutralRoom.contrast.some((item) => neutralRoom.harmonise.some((harm) => harm.id === item.id)), false);
  assert.deepEqual(neutralRoom.contrast.map((item) => item.id), ['b-gold', 'd-vermilion', 'e-indigo']);

  const invalidPrice = recommendContrast([
    work({ id: 'cheap-gold', colourTags: ['gold'], pricePaise: 100 }),
    work({ id: 'bad-price', colourTags: ['gold'], pricePaise: 'nope' }),
    work({ id: 'mid-gold', colourTags: ['gold'], pricePaise: 500 }),
  ], ['ivory']);
  assert.deepEqual(invalidPrice.map((item) => item.id), ['mid-gold', 'cheap-gold', 'bad-price']);

  assert.deepEqual(
    recommendContrast([work({ id: 'only-noir', colourTags: ['noir'] })], ['noir']).map((item) => item.id),
    [],
  );
  assert.deepEqual(recommendContrast(catalogue, []), []);
});

test('catalogue eligibility keeps published tagged imaged works and real prices', () => {
  assert.equal(isMatchRoomEligibleArtwork(work({ id: 'ok', colourTags: ['gold'] })), true);
  assert.equal(isMatchRoomEligibleArtwork(work({ id: 'draft', colourTags: ['gold'], status: 'draft' })), false);
  assert.equal(isMatchRoomEligibleArtwork(work({ id: 'blank', colourTags: [] })), false);
  assert.equal(isMatchRoomEligibleArtwork(work({ id: 'photo-less', colourTags: ['gold'], images: [] })), false);

  const recs = recommendMatchRoomArtworks(catalogue, ['gold']);
  const gold = recs.harmonise.find((item) => item.id === 'b-gold');
  assert.equal(gold.pricePaise, 900000);
  assert.equal(gold.title, 'b-gold');
  assert.equal(gold.id, 'b-gold');
});

test('catalogue loader paginates through public list pages and stops at the cap', async () => {
  const calls = [];
  const pages = {
    1: { items: [work({ id: 'p1', colourTags: ['gold'] })], total: 3 },
    2: { items: [work({ id: 'p2', colourTags: ['ivory'] })], total: 3 },
    3: { items: [work({ id: 'p3', colourTags: ['noir'] })], total: 3 },
  };
  const loaded = await loadMatchRoomCatalogue(async (query) => {
    calls.push(query);
    return pages[query.page];
  });
  assert.equal(calls[0].limit, MATCH_ROOM_CATALOGUE_PAGE_SIZE);
  assert.deepEqual(loaded.items.map((item) => item.id), ['p1', 'p2', 'p3']);
  assert.equal(loaded.truncated, false);
  assert.equal(loaded.total, 3);

  let page = 0;
  const capped = await loadMatchRoomCatalogue(async () => {
    page += 1;
    return {
      items: [work({ id: `cap-${page}`, colourTags: ['gold'] })],
      total: MATCH_ROOM_CATALOGUE_PAGE_SIZE * (MATCH_ROOM_CATALOGUE_MAX_PAGES + 5),
    };
  });
  assert.equal(page, MATCH_ROOM_CATALOGUE_MAX_PAGES);
  assert.equal(capped.truncated, true);
  assert.equal(capped.items.length, MATCH_ROOM_CATALOGUE_MAX_PAGES);
});

test('palette combinations stay deterministic and never invent filler works', () => {
  const ivoryEarthGold = recommendMatchRoomArtworks(catalogue, ['ivory', 'earth', 'gold']);
  assert.deepEqual(ivoryEarthGold.harmonise.map((item) => item.id), ['c-ivory-earth-gold', 'a-gold-ivory', 'b-gold']);
  assert.ok(ivoryEarthGold.harmoniseAll.length >= ivoryEarthGold.harmonise.length);
  assert.equal(ivoryEarthGold.harmonise.length <= MATCH_ROOM_RECOMMENDATION_LIMIT, true);

  const indigoEmerald = recommendMatchRoomArtworks(catalogue, ['indigo', 'emerald']);
  assert.deepEqual(indigoEmerald.harmonise.map((item) => item.id), ['e-indigo', 'f-emerald']);
  assert.deepEqual(indigoEmerald.contrast.map((item) => item.id), ['b-gold', 'a-gold-ivory', 'c-ivory-earth-gold']);

  const vermilionGold = recommendMatchRoomArtworks(catalogue, ['vermilion', 'gold']);
  assert.deepEqual(vermilionGold.harmonise.map((item) => item.id), ['a-gold-ivory', 'b-gold', 'c-ivory-earth-gold']);
  assert.equal(vermilionGold.harmonise.some((item) => item.id === 'd-vermilion'), false);
  assert.deepEqual(
    vermilionGold.harmoniseAll.map((item) => item.id).slice(0, 4),
    ['a-gold-ivory', 'b-gold', 'c-ivory-earth-gold', 'd-vermilion'],
  );
  assert.equal(vermilionGold.contrast.some((item) => vermilionGold.harmoniseAll.some((harm) => harm.id === item.id)), false);

  const noirIvory = recommendMatchRoomArtworks(catalogue, ['noir', 'ivory']);
  assert.equal(isNeutralRoomPalette(['noir', 'ivory']), true);
  assert.deepEqual(noirIvory.harmonise.map((item) => item.id), ['a-gold-ivory', 'c-ivory-earth-gold', 'g-noir']);
  assert.deepEqual(noirIvory.contrast.map((item) => item.id), ['b-gold', 'd-vermilion', 'e-indigo']);

  const expanded = recommendMatchRoomArtworks(catalogue, ['gold']);
  assert.equal(expanded.harmonise.length, 3);
  assert.ok(expanded.harmoniseAll.length > 3);
  assert.deepEqual(expanded.harmoniseAll.slice(0, 3).map((item) => item.id), expanded.harmonise.map((item) => item.id));
  assert.equal(expanded.harmoniseAll.some((item) => item.id === 'h-untagged' || item.id === 'i-draft' || item.id === 'j-no-image'), false);

  const large = Array.from({ length: 80 }, (_, index) => work({
    id: `lot-${String(index).padStart(3, '0')}`,
    colourTags: ['gold'],
    pricePaise: 1000 + index,
  }));
  const many = recommendMatchRoomArtworks(large, ['gold']);
  assert.equal(many.harmonise.length, 3);
  assert.equal(many.harmoniseAll.length, 80);
  assert.deepEqual(many.harmonise.map((item) => item.id), ['lot-000', 'lot-001', 'lot-002']);
  assert.equal(many.contrast.length, 0);
});

test('photo and manual detection feed recommendations without stale source mixing', async () => {
  const session = createMatchRoomColourSession({
    detectFromHex: detectColoursFromHex,
    detectFromFile: async () => ({
      source: 'photo',
      categories: ['noir'],
      detectedColours: [],
      previewUrl: 'blob:room',
    }),
  });
  assert.deepEqual(matchRoomActiveCategories(session.getState()), ['ivory']);
  const ivory = recommendMatchRoomArtworks(catalogue, matchRoomActiveCategories(session.getState()));
  assert.equal(ivory.harmonise.some((item) => item.colourTags.includes('ivory')), true);

  session.setManualHex('#1f3566');
  assert.equal(session.getState().activeSource, 'manual');
  assert.deepEqual(matchRoomActiveCategories(session.getState()), ['indigo']);
  const indigo = recommendMatchRoomArtworks(catalogue, matchRoomActiveCategories(session.getState()));
  assert.deepEqual(indigo.harmonise.map((item) => item.id), ['e-indigo']);

  await session.selectPhoto({ name: 'room.jpg', type: 'image/jpeg', size: 12 });
  assert.equal(session.getState().activeSource, 'photo');
  const fromPhoto = recommendMatchRoomArtworks(catalogue, matchRoomActiveCategories(session.getState()));
  assert.deepEqual(fromPhoto.harmonise.map((item) => item.id), ['g-noir']);

  session.removePhoto();
  assert.equal(session.getState().activeSource, 'manual');
  assert.deepEqual(matchRoomActiveCategories(session.getState()), ['indigo']);
});

test('recommendation view distinguishes loading, error, unclassified and empty groups', () => {
  assert.equal(matchRoomRecommendationView({ catalogueLoading: true }).kind, 'catalogue-loading');
  assert.equal(matchRoomRecommendationView({ catalogueError: 'offline' }).kind, 'catalogue-error');
  assert.equal(matchRoomRecommendationView({
    catalogue: [work({ id: 'bare', colourTags: [] })],
    categories: ['gold'],
  }).kind, 'unclassified');
  const emptyGroups = matchRoomRecommendationView({
    catalogue: [work({ id: 'only-gold', colourTags: ['gold'] })],
    categories: ['noir'],
  });
  assert.equal(emptyGroups.kind, 'ready');
  assert.deepEqual(emptyGroups.harmonise, []);
  assert.equal(emptyGroups.contrast.length > 0, true);
  assert.equal(matchRoomRecommendationView({
    catalogue,
    categories: ['gold'],
    detectionPending: true,
  }).kind, 'updating');
  const truncated = matchRoomRecommendationView({
    catalogue,
    categories: ['gold'],
    catalogueTruncated: true,
  });
  assert.equal(truncated.truncated, true);
  assert.ok(truncated.harmoniseAll.length >= truncated.harmonise.length);
});

test('recommendation UI uses real artwork links and does not alter the homepage tile', () => {
  const panel = read('components/match-room-recommendations.js');
  const card = read('components/match-room-recommendation-card.js');
  const view = read('components/artwork-card-view.js');
  const studio = read('components/match-room-studio.js');
  const page = read('app/dev/match-room/page.js');
  const detector = read('components/match-room-colour-detector.js');
  const homepage = read('lib/homepage-gallery-technology.js');

  assert.match(panel, /Harmonise with your space/);
  assert.match(panel, /Artworks that echo the colours in your room/);
  assert.match(panel, /Make a statement/);
  assert.match(panel, /Artworks that bring a contrasting accent to your space/);
  assert.match(panel, /No tagged artworks currently match the room palette/);
  assert.match(panel, /Matching artworks will appear as the collection is classified/);
  assert.match(panel, /match-room-catalogue-loading/);
  assert.match(panel, /match-room-catalogue-error/);
  assert.match(panel, /Retry/);
  assert.match(panel, /listArtworks/);
  assert.match(panel, /Explore all Harmonise artworks/);
  assert.match(panel, /Explore all Statement Contrast artworks/);
  assert.match(panel, /Show fewer Harmonise artworks/);
  assert.match(panel, /\$\{testId\}-explore/);
  assert.match(panel, /match-room-catalogue-truncated/);
  assert.match(card, /ArtworkCardView/);
  assert.match(card, /showFavourite=\{false\}/);
  assert.match(view, /\/artwork\/\$\{artwork\.id\}/);
  assert.match(view, /formatInrFromPaise/);
  assert.match(view, /ArtworkImage/);
  assert.match(studio, /MatchRoomColourDetector/);
  assert.match(studio, /matchRoomActiveCategories/);
  assert.match(page, /MatchRoomStudio/);
  assert.match(page, /NODE_ENV === 'production'/);
  assert.doesNotMatch(detector, /recommendHarmonise|listArtworks/);
  assert.doesNotMatch(homepage, /href: '\/dev\/match-room'/);
  assert.match(homepage, /MATCH_MY_ROOM_ROUTE/);
});
