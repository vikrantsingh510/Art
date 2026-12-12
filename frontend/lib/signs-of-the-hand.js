import {
  clampGuidedLookRegion,
  GUIDED_LOOK_FULL_REGION,
} from './guided-look.js';
import { artworkStorefrontImageUrl } from './media.js';

export const SIGNS_OF_THE_HAND_ROUTE = '/signs-of-the-hand';
export const SIGNS_OF_THE_HAND_FRAGMENT = 'signs-of-the-hand';
export const SIGNS_ARTWORK_ID_PATTERN = /^[0-9a-f-]{36}$/i;

/**
 * Authoring guides from the prototype overlay. Production markers come from
 * published `artwork.handSigns` records. These percentages are not used as
 * verified observations of a physical work.
 */
export const SIGNS_EDITORIAL_POSITIONS = [
  { x: 30, y: 52 },
  { x: 8, y: 28 },
  { x: 52, y: 78 },
  { x: 50, y: 42 },
  { x: 86, y: 90 },
];

/** Region size used if a crop is needed. Prototype `handZoom` uses 3.2× instead. */
export const SIGNS_FOCUS_SPAN = 0.32;
/** Prototype `handZoom` calls `zoomAt(3.2, …)` at the hotspot. */
export const SIGNS_FOCUS_ZOOM = 3.2;

export const SIGNS_OF_THE_HAND_COPY = {
  breadcrumb: 'Signs of the hand',
  kick: 'Buy with confidence',
  title: 'Where to look for the marks of handwork',
  description:
    'When the salon has recorded inspection points for a published original, numbered markers sit on that work’s catalogue photograph. This is educational visual guidance recorded for that artwork, not automated scientific authentication.',
  illustrationNote:
    'Each marker is an artwork-specific note placed on this catalogue photograph. Markers do not independently prove authenticity, and they do not identify a pigment or motif that the listing does not record.',
  overviewCaption: 'Select a numbered point to look more closely.',
  listLabel: 'Signs of the hand',
  hotspotLabelPrefix: 'Sign of the hand',
  emptyTitle: 'Inspection details are not yet available',
  emptyDescription:
    'Artwork-specific inspection points have not been recorded for a published original yet. This page does not invent generic observations and present them as verified physical signs.',
  missingArtworkTitle: 'Inspection points have not been recorded for this original',
  missingArtworkDescription:
    'The salon has not published Signs of the Hand notes for this work. This page does not invent generic inspection points.',
  imageError: 'The catalogue photograph could not be loaded. Retry, or open the artwork page to inspect it there.',
  fitLabel: 'Show the whole work',
  deepZoomLabel: 'Open deep zoom on this work',
  handmadeLabel: 'Original or print?',
  adminTitle: 'Signs of the Hand',
  adminHint:
    'Place numbered inspection points on this artwork’s catalogue photograph. Public visitors see published points only. Leave the list empty rather than inventing generic observations.',
  adminSaveFirst: 'Save the artwork first, then add inspection points.',
  adminEmpty: 'No inspection points yet. Add a point, place it on the photograph, and publish it when the note is ready.',
  adminWorking: 'Saving inspection points…',
  adminSaved: 'Inspection points saved.',
};

export function clampSignsPercent(value, fallback = 50) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(100, Math.max(0, number));
}

export function clampSignsIndex(index, length) {
  const total = Number(length);
  if (!(total > 0)) {
    return -1;
  }
  const next = Number(index);
  if (!Number.isFinite(next)) {
    return 0;
  }
  const truncated = Math.trunc(next);
  if (truncated < 0) {
    return 0;
  }
  if (truncated >= total) {
    return total - 1;
  }
  return truncated;
}

export function wrapSignsIndex(index, length) {
  const total = Number(length);
  if (!(total > 0)) {
    return -1;
  }
  const next = Number(index);
  if (!Number.isFinite(next)) {
    return 0;
  }
  return ((Math.trunc(next) % total) + total) % total;
}

export function signsArtworkHref(artwork) {
  const id = artwork?.id ? String(artwork.id) : '';
  if (!SIGNS_ARTWORK_ID_PATTERN.test(id)) {
    return null;
  }
  return `/artwork/${id}`;
}

export function publishedHandSignPoints(artwork) {
  const payload = artwork?.handSigns;
  if (!payload || payload.available !== true || !Array.isArray(payload.points)) {
    return [];
  }
  return payload.points
    .filter((point) => point && String(point.title || '').trim() && String(point.body || '').trim())
    .map((point, index) => ({
      id: point.id || point.key || `point-${index + 1}`,
      key: point.key || point.id || `point-${index + 1}`,
      title: String(point.title).trim(),
      body: String(point.body).trim(),
      x: clampSignsPercent(point.x),
      y: clampSignsPercent(point.y),
      detailStoragePath: point.detailStoragePath || null,
      source: 'artwork',
    }));
}

export function isSignsOfTheHandAvailable(artwork) {
  return publishedHandSignPoints(artwork).length > 0 && Boolean(artworkStorefrontImageUrl(artwork));
}

export function signsOfTheHandHomepageHref(artwork) {
  if (!isSignsOfTheHandAvailable(artwork) || !signsArtworkHref(artwork)) {
    return null;
  }
  return `/artwork/${artwork.id}#${SIGNS_OF_THE_HAND_FRAGMENT}`;
}

export function selectSignsOfTheHandArtwork(artworks) {
  const items = Array.isArray(artworks) ? artworks : [];
  return items.find((artwork) => isSignsOfTheHandAvailable(artwork) && signsArtworkHref(artwork)) || null;
}

export function signsOfTheHandAnnotations(artwork = null) {
  return publishedHandSignPoints(artwork).map((item, index) => {
    const x = clampSignsPercent(item.x);
    const y = clampSignsPercent(item.y);
    return {
      ...item,
      index,
      number: index + 1,
      x,
      y,
      region: hotspotToSignsRegion(x, y),
    };
  });
}

export function hotspotToSignsRegion(xPercent, yPercent, span = SIGNS_FOCUS_SPAN) {
  const width = clampSignsPercent(span * 100, SIGNS_FOCUS_SPAN * 100) / 100;
  const height = width;
  const cx = clampSignsPercent(xPercent) / 100;
  const cy = clampSignsPercent(yPercent) / 100;
  return clampGuidedLookRegion({
    x: cx - width / 2,
    y: cy - height / 2,
    width,
    height,
  });
}

export function signsRegionForIndex(annotations, index) {
  const items = Array.isArray(annotations) ? annotations : [];
  const current = items[clampSignsIndex(index, items.length)];
  return current?.region || { ...GUIDED_LOOK_FULL_REGION };
}

export function signsLightboxFocus(annotation) {
  if (!annotation || typeof annotation !== 'object') {
    return null;
  }
  const factor = Number(annotation.factor) || SIGNS_FOCUS_ZOOM;
  return {
    x: clampSignsPercent(annotation.x),
    y: clampSignsPercent(annotation.y),
    factor: factor > 0 ? factor : SIGNS_FOCUS_ZOOM,
  };
}
