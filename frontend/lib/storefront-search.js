import { categoryExploreHref } from './storefront-nav.js';

export const SEARCH_DEBOUNCE_MS = 300;
export const SEARCH_MIN_QUERY_LENGTH = 2;

export const SEARCH_GROUP_ORDER = ['artists', 'artworks', 'articles', 'artforms'];

export function emptySearchPayload(query = '') {
  return {
    query,
    artists: [],
    artworks: [],
    articles: [],
    artforms: [],
  };
}

export function normalizeSearchQuery(value) {
  return String(value || '').trim();
}

export function shouldSearchQuery(value, minLength = SEARCH_MIN_QUERY_LENGTH) {
  return normalizeSearchQuery(value).length >= minLength;
}

export function searchExploreHref(value) {
  const query = normalizeSearchQuery(value);
  if (!query) {
    return '/explore';
  }
  return `/explore?q=${encodeURIComponent(query)}`;
}

export function searchHitKey(hit) {
  return `${hit.type}:${hit.id}`;
}

export function flattenSearchHits(payload = {}) {
  const hits = [];
  SEARCH_GROUP_ORDER.forEach((type) => {
    (payload[type] || []).forEach((item) => {
      if (item?.id && item.href) {
        hits.push({ type, ...item });
      }
    });
  });
  return hits;
}

export function artistSearchHref(artist) {
  return artist?.slug ? `/artists/${artist.slug}` : null;
}

export function artworkSearchHref(artwork) {
  return artwork?.id ? `/artwork/${artwork.id}` : null;
}

export function articleSearchHref(article) {
  return article?.slug ? `/journal/${article.slug}` : null;
}

export function artformSearchHref(artform) {
  return artform?.id ? categoryExploreHref(artform.id) : null;
}

export function isSearchAbortError(error) {
  return Boolean(
    error?.aborted
    || error?.name === 'AbortError'
    || error?.message === 'The request was cancelled.',
  );
}

const overlayListeners = new Set();
const SERVER_OVERLAY = { open: false, query: '' };
let overlaySnapshot = SERVER_OVERLAY;
let overlayTrigger = null;
let restoringSearchTrigger = false;

function emitOverlay() {
  overlayListeners.forEach((listener) => listener());
}

export function subscribeSearchOverlay(listener) {
  overlayListeners.add(listener);
  return () => overlayListeners.delete(listener);
}

export function getSearchOverlay() {
  return overlaySnapshot;
}

export function getSearchOverlayServer() {
  return SERVER_OVERLAY;
}

export function rememberSearchTrigger(node) {
  if (node) {
    overlayTrigger = node;
  }
}

export function getSearchTrigger() {
  return overlayTrigger;
}

export function isRestoringSearchTrigger() {
  return restoringSearchTrigger;
}

export function restoreSearchTriggerFocus() {
  const trigger = overlayTrigger;
  restoringSearchTrigger = true;
  try {
    if (trigger && typeof trigger.matches === 'function' && trigger.matches('input, textarea, select')) {
      const icon = typeof document === 'undefined' ? null : document.querySelector('button.site-search-toggle');
      if (icon && typeof icon.focus === 'function') {
        icon.focus();
        return;
      }
      trigger.blur?.();
      return;
    }
    trigger?.focus?.();
  } finally {
    queueMicrotask(() => {
      restoringSearchTrigger = false;
    });
  }
}

export function openSearchOverlay(query, trigger) {
  restoringSearchTrigger = false;
  rememberSearchTrigger(trigger);
  overlaySnapshot = {
    open: true,
    query: query === undefined ? overlaySnapshot.query : String(query || ''),
  };
  emitOverlay();
}

export function closeSearchOverlay() {
  overlaySnapshot = SERVER_OVERLAY;
  emitOverlay();
}

export function setSearchOverlayQuery(query) {
  const next = String(query || '');
  if (overlaySnapshot.query === next && overlaySnapshot.open) {
    return;
  }
  overlaySnapshot = { open: true, query: next };
  emitOverlay();
}

export function createLiveSearch({
  delayMs = SEARCH_DEBOUNCE_MS,
  minLength = SEARCH_MIN_QUERY_LENGTH,
  search,
  onIdle,
  onLoading,
  onResult,
  onError,
} = {}) {
  let timer = null;
  let controller = null;
  let generation = 0;
  let pendingQuery = '';

  function cancelInflight() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (controller) {
      controller.abort();
      controller = null;
    }
  }

  function dispose() {
    generation += 1;
    pendingQuery = '';
    cancelInflight();
  }

  function run(rawQuery) {
    const query = normalizeSearchQuery(rawQuery);
    if (query === pendingQuery) {
      return;
    }

    generation += 1;
    const gen = generation;
    cancelInflight();
    pendingQuery = query;

    if (query.length < minLength) {
      const idleGen = gen;
      queueMicrotask(() => {
        if (idleGen !== generation) {
          return;
        }
        onIdle?.(query);
      });
      return;
    }

    controller = new AbortController();
    const { signal } = controller;

    timer = setTimeout(() => {
      timer = null;
      onLoading?.(query);
      Promise.resolve(search(query, { signal }))
        .then((data) => {
          if (gen !== generation || signal.aborted) {
            return;
          }
          onResult?.(data, query);
        })
        .catch((error) => {
          if (gen !== generation || signal.aborted || isSearchAbortError(error)) {
            return;
          }
          pendingQuery = '';
          onError?.(error, query);
        });
    }, delayMs);
  }

  return { run, dispose };
}
