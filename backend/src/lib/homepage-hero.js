import { randomUUID } from 'node:crypto';
import { ApiError } from '../utils/ApiError.js';

export const HOMEPAGE_HERO_ALT_MAX_LENGTH = 160;
export const HOMEPAGE_HERO_KICKER_MAX_LENGTH = 80;
export const HOMEPAGE_HERO_HEADING_MAX_LENGTH = 120;
export const HOMEPAGE_HERO_DESCRIPTION_MAX_LENGTH = 400;
export const HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH = 60;
export const HOMEPAGE_HERO_CTA_HREF_MAX_LENGTH = 240;
export const HOMEPAGE_HERO_MAX_SLIDES = 4;
export const HOMEPAGE_HERO_STORAGE_PREFIX = 'settings/homepage/';
export const HOMEPAGE_HERO_FALLBACK_IMAGE = '/images/hero-salon.webp';
export const HOMEPAGE_HERO_DEFAULT_ALT = 'Museum gallery exhibition of large-scale original textured paintings';
export const HOMEPAGE_HERO_LEGACY_SLIDE_ID = 'b0000000-0000-4000-8000-000000000001';

export const HOMEPAGE_HERO_SEED = {
  kicker: 'Current Curation / Vérité Salon',
  heading: 'Art That Transcends Space & Silence',
  description: 'A private sanctuary of authentic, hand-painted original works. Every piece is an irreplaceable singular creation accompanied by verified provenance.',
  ctaLabel: 'Explore current exhibition',
  ctaHref: '/explore',
  ctaSecondaryLabel: 'Discover our philosophy',
  ctaSecondaryHref: '/about',
};

const HERO_UNIQUE_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HOMEPAGE_HERO_PATH =
  /^settings\/homepage\/hero-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(webp|jpg|jpeg|png)$/i;
const STOREFRONT_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EXPLORE_QUERY = /^[A-Za-z0-9._=~%&+\-]*$/;
const EXT_MAP = {
  jpg: 'jpg',
  jpeg: 'jpeg',
  png: 'png',
  webp: 'webp',
};

export function homepageHeroStoragePath(fileName, uniqueId = randomUUID()) {
  const ext = String(fileName || 'hero.webp')
    .split('.')
    .pop()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  const id = HERO_UNIQUE_ID.test(uniqueId) ? String(uniqueId).toLowerCase() : randomUUID();
  return `settings/homepage/hero-${id}.${EXT_MAP[ext] || 'webp'}`;
}

export function isHomepageHeroStoragePath(storagePath) {
  const value = String(storagePath || '');
  if (
    !value
    || value.includes('..')
    || value.includes('\\')
    || value.includes('\0')
    || /:\/\//.test(value)
    || value.startsWith('/')
  ) {
    return false;
  }
  return HOMEPAGE_HERO_PATH.test(value);
}

export function assertHomepageHeroStoragePath(storagePath) {
  if (!isHomepageHeroStoragePath(storagePath)) {
    throw new ApiError(
      400,
      'Hero storage path must be settings/homepage/hero-{id}.{webp|jpg|jpeg|png} in artwork-images.',
    );
  }
}

export function normalizeHomepageHeroStoragePath(storagePath) {
  if (storagePath == null) {
    return null;
  }

  const trimmed = String(storagePath).trim();
  if (!trimmed) {
    return null;
  }

  assertHomepageHeroStoragePath(trimmed);
  return trimmed.toLowerCase();
}

function readTrimmed(input) {
  if (input == null) {
    return null;
  }
  const trimmed = String(input).trim();
  return trimmed || null;
}

function containsHtml(value) {
  return /[<>]/.test(value);
}

function normalizePlainText(input, {
  field,
  maxLength,
  required = false,
} = {}) {
  const trimmed = readTrimmed(input);
  if (!trimmed) {
    if (required) {
      throw new ApiError(400, `${field} is required.`);
    }
    return null;
  }
  if (containsHtml(trimmed)) {
    throw new ApiError(400, `${field} cannot contain HTML.`);
  }
  if (trimmed.length > maxLength) {
    throw new ApiError(400, `${field} must be at most ${maxLength} characters.`);
  }
  return trimmed;
}

function readPlainText(input, { maxLength } = {}) {
  const trimmed = readTrimmed(input);
  if (!trimmed || containsHtml(trimmed)) {
    return null;
  }
  if (maxLength && trimmed.length > maxLength) {
    return trimmed.slice(0, maxLength);
  }
  return trimmed;
}

export function normalizeHomepageHeroAltText(input) {
  return normalizePlainText(input, {
    field: 'Hero alt text',
    maxLength: HOMEPAGE_HERO_ALT_MAX_LENGTH,
  });
}

export function readHomepageHeroAltText(input) {
  return readPlainText(input, { maxLength: HOMEPAGE_HERO_ALT_MAX_LENGTH });
}

export function isHomepageHeroCtaHref(href) {
  const value = readTrimmed(href);
  if (!value) {
    return false;
  }
  if (
    value.length > HOMEPAGE_HERO_CTA_HREF_MAX_LENGTH
    || !value.startsWith('/')
    || value.startsWith('//')
    || value.includes('\\')
    || value.includes('..')
    || value.includes('\0')
    || value.includes(':')
    || /javascript:/i.test(value)
    || /[<>'"]/.test(value)
  ) {
    return false;
  }

  const hashIndex = value.indexOf('#');
  const queryIndex = value.indexOf('?');
  if (hashIndex >= 0) {
    return false;
  }

  const pathname = queryIndex >= 0 ? value.slice(0, queryIndex) : value;
  const search = queryIndex >= 0 ? value.slice(queryIndex + 1) : '';
  if (search && (pathname !== '/explore' || !EXPLORE_QUERY.test(search) || search.length > 200)) {
    return false;
  }

  if (
    pathname === '/explore'
    || pathname === '/about'
    || pathname === '/artists'
    || pathname === '/journal'
    || pathname === '/contact'
    || pathname === '/collections'
  ) {
    return true;
  }

  if (pathname.startsWith('/artists/')) {
    const slug = pathname.slice('/artists/'.length);
    return Boolean(slug) && !slug.includes('/') && STOREFRONT_SLUG.test(slug) && slug.length <= 255;
  }

  if (pathname.startsWith('/journal/')) {
    const slug = pathname.slice('/journal/'.length);
    return Boolean(slug) && !slug.includes('/') && STOREFRONT_SLUG.test(slug) && slug.length <= 255;
  }

  if (pathname.startsWith('/artwork/')) {
    return HERO_UNIQUE_ID.test(pathname.slice('/artwork/'.length));
  }

  if (pathname.startsWith('/collections/')) {
    return HERO_UNIQUE_ID.test(pathname.slice('/collections/'.length));
  }

  return false;
}

export function normalizeHomepageHeroCtaHref(input, { field = 'Hero CTA destination', required = false } = {}) {
  const trimmed = readTrimmed(input);
  if (!trimmed) {
    if (required) {
      throw new ApiError(400, `${field} is required.`);
    }
    return null;
  }
  if (!isHomepageHeroCtaHref(trimmed)) {
    throw new ApiError(400, `${field} must be a live storefront route.`);
  }
  return trimmed;
}

function normalizeSlideId(raw) {
  if (raw == null || String(raw).trim() === '') {
    return randomUUID().toLowerCase();
  }
  const id = String(raw).trim().toLowerCase();
  if (!HERO_UNIQUE_ID.test(id)) {
    throw new ApiError(400, 'Each hero slide id must be a UUID.');
  }
  return id;
}

function readSlideId(raw) {
  if (raw == null) {
    return null;
  }
  const id = String(raw).trim().toLowerCase();
  return HERO_UNIQUE_ID.test(id) ? id : null;
}

function seedCopy() {
  return { ...HOMEPAGE_HERO_SEED };
}

function normalizeHomepageHeroSlide(item, seenIds) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    throw new ApiError(400, 'Each hero slide must be an object.');
  }

  const id = normalizeSlideId(item.id);
  if (seenIds.has(id)) {
    throw new ApiError(400, 'Hero slide ids must be unique.');
  }
  seenIds.add(id);

  const enabled = item.enabled == null ? true : Boolean(item.enabled);
  const heading = normalizePlainText(item.heading, {
    field: 'Hero heading',
    maxLength: HOMEPAGE_HERO_HEADING_MAX_LENGTH,
    required: enabled,
  });
  const ctaLabel = normalizePlainText(item.ctaLabel, {
    field: 'Hero CTA label',
    maxLength: HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH,
    required: enabled,
  });
  const ctaHref = normalizeHomepageHeroCtaHref(item.ctaHref, {
    field: 'Hero CTA destination',
    required: enabled,
  });
  const ctaSecondaryLabel = normalizePlainText(item.ctaSecondaryLabel, {
    field: 'Hero secondary CTA label',
    maxLength: HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH,
  });
  const ctaSecondaryHref = normalizeHomepageHeroCtaHref(item.ctaSecondaryHref, {
    field: 'Hero secondary CTA destination',
  });
  if (Boolean(ctaSecondaryLabel) !== Boolean(ctaSecondaryHref)) {
    throw new ApiError(400, 'Secondary hero CTA requires both a label and a live storefront destination.');
  }

  return {
    id,
    enabled,
    storagePath: normalizeHomepageHeroStoragePath(item.storagePath),
    altText: normalizeHomepageHeroAltText(item.altText),
    kicker: normalizePlainText(item.kicker, {
      field: 'Hero kicker',
      maxLength: HOMEPAGE_HERO_KICKER_MAX_LENGTH,
    }),
    heading,
    description: normalizePlainText(item.description, {
      field: 'Hero description',
      maxLength: HOMEPAGE_HERO_DESCRIPTION_MAX_LENGTH,
    }),
    ctaLabel,
    ctaHref,
    ctaSecondaryLabel,
    ctaSecondaryHref,
  };
}

function readHomepageHeroSlide(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return null;
  }
  const id = readSlideId(item.id);
  if (!id) {
    return null;
  }
  const ctaHref = readTrimmed(item.ctaHref);
  const ctaSecondaryHref = readTrimmed(item.ctaSecondaryHref);
  return {
    id,
    enabled: item.enabled == null ? true : Boolean(item.enabled),
    storagePath: isHomepageHeroStoragePath(item.storagePath) ? String(item.storagePath).toLowerCase() : null,
    altText: readHomepageHeroAltText(item.altText),
    kicker: readPlainText(item.kicker, { maxLength: HOMEPAGE_HERO_KICKER_MAX_LENGTH }),
    heading: readPlainText(item.heading, { maxLength: HOMEPAGE_HERO_HEADING_MAX_LENGTH }),
    description: readPlainText(item.description, { maxLength: HOMEPAGE_HERO_DESCRIPTION_MAX_LENGTH }),
    ctaLabel: readPlainText(item.ctaLabel, { maxLength: HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH }),
    ctaHref: ctaHref && isHomepageHeroCtaHref(ctaHref) ? ctaHref : null,
    ctaSecondaryLabel: readPlainText(item.ctaSecondaryLabel, { maxLength: HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH }),
    ctaSecondaryHref: ctaSecondaryHref && isHomepageHeroCtaHref(ctaSecondaryHref) ? ctaSecondaryHref : null,
  };
}

function syntheticLegacySlide(value) {
  const storagePath = isHomepageHeroStoragePath(value?.storagePath)
    ? String(value.storagePath).toLowerCase()
    : null;
  return {
    id: HOMEPAGE_HERO_LEGACY_SLIDE_ID,
    enabled: true,
    storagePath,
    altText: readHomepageHeroAltText(value?.altText),
    ...seedCopy(),
  };
}

function fallbackPublicSlide() {
  return {
    id: HOMEPAGE_HERO_LEGACY_SLIDE_ID,
    enabled: true,
    storagePath: null,
    altText: HOMEPAGE_HERO_DEFAULT_ALT,
    ...seedCopy(),
  };
}

export function emptyHomepageHeroDocument() {
  return {
    storagePath: null,
    altText: null,
    slides: [],
  };
}

export function firstEnabledHeroSlide(slides = []) {
  return (Array.isArray(slides) ? slides : []).find((slide) => slide?.enabled) || null;
}

function mirrorLegacyAliases(slides) {
  const first = firstEnabledHeroSlide(slides);
  return {
    storagePath: first?.storagePath || null,
    altText: first?.altText || null,
  };
}

export function readHomepageHeroDocument(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return emptyHomepageHeroDocument();
  }

  if (Array.isArray(value.slides)) {
    const slides = value.slides.map(readHomepageHeroSlide).filter(Boolean).slice(0, HOMEPAGE_HERO_MAX_SLIDES);
    return {
      ...mirrorLegacyAliases(slides),
      slides,
    };
  }

  const hasLegacy = value.storagePath != null || value.altText != null;
  if (!hasLegacy) {
    return emptyHomepageHeroDocument();
  }

  const slides = [syntheticLegacySlide(value)];
  return {
    ...mirrorLegacyAliases(slides),
    slides,
  };
}

export function normalizeHomepageHeroDocument(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new ApiError(400, 'Homepage hero settings must be an object.');
  }

  if (Array.isArray(payload.slides)) {
    if (payload.slides.length > HOMEPAGE_HERO_MAX_SLIDES) {
      throw new ApiError(400, `At most ${HOMEPAGE_HERO_MAX_SLIDES} hero slides can be saved.`);
    }
    const seenIds = new Set();
    const slides = payload.slides.map((item) => normalizeHomepageHeroSlide(item, seenIds));
    return {
      ...mirrorLegacyAliases(slides),
      slides,
    };
  }

  return {
    storagePath: normalizeHomepageHeroStoragePath(payload.storagePath),
    altText: normalizeHomepageHeroAltText(payload.altText),
  };
}

function toPublicSlide(slide) {
  return {
    id: slide.id,
    storagePath: slide.storagePath,
    altText: slide.altText || HOMEPAGE_HERO_DEFAULT_ALT,
    kicker: slide.kicker || HOMEPAGE_HERO_SEED.kicker,
    heading: slide.heading || HOMEPAGE_HERO_SEED.heading,
    description: slide.description || HOMEPAGE_HERO_SEED.description,
    ctaLabel: slide.ctaLabel || HOMEPAGE_HERO_SEED.ctaLabel,
    ctaHref: slide.ctaHref || HOMEPAGE_HERO_SEED.ctaHref,
    ctaSecondaryLabel: slide.ctaSecondaryLabel || null,
    ctaSecondaryHref: slide.ctaSecondaryHref || null,
  };
}

export function toHomepageHeroSnapshot(row) {
  const document = readHomepageHeroDocument(row?.value);
  return {
    storagePath: document.storagePath,
    altText: document.altText,
    slides: document.slides,
    updatedAt: row?.updatedAt || null,
  };
}

export function toPublicHomepageHero(row) {
  const document = readHomepageHeroDocument(row?.value);
  const enabled = document.slides.filter((slide) => slide.enabled);
  const source = enabled.length > 0 ? enabled : [fallbackPublicSlide()];
  const slides = source.map(toPublicSlide);
  const first = slides[0];
  return {
    storagePath: first?.storagePath || null,
    altText: first?.altText || HOMEPAGE_HERO_DEFAULT_ALT,
    slides,
    updatedAt: row?.updatedAt || null,
  };
}

export default {
  HOMEPAGE_HERO_ALT_MAX_LENGTH,
  HOMEPAGE_HERO_KICKER_MAX_LENGTH,
  HOMEPAGE_HERO_HEADING_MAX_LENGTH,
  HOMEPAGE_HERO_DESCRIPTION_MAX_LENGTH,
  HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH,
  HOMEPAGE_HERO_CTA_HREF_MAX_LENGTH,
  HOMEPAGE_HERO_MAX_SLIDES,
  HOMEPAGE_HERO_STORAGE_PREFIX,
  HOMEPAGE_HERO_FALLBACK_IMAGE,
  HOMEPAGE_HERO_DEFAULT_ALT,
  HOMEPAGE_HERO_LEGACY_SLIDE_ID,
  HOMEPAGE_HERO_SEED,
  homepageHeroStoragePath,
  isHomepageHeroStoragePath,
  assertHomepageHeroStoragePath,
  normalizeHomepageHeroStoragePath,
  normalizeHomepageHeroAltText,
  readHomepageHeroAltText,
  isHomepageHeroCtaHref,
  normalizeHomepageHeroCtaHref,
  emptyHomepageHeroDocument,
  firstEnabledHeroSlide,
  readHomepageHeroDocument,
  normalizeHomepageHeroDocument,
  toHomepageHeroSnapshot,
  toPublicHomepageHero,
};
