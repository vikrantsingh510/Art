import { validateArtworkImageFile } from './artwork-image-constraints.js';
import { deleteArtworkImageFile, uploadArtworkImageFile } from './artwork-image-upload.js';
import { publicStorageUrl } from './media.js';

export const HOMEPAGE_HERO_ALT_MAX_LENGTH = 160;
export const HOMEPAGE_HERO_KICKER_MAX_LENGTH = 80;
export const HOMEPAGE_HERO_HEADING_MAX_LENGTH = 120;
export const HOMEPAGE_HERO_DESCRIPTION_MAX_LENGTH = 400;
export const HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH = 60;
export const HOMEPAGE_HERO_CTA_HREF_MAX_LENGTH = 240;
export const HOMEPAGE_HERO_MAX_SLIDES = 4;
export const HOMEPAGE_HERO_AUTOPLAY_MS = 7000;
export const HOMEPAGE_HERO_FALLBACK_IMAGE = '/images/hero-salon.webp';
export const HOMEPAGE_HERO_DEFAULT_ALT = 'Museum gallery exhibition of large-scale original textured paintings';
export const HOMEPAGE_HERO_LEGACY_SLIDE_ID = 'b0000000-0000-4000-8000-000000000001';
export const HOMEPAGE_HERO_EXTENSIONS = ['webp', 'jpg', 'jpeg', 'png'];
export const HOMEPAGE_HERO_MIME_TYPES = ['image/webp', 'image/jpeg', 'image/png'];
export const HOMEPAGE_HERO_KINDS = ['jpeg', 'png', 'webp'];

export const HOMEPAGE_HERO_SEED = {
  kicker: 'Current Curation / Vérité Salon',
  heading: 'Art That Transcends Space & Silence',
  description: 'A private sanctuary of authentic, hand-painted original works. Every piece is an irreplaceable singular creation accompanied by verified provenance.',
  ctaLabel: 'Explore current exhibition',
  ctaHref: '/explore',
  ctaSecondaryLabel: 'Discover our philosophy',
  ctaSecondaryHref: '/about',
};

export const HOMEPAGE_HERO_CTA_OPTIONS = [
  { href: '/explore', label: 'Explore' },
  { href: '/about', label: 'About' },
  { href: '/artists', label: 'Artists' },
  { href: '/journal', label: 'Journal' },
  { href: '/contact', label: 'Contact' },
  { href: '/collections', label: 'Collections' },
];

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

export function heroExtensionFromFileName(fileName) {
  const ext = String(fileName || '')
    .split('.')
    .pop()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return EXT_MAP[ext] || null;
}

export function homepageHeroStoragePath(fileName, uniqueId = globalThis.crypto.randomUUID()) {
  const ext = heroExtensionFromFileName(fileName) || 'webp';
  const id = HERO_UNIQUE_ID.test(uniqueId) ? String(uniqueId).toLowerCase() : globalThis.crypto.randomUUID();
  return `settings/homepage/hero-${id}.${ext}`;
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

export function homepageHeroCacheBust(updatedAt) {
  if (updatedAt == null || updatedAt === '') {
    return null;
  }
  const value = updatedAt instanceof Date ? updatedAt.toISOString() : String(updatedAt).trim();
  return value || null;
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

export function resolveHomepageHeroMedia(storagePath, altText, updatedAt, { publicUrl = publicStorageUrl } = {}) {
  const alt = readHomepageHeroAltText(altText) || HOMEPAGE_HERO_DEFAULT_ALT;
  const fallback = {
    src: HOMEPAGE_HERO_FALLBACK_IMAGE,
    alt,
    unoptimized: false,
  };

  if (!isHomepageHeroStoragePath(storagePath)) {
    return fallback;
  }

  const base = publicUrl(storagePath);
  if (!base || !/^https?:\/\//i.test(base)) {
    return fallback;
  }

  const version = homepageHeroCacheBust(updatedAt);
  return {
    src: version ? `${base}${base.includes('?') ? '&' : '?'}v=${encodeURIComponent(version)}` : base,
    alt,
    unoptimized: true,
  };
}

function seedSlide(overrides = {}) {
  return {
    id: HOMEPAGE_HERO_LEGACY_SLIDE_ID,
    enabled: true,
    storagePath: null,
    altText: HOMEPAGE_HERO_DEFAULT_ALT,
    ...HOMEPAGE_HERO_SEED,
    ...overrides,
  };
}

export function readHomepageHeroSlides(snapshot) {
  if (Array.isArray(snapshot?.slides) && snapshot.slides.length > 0) {
    return snapshot.slides
      .filter((slide) => slide && typeof slide === 'object')
      .slice(0, HOMEPAGE_HERO_MAX_SLIDES);
  }

  if (!snapshot || typeof snapshot !== 'object') {
    return [seedSlide()];
  }

  const hasLegacy = snapshot.storagePath != null || snapshot.altText != null;
  if (!hasLegacy && !Array.isArray(snapshot.slides)) {
    return [seedSlide()];
  }

  if (Array.isArray(snapshot.slides) && snapshot.slides.length === 0) {
    return [seedSlide()];
  }

  return [seedSlide({
    storagePath: snapshot.storagePath || null,
    altText: snapshot.altText || HOMEPAGE_HERO_DEFAULT_ALT,
  })];
}

export function resolveHomepageHeroSlides(snapshot, { publicUrl = publicStorageUrl } = {}) {
  return readHomepageHeroSlides(snapshot).map((slide, index) => {
    const media = resolveHomepageHeroMedia(
      slide.storagePath,
      slide.altText,
      snapshot?.updatedAt,
      { publicUrl },
    );
    return {
      id: String(slide.id || `${HOMEPAGE_HERO_LEGACY_SLIDE_ID}-${index}`),
      src: media.src,
      alt: media.alt,
      unoptimized: media.unoptimized,
      kicker: readPlainText(slide.kicker, { maxLength: HOMEPAGE_HERO_KICKER_MAX_LENGTH }) || HOMEPAGE_HERO_SEED.kicker,
      heading: readPlainText(slide.heading, { maxLength: HOMEPAGE_HERO_HEADING_MAX_LENGTH }) || HOMEPAGE_HERO_SEED.heading,
      description: readPlainText(slide.description, { maxLength: HOMEPAGE_HERO_DESCRIPTION_MAX_LENGTH }) || HOMEPAGE_HERO_SEED.description,
      ctaLabel: readPlainText(slide.ctaLabel, { maxLength: HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH }) || HOMEPAGE_HERO_SEED.ctaLabel,
      ctaHref: isHomepageHeroCtaHref(slide.ctaHref) ? String(slide.ctaHref).trim() : HOMEPAGE_HERO_SEED.ctaHref,
      ctaSecondaryLabel: readPlainText(slide.ctaSecondaryLabel, { maxLength: HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH }),
      ctaSecondaryHref: isHomepageHeroCtaHref(slide.ctaSecondaryHref) ? String(slide.ctaSecondaryHref).trim() : null,
    };
  });
}

export function resolveHomepageHero(snapshot, { publicUrl = publicStorageUrl } = {}) {
  const slides = resolveHomepageHeroSlides(snapshot, { publicUrl });
  const first = slides[0] || resolveHomepageHeroMedia(null, null, null, { publicUrl });
  return {
    src: first.src,
    alt: first.alt,
    unoptimized: first.unoptimized,
    slides,
  };
}

export function nextHomepageHeroIndex(current, count, delta = 1) {
  const total = Number(count) || 0;
  if (total <= 1) {
    return 0;
  }
  const index = Number(current) || 0;
  return ((index + delta) % total + total) % total;
}

export function shouldHomepageHeroAutoplay({
  slideCount = 0,
  reducedMotion = false,
  paused = false,
  hidden = false,
} = {}) {
  return slideCount > 1 && !reducedMotion && !paused && !hidden;
}

export function homepageHeroHeadingLines(heading) {
  const value = String(heading || '');
  const marker = ' Space & ';
  const index = value.indexOf(marker);
  if (index > 0) {
    return [value.slice(0, index), value.slice(index + 1)];
  }
  return [value];
}

export function homepageHeroAcceptAttribute(constraints) {
  const types = Array.isArray(constraints?.allowedMimeTypes)
    ? constraints.allowedMimeTypes.map((item) => String(item || '').trim().toLowerCase()).filter(Boolean)
    : [];
  const allowed = types.length
    ? HOMEPAGE_HERO_MIME_TYPES.filter((type) => types.includes(type))
    : HOMEPAGE_HERO_MIME_TYPES;
  return (allowed.length ? allowed : HOMEPAGE_HERO_MIME_TYPES).join(',');
}

export function normalizeHomepageHeroAltText(input) {
  const trimmed = String(input ?? '').trim();
  if (!trimmed) {
    return null;
  }
  if (/[<>]/.test(trimmed)) {
    throw new Error('Hero alt text cannot contain HTML.');
  }
  if (trimmed.length > HOMEPAGE_HERO_ALT_MAX_LENGTH) {
    throw new Error(`Hero alt text must be at most ${HOMEPAGE_HERO_ALT_MAX_LENGTH} characters.`);
  }
  return trimmed;
}

export function readHomepageHeroAltText(input) {
  if (input == null) {
    return null;
  }

  const trimmed = String(input).trim();
  if (!trimmed || /[<>]/.test(trimmed)) {
    return null;
  }

  return trimmed.slice(0, HOMEPAGE_HERO_ALT_MAX_LENGTH);
}

function normalizeHeroText(input, { field, maxLength, required = false } = {}) {
  const trimmed = String(input ?? '').trim();
  if (!trimmed) {
    if (required) {
      throw new Error(`${field} is required.`);
    }
    return null;
  }
  if (containsHtml(trimmed)) {
    throw new Error(`${field} cannot contain HTML.`);
  }
  if (trimmed.length > maxLength) {
    throw new Error(`${field} must be at most ${maxLength} characters.`);
  }
  return trimmed;
}

export function validateHomepageHeroFile(file, constraints, inspection = null) {
  const result = validateArtworkImageFile(file, constraints, inspection);
  if (!result.ok) {
    return result;
  }

  const ext = heroExtensionFromFileName(file?.name);
  if (!ext) {
    return {
      ok: false,
      code: 'extension',
      message: 'Hero image must be WebP, JPEG or PNG.',
      warnings: result.warnings || [],
    };
  }

  const kind = String(inspection?.kind || '').toLowerCase();
  if (kind && kind !== 'unknown' && !HOMEPAGE_HERO_KINDS.includes(kind)) {
    return {
      ok: false,
      code: 'kind',
      message: 'Hero image must be WebP, JPEG or PNG.',
      warnings: result.warnings || [],
    };
  }

  return result;
}

export function explainHomepageHeroUploadError(error) {
  const message = error?.message || String(error || 'Upload failed');
  if (
    error?.code === 'HERO_SETTINGS_AFTER_UPLOAD_FAILED'
    || error?.code === 'HERO_SETTINGS_CLEANUP_FAILED'
  ) {
    return message;
  }
  return `The hero image could not be uploaded: ${message}. The current homepage banner was not changed.`;
}

export function classifyHomepageHeroSettingsError({
  settingsError,
  cleanupError = null,
  storagePath,
} = {}) {
  const settingsMessage = settingsError?.message || String(settingsError || 'Hero settings could not be saved.');
  const pathLabel = storagePath || 'unknown path';

  if (cleanupError) {
    const failure = new Error(
      `Hero settings could not be saved and the newly uploaded image could not be cleaned up. The previous hero was kept. Path ${pathLabel}. ${settingsMessage}. Cleanup: ${cleanupError.message || cleanupError}`,
    );
    failure.code = 'HERO_SETTINGS_CLEANUP_FAILED';
    failure.cause = settingsError;
    failure.cleanupError = cleanupError;
    failure.storagePath = storagePath;
    return failure;
  }

  const failure = new Error(
    `Hero settings could not be saved. The newly uploaded image was removed. The previous hero was kept. ${settingsMessage}`,
  );
  failure.code = 'HERO_SETTINGS_AFTER_UPLOAD_FAILED';
  failure.cause = settingsError;
  failure.storagePath = storagePath;
  return failure;
}

export function createHomepageHeroSlide(overrides = {}, keySeed = 'new') {
  const id = overrides.id || globalThis.crypto.randomUUID();
  return {
    localKey: overrides.localKey || `hero-${id || keySeed}`,
    id,
    enabled: overrides.enabled == null ? true : Boolean(overrides.enabled),
    storagePath: overrides.storagePath || null,
    altText: overrides.altText || '',
    kicker: overrides.kicker || '',
    heading: overrides.heading || '',
    description: overrides.description || '',
    ctaLabel: overrides.ctaLabel || '',
    ctaHref: overrides.ctaHref || '/explore',
    ctaSecondaryLabel: overrides.ctaSecondaryLabel || '',
    ctaSecondaryHref: overrides.ctaSecondaryHref || '',
    pendingFile: overrides.pendingFile || null,
    objectUrl: overrides.objectUrl || null,
  };
}

export function fieldsFromHeroSettings(settings) {
  const slides = Array.isArray(settings?.slides) ? settings.slides : [];
  if (slides.length > 0) {
    return {
      slides: slides.map((slide, index) => createHomepageHeroSlide({
        ...slide,
        enabled: slide.enabled == null ? true : Boolean(slide.enabled),
        altText: slide.altText || '',
        kicker: slide.kicker || '',
        heading: slide.heading || '',
        description: slide.description || '',
        ctaLabel: slide.ctaLabel || '',
        ctaHref: slide.ctaHref || '/explore',
        ctaSecondaryLabel: slide.ctaSecondaryLabel || '',
        ctaSecondaryHref: slide.ctaSecondaryHref || '',
      }, slide.id || `loaded-${index}`)),
    };
  }

  if (settings?.storagePath || settings?.altText) {
    return {
      slides: [createHomepageHeroSlide({
        id: HOMEPAGE_HERO_LEGACY_SLIDE_ID,
        enabled: true,
        storagePath: settings.storagePath || null,
        altText: settings.altText || '',
        ...HOMEPAGE_HERO_SEED,
      }, HOMEPAGE_HERO_LEGACY_SLIDE_ID)],
    };
  }

  return { slides: [] };
}

export function addHomepageHeroSlide(slides, keySeed = Date.now()) {
  const current = Array.isArray(slides) ? slides : [];
  if (current.length >= HOMEPAGE_HERO_MAX_SLIDES) {
    return current;
  }
  return [...current, createHomepageHeroSlide({
    enabled: true,
    ...HOMEPAGE_HERO_SEED,
    altText: '',
  }, keySeed)];
}

export function updateHomepageHeroSlide(slides, index, patch) {
  const current = Array.isArray(slides) ? slides : [];
  return current.map((slide, slideIndex) => (
    slideIndex === index ? { ...slide, ...patch } : slide
  ));
}

export function moveHomepageHeroSlide(slides, index, offset) {
  const current = Array.isArray(slides) ? [...slides] : [];
  const target = index + offset;
  if (index < 0 || target < 0 || index >= current.length || target >= current.length) {
    return current;
  }
  const [slide] = current.splice(index, 1);
  current.splice(target, 0, slide);
  return current;
}

export function removeHomepageHeroSlide(slides, index) {
  const current = Array.isArray(slides) ? slides : [];
  if (current.length <= 1) {
    return current;
  }
  return current.filter((_, slideIndex) => slideIndex !== index);
}

export function canDeleteHomepageHeroSlide(slides) {
  return Array.isArray(slides) && slides.length > 1;
}

export function shouldConfirmHomepageHeroDelete(slide) {
  return Boolean(
    slide?.storagePath
    || slide?.pendingFile
    || String(slide?.heading || '').trim()
    || String(slide?.description || '').trim(),
  );
}

export function homepageHeroSlideStoragePaths(slides = []) {
  return [...new Set(
    (Array.isArray(slides) ? slides : [])
      .map((slide) => slide?.storagePath)
      .filter((path) => isHomepageHeroStoragePath(path)),
  )];
}

export function homepageHeroPutSlides(slides) {
  return (Array.isArray(slides) ? slides : []).map((slide) => ({
    id: slide.id || undefined,
    enabled: Boolean(slide.enabled),
    storagePath: slide.storagePath || null,
    altText: String(slide.altText || '').trim() || null,
    kicker: String(slide.kicker || '').trim() || null,
    heading: String(slide.heading || '').trim() || null,
    description: String(slide.description || '').trim() || null,
    ctaLabel: String(slide.ctaLabel || '').trim() || null,
    ctaHref: String(slide.ctaHref || '').trim() || null,
    ctaSecondaryLabel: String(slide.ctaSecondaryLabel || '').trim() || null,
    ctaSecondaryHref: String(slide.ctaSecondaryHref || '').trim() || null,
  }));
}

export function validateHomepageHeroSlidesForSave(slides) {
  const current = Array.isArray(slides) ? slides : [];
  if (current.length > HOMEPAGE_HERO_MAX_SLIDES) {
    throw new Error(`At most ${HOMEPAGE_HERO_MAX_SLIDES} hero slides can be saved.`);
  }

  const seen = new Set();
  current.forEach((slide, index) => {
    const label = `Slide ${index + 1}`;
    if (slide.id) {
      if (seen.has(slide.id)) {
        throw new Error('Hero slide ids must be unique.');
      }
      seen.add(slide.id);
    }
    if (slide.enabled) {
      normalizeHeroText(slide.heading, {
        field: `${label} heading`,
        maxLength: HOMEPAGE_HERO_HEADING_MAX_LENGTH,
        required: true,
      });
      normalizeHeroText(slide.ctaLabel, {
        field: `${label} CTA label`,
        maxLength: HOMEPAGE_HERO_CTA_LABEL_MAX_LENGTH,
        required: true,
      });
      const href = String(slide.ctaHref || '').trim();
      if (!isHomepageHeroCtaHref(href)) {
        throw new Error(`${label} CTA destination must be a live storefront route.`);
      }
    }
    const secondaryLabel = String(slide.ctaSecondaryLabel || '').trim();
    const secondaryHref = String(slide.ctaSecondaryHref || '').trim();
    if (Boolean(secondaryLabel) !== Boolean(secondaryHref)) {
      throw new Error(`${label} secondary CTA requires both a label and a live storefront destination.`);
    }
    if (secondaryHref && !isHomepageHeroCtaHref(secondaryHref)) {
      throw new Error(`${label} secondary CTA destination must be a live storefront route.`);
    }
    normalizeHeroText(slide.kicker, { field: `${label} kicker`, maxLength: HOMEPAGE_HERO_KICKER_MAX_LENGTH });
    normalizeHeroText(slide.description, { field: `${label} description`, maxLength: HOMEPAGE_HERO_DESCRIPTION_MAX_LENGTH });
    normalizeHomepageHeroAltText(slide.altText);
  });
}

export async function persistHomepageHero({
  pendingFile = null,
  currentStoragePath = null,
  altText = null,
  uploadFile = uploadArtworkImageFile,
  deleteStorage = deleteArtworkImageFile,
  updateSettings,
  storageSession,
  createPath = homepageHeroStoragePath,
} = {}) {
  if (typeof updateSettings !== 'function') {
    throw new Error('A settings update function is required to publish the hero image.');
  }

  const nextAltText = normalizeHomepageHeroAltText(altText);

  if (!pendingFile) {
    return updateSettings({
      storagePath: currentStoragePath || null,
      altText: nextAltText,
    });
  }

  const nextPath = createPath(pendingFile.name);
  if (!isHomepageHeroStoragePath(nextPath)) {
    throw new Error('Hero storage path must be settings/homepage/hero-{id}.{webp|jpg|jpeg|png}.');
  }

  try {
    await uploadFile({
      ...storageSession,
      path: nextPath,
      file: pendingFile,
    });
  } catch (uploadError) {
    try {
      await deleteStorage({ ...storageSession, path: nextPath });
    } catch {
      // Incomplete upload leftover cleanup is best-effort. The published hero is unchanged.
    }
    throw uploadError;
  }

  let saved;
  try {
    saved = await updateSettings({
      storagePath: nextPath,
      altText: nextAltText,
    });
  } catch (settingsError) {
    let cleanupError = null;
    try {
      await deleteStorage({ ...storageSession, path: nextPath });
    } catch (error) {
      cleanupError = error;
    }
    throw classifyHomepageHeroSettingsError({
      settingsError,
      cleanupError,
      storagePath: nextPath,
    });
  }

  if (currentStoragePath && currentStoragePath !== nextPath) {
    try {
      await deleteStorage({ ...storageSession, path: currentStoragePath });
    } catch {
      // The new hero is already published. Old-object cleanup is best-effort.
    }
  }

  return saved;
}

export async function persistHomepageHeroSlides({
  slides = [],
  previousPaths = [],
  uploadFile = uploadArtworkImageFile,
  deleteStorage = deleteArtworkImageFile,
  updateSettings,
  storageSession,
  createPath = homepageHeroStoragePath,
} = {}) {
  if (typeof updateSettings !== 'function') {
    throw new Error('A settings update function is required to publish hero slides.');
  }

  validateHomepageHeroSlidesForSave(slides);

  const uploaded = [];
  const nextSlides = [];

  try {
    for (const slide of slides) {
      if (!slide?.pendingFile) {
        nextSlides.push(slide);
        continue;
      }
      const nextPath = createPath(slide.pendingFile.name);
      if (!isHomepageHeroStoragePath(nextPath)) {
        throw new Error('Hero storage path must be settings/homepage/hero-{id}.{webp|jpg|jpeg|png}.');
      }
      await uploadFile({
        ...storageSession,
        path: nextPath,
        file: slide.pendingFile,
      });
      uploaded.push(nextPath);
      nextSlides.push({
        ...slide,
        storagePath: nextPath,
        pendingFile: null,
        objectUrl: null,
      });
    }
  } catch (uploadError) {
    for (const path of uploaded) {
      try {
        await deleteStorage({ ...storageSession, path });
      } catch {
        // Incomplete upload leftover cleanup is best-effort. Published slides are unchanged.
      }
    }
    throw uploadError;
  }

  let saved;
  try {
    saved = await updateSettings({ slides: homepageHeroPutSlides(nextSlides) });
  } catch (settingsError) {
    let cleanupError = null;
    try {
      for (const path of uploaded) {
        await deleteStorage({ ...storageSession, path });
      }
    } catch (error) {
      cleanupError = error;
    }
    throw classifyHomepageHeroSettingsError({
      settingsError,
      cleanupError,
      storagePath: uploaded.join(', ') || null,
    });
  }

  const kept = new Set(homepageHeroSlideStoragePaths(nextSlides));
  for (const oldPath of [...new Set(previousPaths)].filter((path) => isHomepageHeroStoragePath(path))) {
    if (kept.has(oldPath)) {
      continue;
    }
    try {
      await deleteStorage({ ...storageSession, path: oldPath });
    } catch {
      // The new slides are already published. Old-object cleanup is best-effort.
    }
  }

  return saved;
}

export async function restoreHomepageHeroDefault({
  currentStoragePath = null,
  currentStoragePaths = [],
  altText = null,
  deleteStorage = deleteArtworkImageFile,
  updateSettings,
  storageSession,
} = {}) {
  if (typeof updateSettings !== 'function') {
    throw new Error('A settings update function is required to restore the default hero.');
  }

  const saved = await updateSettings({
    storagePath: null,
    altText: normalizeHomepageHeroAltText(altText),
    slides: [],
  });

  const paths = [...new Set(
    [...currentStoragePaths, currentStoragePath].filter((path) => isHomepageHeroStoragePath(path)),
  )];
  for (const path of paths) {
    try {
      await deleteStorage({ ...storageSession, path });
    } catch {
      // Default hero is already published. Old-object cleanup is best-effort.
    }
  }

  return saved;
}
