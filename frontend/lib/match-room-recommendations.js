import { isArtworkColourId, uniqueColourTags } from './artwork-classification.js';
import { primaryArtworkImage } from './media.js';

export const MATCH_ROOM_RECOMMENDATION_LIMIT = 3;
export const MATCH_ROOM_NEUTRAL_CATEGORIES = ['ivory', 'earth', 'noir'];
export const MATCH_ROOM_NEUTRAL_CONTRAST_CATEGORIES = ['vermilion', 'indigo', 'emerald', 'gold'];
export const MATCH_ROOM_SATURATED_CONTRAST_CATEGORIES = ['ivory', 'gold'];
export const MATCH_ROOM_CATALOGUE_PAGE_SIZE = 100;
export const MATCH_ROOM_CATALOGUE_MAX_PAGES = 20;
export const MATCH_ROOM_CATALOGUE_MAX_ITEMS = MATCH_ROOM_CATALOGUE_PAGE_SIZE * MATCH_ROOM_CATALOGUE_MAX_PAGES;

export function canonicalDetectedCategories(categories) {
  const seen = new Set();
  const result = [];
  for (const value of Array.isArray(categories) ? categories : []) {
    if (!isArtworkColourId(value) || seen.has(value)) {
      continue;
    }
    seen.add(value);
    result.push(value);
  }
  return result;
}

export function artworkColourTags(artwork) {
  return uniqueColourTags(artwork?.colourTags);
}

export function hasCatalogueImage(artwork) {
  const image = primaryArtworkImage(artwork);
  return Boolean(image && (image.storagePath || image.url));
}

export function isMatchRoomEligibleArtwork(artwork) {
  if (!artwork?.id) {
    return false;
  }
  if (artwork.status && artwork.status !== 'published') {
    return false;
  }
  if (!hasCatalogueImage(artwork)) {
    return false;
  }
  return artworkColourTags(artwork).length > 0;
}

export function isNeutralRoomPalette(categories) {
  const detected = canonicalDetectedCategories(categories);
  return detected.length > 0
    && detected.every((id) => MATCH_ROOM_NEUTRAL_CATEGORIES.includes(id));
}

export function contrastCategoriesFor(categories) {
  const detected = canonicalDetectedCategories(categories);
  if (detected.length === 0) {
    return [];
  }
  return isNeutralRoomPalette(detected)
    ? MATCH_ROOM_NEUTRAL_CONTRAST_CATEGORIES
    : MATCH_ROOM_SATURATED_CONTRAST_CATEGORIES;
}

export function matchRoomActiveCategories(state) {
  if (state?.activeSource === 'photo') {
    return canonicalDetectedCategories(state.photoResult?.categories);
  }
  return canonicalDetectedCategories(state.manualResult?.categories);
}

function overlapCount(tags, categories) {
  const wanted = new Set(categories);
  return tags.filter((tag) => wanted.has(tag)).length;
}

function compareIds(left, right) {
  return String(left).localeCompare(String(right));
}

function contrastPricePaise(artwork) {
  const value = Number(artwork?.pricePaise);
  return Number.isFinite(value) ? value : Number.NEGATIVE_INFINITY;
}

function dedupeEligibleArtworks(artworks) {
  const seen = new Set();
  const eligible = [];
  (Array.isArray(artworks) ? artworks : []).forEach((artwork, index) => {
    if (!artwork?.id || seen.has(artwork.id) || !isMatchRoomEligibleArtwork(artwork)) {
      return;
    }
    seen.add(artwork.id);
    eligible.push({ artwork, index });
  });
  return eligible;
}

function takeRanked(ranked, limit) {
  if (limit == null || !Number.isFinite(limit)) {
    return ranked.map((entry) => entry.artwork);
  }
  return ranked.slice(0, limit).map((entry) => entry.artwork);
}

export function recommendHarmonise(artworks, categories, { limit = MATCH_ROOM_RECOMMENDATION_LIMIT } = {}) {
  const detected = canonicalDetectedCategories(categories);
  if (detected.length === 0) {
    return [];
  }
  const ranked = dedupeEligibleArtworks(artworks)
    .map((entry) => ({
      ...entry,
      score: overlapCount(artworkColourTags(entry.artwork), detected),
    }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }
      if (left.index !== right.index) {
        return left.index - right.index;
      }
      return compareIds(left.artwork.id, right.artwork.id);
    });
  return takeRanked(ranked, limit);
}

export function recommendContrast(
  artworks,
  categories,
  { excludeIds = [], limit = MATCH_ROOM_RECOMMENDATION_LIMIT } = {},
) {
  const contrast = contrastCategoriesFor(categories);
  if (contrast.length === 0) {
    return [];
  }
  const excluded = new Set(excludeIds);
  const ranked = dedupeEligibleArtworks(artworks)
    .filter((entry) => !excluded.has(entry.artwork.id))
    .map((entry) => ({
      ...entry,
      score: overlapCount(artworkColourTags(entry.artwork), contrast),
    }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => {
      const priceDelta = contrastPricePaise(right.artwork) - contrastPricePaise(left.artwork);
      if (priceDelta !== 0) {
        return priceDelta;
      }
      if (left.index !== right.index) {
        return left.index - right.index;
      }
      return compareIds(left.artwork.id, right.artwork.id);
    });
  return takeRanked(ranked, limit);
}

export function recommendMatchRoomArtworks(artworks, categories, { limit = MATCH_ROOM_RECOMMENDATION_LIMIT } = {}) {
  const harmoniseAll = recommendHarmonise(artworks, categories, { limit: null });
  const contrastAll = recommendContrast(artworks, categories, {
    excludeIds: harmoniseAll.map((artwork) => artwork.id),
    limit: null,
  });
  return {
    harmonise: harmoniseAll.slice(0, limit),
    contrast: contrastAll.slice(0, limit),
    harmoniseAll,
    contrastAll,
  };
}

export function unwrapArtworkList(payload) {
  if (Array.isArray(payload)) {
    return { items: payload, total: payload.length };
  }
  const items = Array.isArray(payload?.items) ? payload.items : [];
  const total = Number(payload?.total);
  return {
    items,
    total: Number.isFinite(total) ? total : items.length,
  };
}

export async function loadMatchRoomCatalogue(listArtworks, { signal } = {}) {
  if (typeof listArtworks !== 'function') {
    throw new Error('The collection could not be loaded.');
  }
  const collected = [];
  const seen = new Set();
  let page = 1;
  let total = null;
  let hitPageCap = false;

  while (page <= MATCH_ROOM_CATALOGUE_MAX_PAGES) {
    const payload = await listArtworks(
      { page, limit: MATCH_ROOM_CATALOGUE_PAGE_SIZE },
      { signal },
    );
    const { items, total: reportedTotal } = unwrapArtworkList(payload);
    if (Number.isFinite(reportedTotal)) {
      total = reportedTotal;
    }
    for (const artwork of items) {
      if (!artwork?.id || seen.has(artwork.id)) {
        continue;
      }
      seen.add(artwork.id);
      collected.push(artwork);
    }
    if (items.length === 0) {
      break;
    }
    if (total != null && collected.length >= total) {
      break;
    }
    if (total == null && items.length < MATCH_ROOM_CATALOGUE_PAGE_SIZE) {
      break;
    }
    if (page === MATCH_ROOM_CATALOGUE_MAX_PAGES) {
      hitPageCap = true;
      break;
    }
    page += 1;
  }

  const reportedTotal = total ?? collected.length;
  return {
    items: collected,
    total: reportedTotal,
    truncated: hitPageCap || collected.length < reportedTotal,
  };
}

export function matchRoomRecommendationView({
  catalogue = [],
  catalogueError = '',
  catalogueLoading = false,
  catalogueTruncated = false,
  categories = [],
  detectionPending = false,
} = {}) {
  if (catalogueLoading) {
    return {
      kind: 'catalogue-loading',
      harmonise: [],
      contrast: [],
      harmoniseAll: [],
      contrastAll: [],
      truncated: false,
    };
  }
  if (catalogueError) {
    return {
      kind: 'catalogue-error',
      message: catalogueError,
      harmonise: [],
      contrast: [],
      harmoniseAll: [],
      contrastAll: [],
      truncated: false,
    };
  }
  const eligible = (Array.isArray(catalogue) ? catalogue : []).filter(isMatchRoomEligibleArtwork);
  const { harmonise, contrast, harmoniseAll, contrastAll } = recommendMatchRoomArtworks(catalogue, categories);
  if (eligible.length === 0) {
    return {
      kind: 'unclassified',
      harmonise: [],
      contrast: [],
      harmoniseAll: [],
      contrastAll: [],
      truncated: false,
    };
  }
  return {
    kind: detectionPending ? 'updating' : 'ready',
    harmonise,
    contrast,
    harmoniseAll,
    contrastAll,
    truncated: Boolean(catalogueTruncated),
  };
}
