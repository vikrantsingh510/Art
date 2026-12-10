import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ApiClientError, createArtApi } from '../lib/api-client.js';
import {
  SEARCH_DEBOUNCE_MS,
  SEARCH_MIN_QUERY_LENGTH,
  artformSearchHref,
  articleSearchHref,
  artistSearchHref,
  artworkSearchHref,
  closeSearchOverlay,
  createLiveSearch,
  emptySearchPayload,
  flattenSearchHits,
  getSearchOverlay,
  isRestoringSearchTrigger,
  isSearchAbortError,
  normalizeSearchQuery,
  openSearchOverlay,
  restoreSearchTriggerFocus,
  searchExploreHref,
  searchHitKey,
  shouldSearchQuery,
} from '../lib/storefront-search.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

function wait(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

test('search helpers flatten real routes without invented artform pages', () => {
  assert.equal(SEARCH_DEBOUNCE_MS, 300);
  assert.equal(SEARCH_MIN_QUERY_LENGTH, 2);
  assert.equal(normalizeSearchQuery('  art  '), 'art');
  assert.equal(shouldSearchQuery('a'), false);
  assert.equal(shouldSearchQuery('ar'), true);
  assert.equal(searchExploreHref('lotus pond'), '/explore?q=lotus%20pond');
  assert.equal(artworkSearchHref({ id: 'lot-1' }), '/artwork/lot-1');
  assert.equal(artistSearchHref({ slug: 'meera' }), '/artists/meera');
  assert.equal(articleSearchHref({ slug: 'atelier-note' }), '/journal/atelier-note');
  assert.equal(
    artformSearchHref({ id: '11111111-1111-4111-8111-111111111111' }),
    '/explore?categoryId=11111111-1111-4111-8111-111111111111',
  );

  const hits = flattenSearchHits({
    artists: [{ id: 'a1', name: 'Meera', href: '/artists/meera' }],
    artworks: [{ id: 'w1', title: 'Lotus', href: '/artwork/w1' }],
    articles: [],
    artforms: [{ id: 'c1', name: 'Pichwai', href: '/explore?categoryId=c1' }],
  });
  assert.equal(hits[0].type, 'artists');
  assert.equal(hits[1].type, 'artworks');
  assert.equal(hits[2].type, 'artforms');
  assert.equal(searchHitKey(hits[0]), 'artists:a1');
  assert.deepEqual(emptySearchPayload('x').artworks, []);
});

test('live search debounces, cancels in-flight requests and ignores stale responses', async () => {
  const calls = [];
  const results = [];
  const errors = [];
  let abortCount = 0;
  let resolveSlow;

  const live = createLiveSearch({
    delayMs: 25,
    search: (query, { signal } = {}) => {
      calls.push(query);
      if (query === 'art') {
        return new Promise((resolve, reject) => {
          const fail = () => {
            abortCount += 1;
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
          };
          if (signal?.aborted) {
            fail();
            return;
          }
          signal?.addEventListener('abort', fail, { once: true });
          resolveSlow = resolve;
        });
      }
      return Promise.resolve({
        query,
        artists: [{ id: '1', name: query, href: '/artists/x' }],
        artworks: [],
        articles: [],
        artforms: [],
      });
    },
    onResult: (data) => results.push(data.query),
    onError: (error) => errors.push(error),
  });

  live.run('a');
  live.run('ar');
  live.run('art');
  await wait(40);
  assert.deepEqual(calls, ['art']);

  live.run('artw');
  await wait(40);
  if (resolveSlow) {
    resolveSlow({
      query: 'art',
      artists: [],
      artworks: [{ id: 'stale', title: 'Stale', href: '/artwork/stale' }],
      articles: [],
      artforms: [],
    });
  }
  await wait(10);

  assert.deepEqual(calls, ['art', 'artw']);
  assert.deepEqual(results, ['artw']);
  assert.equal(results.includes('art'), false);
  assert.equal(abortCount, 1);
  assert.equal(errors.length, 0);
  live.dispose();
});

test('live search skips duplicate in-flight queries and does not search short input', async () => {
  let hits = 0;
  const live = createLiveSearch({
    delayMs: 10,
    search: async () => {
      hits += 1;
      return emptySearchPayload('ar');
    },
  });
  live.run('ar');
  live.run('ar');
  live.run('ar');
  await wait(30);
  assert.equal(hits, 1);
  live.run('');
  live.run('a');
  await wait(20);
  assert.equal(hits, 1);
  live.dispose();
});

test('search overlay store opens and closes without fabricated results', () => {
  closeSearchOverlay();
  openSearchOverlay('lotus');
  assert.equal(getSearchOverlay().open, true);
  assert.equal(getSearchOverlay().query, 'lotus');
  closeSearchOverlay();
  assert.equal(getSearchOverlay().open, false);
  assert.equal(getSearchOverlay().query, '');
});

test('restoring search trigger focus is flagged so the mast field cannot reopen the overlay', async () => {
  let sawRestore = false;
  const trigger = {
    focus() {
      sawRestore = isRestoringSearchTrigger();
    },
  };
  closeSearchOverlay();
  openSearchOverlay('lotus', trigger);
  closeSearchOverlay();
  restoreSearchTriggerFocus();
  assert.equal(sawRestore, true);
  await Promise.resolve();
  assert.equal(isRestoringSearchTrigger(), false);
  assert.equal(getSearchOverlay().open, false);
});

test('header search opens the live modal and keeps Explore as a fallback', () => {
  const search = read('components/header-search.js');
  const modal = read('components/storefront-search-modal.js');
  const css = read('app/globals.css');
  const api = read('lib/api-client.js');

  assert.match(search, /openSearchOverlay/);
  assert.match(search, /getSearchOverlay\(\)\.open/);
  assert.match(search, /StorefrontSearchModal/);
  assert.match(search, /action="\/explore"/);
  assert.match(modal, /createLiveSearch/);
  assert.match(modal, /restoreSearchTriggerFocus/);
  assert.match(modal, /SEARCH_DEBOUNCE_MS/);
  assert.match(modal, /api\.search/);
  assert.match(modal, /signal/);
  assert.match(modal, /event\.key === 'Escape'/);
  assert.match(modal, /ArrowDown/);
  assert.match(modal, /formatInrFromPaise/);
  assert.match(modal, /hit\.href/);
  assert.match(modal, /site-search-dialog-head/);
  assert.match(css, /\.site-search-dialog-head/);
  const helpers = read('lib/storefront-search.js');
  assert.match(helpers, /\/artists\/\$\{artist\.slug\}/);
  assert.match(helpers, /\/artwork\/\$\{artwork\.id\}/);
  assert.match(helpers, /\/journal\/\$\{article\.slug\}/);
  assert.match(helpers, /categoryExploreHref\(artform\.id\)/);
  assert.doesNotMatch(modal, /Gond|Rajasthan|PL\.filter/);
  assert.match(css, /\.site-search-dialog/);
  assert.match(css, /\.site-search-hit/);
  assert.match(api, /search: \(query, options\) => client\.get\('\/search'/);
  assert.match(api, /signal\?\.aborted/);
  assert.equal(isSearchAbortError({ aborted: true }), true);
});

test('api client search path forwards abort signals', async () => {
  const controller = new AbortController();
  let sawSignal = false;
  const api = createArtApi({
    baseUrl: 'http://api.test',
    fetchImpl: async (_url, options) => {
      sawSignal = Boolean(options.signal);
      controller.abort();
      const error = new Error('aborted');
      error.name = 'AbortError';
      throw error;
    },
  });

  await assert.rejects(
    () => api.search({ q: 'art' }, { signal: controller.signal }),
    (error) => error instanceof ApiClientError && error.aborted === true,
  );
  assert.equal(sawSignal, true);
});
