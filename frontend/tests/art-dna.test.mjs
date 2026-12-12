import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ART_DNA_ACCOUNT_ROUTE,
  ART_DNA_COPY,
  ART_DNA_DECK_LIMIT,
  ART_DNA_FEATURE_ID,
  ART_DNA_ROUTE,
  ART_DNA_STORAGE_KEY,
  ART_DNA_TRAITS,
  buildArtDnaProfile,
  clearArtDnaState,
  emptyArtDnaState,
  isArtDnaAvailable,
  isEmptyArtDnaGuest,
  mergeArtDnaVotes,
  parseArtDnaState,
  rankArtDnaRecommendations,
  readArtDnaState,
  selectArtDnaDeck,
  uniqueArtworkIds,
  votesFromMap,
  writeArtDnaState,
} from '../lib/art-dna.js';
import {
  BUY_WITH_CONFIDENCE_FEATURES,
  liveBuyWithConfidenceFeatures,
} from '../lib/homepage-buy-with-confidence.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(frontendRoot, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

function uuid(n) {
  return `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`;
}

function work(overrides = {}) {
  return {
    id: uuid(1),
    title: 'Lotus pond',
    artistName: 'Meera',
    medium: 'Natural Pigments',
    createdAt: '2026-01-01T00:00:00.000Z',
    images: [{ storagePath: 'a/cover.jpg', altText: 'Lotus', isPrimary: true, displayOrder: 0 }],
    artforms: [{ id: 'af-pichwai', slug: 'pichwai', name: 'Pichwai' }],
    colourTags: ['indigo'],
    ...overrides,
  };
}

function memoryStorage(initial = {}) {
  const store = { ...initial };
  return {
    getItem: (key) => (Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null),
    setItem: (key, value) => {
      store[key] = String(value);
    },
    removeItem: (key) => {
      delete store[key];
    },
    store,
  };
}

test('homepage Art DNA card uses the production route and stays gated', () => {
  assert.equal(ART_DNA_ROUTE, '/art-dna');
  assert.equal(ART_DNA_ACCOUNT_ROUTE, '/account/art-dna');
  const hidden = liveBuyWithConfidenceFeatures().find((item) => item.id === ART_DNA_FEATURE_ID);
  assert.equal(hidden, undefined);
  const shown = liveBuyWithConfidenceFeatures({ artDnaAvailable: true }).find((item) => item.id === ART_DNA_FEATURE_ID);
  assert.equal(shown.href, ART_DNA_ROUTE);
  assert.equal(shown.cta, 'Find your DNA');
  const staticFeature = BUY_WITH_CONFIDENCE_FEATURES.find((item) => item.id === ART_DNA_FEATURE_ID);
  assert.equal(staticFeature.href, ART_DNA_ROUTE);

  const withoutDna = liveBuyWithConfidenceFeatures({
    viewingRequestAvailable: true,
    commissionAvailable: true,
  }).map((item) => item.id);
  assert.equal(withoutDna.includes('art-dna'), false);
  assert.deepEqual(withoutDna, [
    'signs-of-the-hand',
    'authenticity-ledger',
    'live-studio-viewing',
    'original-or-print',
    'commission-an-artist',
  ]);

  const home = read('app/(gallery)/(salon)/page.js');
  const confidence = read('lib/homepage-buy-with-confidence.js');
  const section = read('components/homepage-buy-with-confidence.js');
  assert.match(home, /loadArtDnaAvailable/);
  assert.match(home, /artDnaAvailable=\{artDnaAvailable === true\}/);
  assert.match(section, /artDnaAvailable/);
  assert.match(confidence, /ART_DNA_ROUTE/);
  assert.doesNotMatch(home, /#dna|href: '#dna'/);
  assert.doesNotMatch(confidence, /#dna/);
});

test('quiz route, guest access and account surfaces are wired without a login wall', () => {
  const page = read('app/(gallery)/art-dna/page.js');
  const quiz = read('components/art-dna-quiz.js');
  const account = read('app/(gallery)/account/art-dna/page.js');
  const overview = read('app/(gallery)/account/page.js');
  const nav = read('lib/account-nav.js');
  const client = read('lib/api-client.js');
  const styles = read('app/globals.css');

  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/art-dna/page.js')), true);
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/art-dna/loading.js')), true);
  assert.match(page, /data-testid="art-dna-page"/);
  assert.match(page, /ART_DNA_COPY\.title/);
  assert.match(read('lib/art-dna.js'), /Discover your taste in twelve works/);
  assert.match(page, /getCurrentUser/);
  assert.doesNotMatch(page, /requireUser/);
  assert.match(quiz, /aria-label="Love it"/);
  assert.match(quiz, /aria-label="Pass"/);
  assert.match(quiz, /ArrowRight/);
  assert.match(quiz, /ArrowLeft/);
  assert.match(quiz, /prefers-reduced-motion: reduce/);
  assert.match(quiz, /votingRef/);
  assert.match(quiz, /onPointerCancel/);
  assert.match(quiz, /previewArtDna/);
  assert.match(quiz, /saveArtDna/);
  assert.match(quiz, /mergeArtDna/);
  assert.match(quiz, /clearArtDnaState\(window\.localStorage\)/);
  assert.match(quiz, /Your guest reading could not be saved yet/);
  assert.match(account, /data-testid="account-art-dna"/);
  assert.match(account, /requireUser/);
  assert.match(account, /getMyArtDna/);
  assert.match(overview, /href="\/account\/art-dna"/);
  assert.match(nav, /href: '\/account\/art-dna'/);
  assert.match(client, /getArtDnaDeck/);
  assert.match(client, /mergeArtDna/);
  assert.match(styles, /\.dna-card/);
  assert.match(styles, /prefers-reduced-motion: reduce[\s\S]*\.dna-card/);
  assert.equal(isArtDnaAvailable({ available: false, items: [work()] }), false);
  assert.equal(isArtDnaAvailable({ available: true, items: [] }), false);
  assert.equal(isArtDnaAvailable({ available: true, items: [work()] }), true);
});

test('deck helpers keep unique image works and an honest short deck', () => {
  const pichwai = Array.from({ length: 12 }, (_, index) => work({
    id: uuid(index + 1),
    title: `Pichwai ${index}`,
  }));
  const gond = work({
    id: uuid(20),
    artforms: [{ slug: 'gond', name: 'Gond' }],
    title: 'Gond grove',
  });
  const picked = selectArtDnaDeck([...pichwai, gond, { ...pichwai[0], title: 'Dup' }, work({ id: uuid(21), images: [] })]);
  assert.equal(picked.length, ART_DNA_DECK_LIMIT);
  assert.equal(new Set(picked.map((item) => item.id)).size, 12);
  assert.equal(picked.some((item) => item.id === gond.id), true);
  assert.deepEqual(selectArtDnaDeck([]), []);
  assert.equal(selectArtDnaDeck(pichwai.slice(0, 2)).length, 2);
});

test('trait scoring, traditions, colours, and unavailable traits stay honest', () => {
  const liked = work({
    colourTags: ['gold'],
    artforms: [{ slug: 'tanjore', name: 'Tanjore' }],
    medium: 'Gold Foil',
  });
  const catalogue = [liked];
  const profile = buildArtDnaProfile([liked], catalogue);
  const byId = Object.fromEntries(profile.traits.map((trait) => [trait.id, trait]));
  assert.equal(ART_DNA_TRAITS.length, 6);
  assert.equal(profile.archetype.id, 'gilded-and-opulent');
  assert.equal(byId['gilded-and-opulent'].percent, 100);
  assert.equal(byId['the-storyteller'].available, false);
  assert.equal(byId['the-storyteller'].percent, null);
  assert.deepEqual(profile.traditions.map((item) => item.slug), ['tanjore']);
  assert.deepEqual(profile.colours.map((item) => item.id), ['gold']);
  assert.match(profile.disclaimer, /not a personality assessment/);
  assert.match(ART_DNA_COPY.disclaimer, /not a personality assessment/);
});

test('recommendations exclude liked works and rank matching published lots first', () => {
  const liked = work({ id: uuid(1), colourTags: ['gold'], artforms: [{ slug: 'tanjore', name: 'Tanjore' }] });
  const match = work({
    id: uuid(2),
    colourTags: ['gold'],
    artforms: [{ slug: 'tanjore', name: 'Tanjore' }],
    isFeatured: true,
  });
  const other = work({
    id: uuid(3),
    colourTags: ['ivory'],
    artforms: [{ slug: 'pichwai', name: 'Pichwai' }],
  });
  const noImage = work({ id: uuid(4), images: [] });
  const profile = buildArtDnaProfile([liked], [liked, match, other, noImage]);
  const ranked = rankArtDnaRecommendations([liked, match, other, noImage], {
    likedIds: [liked.id],
    profile,
  });
  assert.equal(ranked[0].id, match.id);
  assert.equal(ranked.some((item) => item.id === liked.id), false);
  assert.equal(ranked.some((item) => item.id === noImage.id), false);
});

test('guest localStorage restores progress and ignores malformed payloads', () => {
  const deck = [work({ id: uuid(1) }), work({ id: uuid(2) })];
  const storage = memoryStorage();
  const state = {
    ...emptyArtDnaState(deck),
    index: 1,
    votes: { [uuid(1)]: 'love' },
  };
  assert.equal(writeArtDnaState(storage, state), true);
  const restored = readArtDnaState(storage);
  assert.equal(restored.index, 1);
  assert.equal(restored.votes[uuid(1)], 'love');
  assert.equal(restored.completed, false);

  assert.equal(parseArtDnaState(null), null);
  assert.equal(parseArtDnaState({ version: 99, deck }), null);
  assert.equal(parseArtDnaState({ version: 1, deck: [{ id: 'nope' }] }), null);
  storage.setItem(ART_DNA_STORAGE_KEY, '{not json');
  assert.equal(readArtDnaState(storage), null);
  storage.setItem(ART_DNA_STORAGE_KEY, JSON.stringify({ version: 1, deck: [], votes: {} }));
  assert.equal(readArtDnaState(storage), null);
  assert.equal(clearArtDnaState(storage), true);
  assert.equal(readArtDnaState(storage), null);

  const votes = votesFromMap({ [uuid(1)]: 'love', [uuid(1)]: 'love', [uuid(2)]: 'pass', nope: 'love' });
  assert.deepEqual(votes.likedIds, [uuid(1)]);
  assert.deepEqual(votes.passedIds, [uuid(2)]);
});

test('merge policy unions love, keeps account love over guest pass, and treats empty guests as no-ops', () => {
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
  const empty = mergeArtDnaVotes({ likedIds: [a], passedIds: [b] }, {});
  assert.deepEqual(empty.likedIds, [a]);
  assert.deepEqual(uniqueArtworkIds([a, a, 'bad']), [a]);
});

test('quiz prevents duplicate votes and clears guest storage only after a successful sync', () => {
  const quiz = read('components/art-dna-quiz.js');
  assert.match(quiz, /if \(votingRef\.current \|\| !current\)/);
  assert.match(quiz, /votingRef\.current = true/);
  assert.match(quiz, /data = await client\.mergeArtDna\(guest\);\s*clearArtDnaState/);
  assert.match(quiz, /data = await client\.saveArtDna\(payload\);\s*clearArtDnaState/);
  assert.match(quiz, /Your guest reading could not be saved yet\. It is still on this device/);
  assert.match(quiz, /function onPointerCancel/);
  assert.doesNotMatch(quiz, /onPointerCancel=\{onPointerEnd\}/);
});

test('design-reference Art DNA prototype remains untouched', () => {
  const prototype = fs.readFileSync(
    path.join(repoRoot, 'design-reference/art-nzuri/index.html'),
    'utf8',
  );
  assert.match(prototype, /const TRAITS=/);
  assert.match(prototype, /function dna\(\)/);
  assert.match(prototype, /function dnaInit\(\)/);
  assert.match(prototype, /function dnaStart\(\)/);
  assert.match(prototype, /function dnaCard\(\)/);
  assert.match(prototype, /function dnaVote\(/);
  assert.match(prototype, /function dnaShow\(/);
  assert.match(prototype, /const dnaLine=/);
});
