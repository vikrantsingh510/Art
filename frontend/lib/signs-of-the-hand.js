import {
  clampGuidedLookRegion,
  GUIDED_LOOK_FULL_REGION,
} from './guided-look.js';
import { artworkStorefrontImageUrl } from './media.js';

export const SIGNS_OF_THE_HAND_ROUTE = '/signs-of-the-hand';
export const SIGNS_ARTWORK_ID_PATTERN = /^[0-9a-f-]{36}$/i;

/**
 * Editorial percentages on the selected storefront photograph, adapted from
 * the prototype `hands()` overlay. They are authoring guides for this
 * educational page, not measurements of the physical work and not a
 * laboratory reading of the image.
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
    'Numbered points on a published original show where to inspect a handmade surface, then zoom in. This is educational visual guidance, not automated scientific authentication.',
  illustrationNote:
    'Markers are placed editorially on this catalogue photograph so you can practise looking. They do not independently prove authenticity, and they do not identify a pigment or motif that the listing does not record.',
  overviewCaption: 'Select a numbered point to look more closely.',
  listLabel: 'Signs of the hand',
  hotspotLabelPrefix: 'Sign of the hand',
  emptyTitle: 'No published photograph is available',
  emptyDescription:
    'Signs of the Hand needs a catalogued photograph of a published original. When a work with a storefront image is released, the overlay will appear here.',
  imageError: 'The catalogue photograph could not be loaded. Retry, or open the artwork page to inspect it there.',
  fitLabel: 'Show the whole work',
  deepZoomLabel: 'Open deep zoom on this work',
  handmadeLabel: 'Original or print?',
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

export function selectSignsOfTheHandArtwork(artworks) {
  const items = Array.isArray(artworks) ? artworks : [];
  return items.find((artwork) => signsArtworkHref(artwork) && artworkStorefrontImageUrl(artwork)) || null;
}

function cataloguedText(artwork) {
  const categories = Array.isArray(artwork?.categories)
    ? artwork.categories.map((item) => item?.name).filter(Boolean)
    : [];
  return [artwork?.medium, artwork?.material, artwork?.technique, ...categories]
    .map((value) => String(value || '').trim())
    .filter(Boolean);
}

function surfaceSign(artwork) {
  const fields = cataloguedText(artwork);
  const haystack = fields.join(' ').toLowerCase();
  if (/gold|gesso|foil|leaf/.test(haystack)) {
    return {
      id: 'catalogued-surface',
      title: 'Catalogued gold or relief',
      body: `The listing records ${fields.join('; ')}. Look for uneven shine or built-up paint in the photograph. This overlay does not confirm gold leaf, gesso or foil.`,
    };
  }
  if (fields.length) {
    return {
      id: 'catalogued-surface',
      title: 'Catalogued materials',
      body: `${fields.join('. ')}. Look for uneven density and hand-laid colour in the photograph. We do not claim laboratory identification of pigments from this overlay.`,
    };
  }
  return {
    id: 'catalogued-surface',
    title: 'The painted surface',
    body: 'The photograph shows the painted surface as catalogued. Medium and material are named only when they are recorded on the listing. This marker does not independently prove authenticity.',
  };
}

export function signsOfTheHandAnnotations(artwork = null) {
  const surface = surfaceSign(artwork);
  const templates = [
    {
      id: 'living-line',
      title: 'A living line',
      body: 'Look at outlines in this photograph. Hand-painted lines often swell and taper with the brush. A printed line is usually even. This marker does not prove a specific brushstroke.',
    },
    {
      id: 'small-differences',
      title: 'Small differences',
      body: 'Scan repeated areas — a border, a petal, a pattern. Handwork varies slightly from mark to mark. This overlay does not identify a particular motif in the photograph.',
    },
    {
      id: 'continuous-pigment',
      title: 'Continuous pigment',
      body: 'Look into a colour field under magnification. Paint is usually continuous; a commercial print often shows a regular grid of dots. This is not a laboratory test.',
    },
    surface,
    {
      id: 'edges-and-paperwork',
      title: 'Edges and paperwork',
      body: 'Look toward the edges of the work, and at the reverse when you can. Issued originals can carry a numbered certificate you verify on this site. This point does not claim a signature is visible in this photograph.',
    },
  ];

  return templates.map((item, index) => {
    const position = SIGNS_EDITORIAL_POSITIONS[index] || { x: 50, y: 50 };
    const x = clampSignsPercent(position.x);
    const y = clampSignsPercent(position.y);
    return {
      ...item,
      index,
      number: index + 1,
      x,
      y,
      source: 'editorial',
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
