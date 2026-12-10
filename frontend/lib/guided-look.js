import { formatDimensions } from './format.js';

export const GUIDED_LOOK_STEP_IDS = ['overview', 'border', 'heart', 'surface', 'step-back'];
export const GUIDED_LOOK_STEP_COUNT = GUIDED_LOOK_STEP_IDS.length;
export const GUIDED_LOOK_DURATION_MS = 1400;
export const GUIDED_LOOK_AUTO_ADVANCE_MS = 6500;
export const GUIDED_LOOK_NARRATE_GAP_MS = 900;
export const GUIDED_LOOK_FULL_REGION = { x: 0, y: 0, width: 1, height: 1 };

/** Prototype viewBox crops on a 600×750 artboard, as unit fractions of the image. */
export const GUIDED_LOOK_DEFAULT_REGIONS = {
  overview: { ...GUIDED_LOOK_FULL_REGION },
  border: { x: 0, y: 0, width: 232 / 600, height: 290 / 750 },
  heart: { x: 165 / 600, y: 240 / 750, width: 272 / 600, height: 340 / 750 },
  surface: { x: 110 / 600, y: 460 / 750, width: 320 / 600, height: 400 / 750 },
  'step-back': { ...GUIDED_LOOK_FULL_REGION },
};

export function clampGuidedLookNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, number));
}

export function clampGuidedLookRegion(region) {
  if (!region || typeof region !== 'object') {
    return { ...GUIDED_LOOK_FULL_REGION };
  }
  let width = clampGuidedLookNumber(region.width, 0.05, 1, 1);
  let height = clampGuidedLookNumber(region.height, 0.05, 1, 1);
  let x = clampGuidedLookNumber(region.x, 0, 1, 0);
  let y = clampGuidedLookNumber(region.y, 0, 1, 0);
  if (x + width > 1) {
    x = Math.max(0, 1 - width);
    width = Math.min(width, 1 - x);
  }
  if (y + height > 1) {
    y = Math.max(0, 1 - height);
    height = Math.min(height, 1 - y);
  }
  if (!(width > 0) || !(height > 0)) {
    return { ...GUIDED_LOOK_FULL_REGION };
  }
  return { x, y, width, height };
}

export function guidedLookEase(t) {
  const k = clampGuidedLookNumber(t, 0, 1, 0);
  return k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2;
}

export function lerpGuidedLookRegion(from, to, t) {
  const start = clampGuidedLookRegion(from);
  const end = clampGuidedLookRegion(to);
  const e = guidedLookEase(t);
  return clampGuidedLookRegion({
    x: start.x + (end.x - start.x) * e,
    y: start.y + (end.y - start.y) * e,
    width: start.width + (end.width - start.width) * e,
    height: start.height + (end.height - start.height) * e,
  });
}

export function guidedLookRegionToTransform(region) {
  const next = clampGuidedLookRegion(region);
  const scale = 1 / Math.min(next.width, next.height);
  return {
    scale: Number.isFinite(scale) && scale > 0 ? scale : 1,
    originX: next.x + next.width / 2,
    originY: next.y + next.height / 2,
  };
}

export function guidedLookTransformStyle(region) {
  const { scale, originX, originY } = guidedLookRegionToTransform(region);
  return {
    transform: `scale(${scale})`,
    transformOrigin: `${originX * 100}% ${originY * 100}%`,
  };
}

export function guidedLookDurationMs(reducedMotion) {
  return reducedMotion ? 1 : GUIDED_LOOK_DURATION_MS;
}

function firstSentence(text, fallback) {
  const trimmed = String(text || '').replace(/\s+/g, ' ').trim();
  if (!trimmed) {
    return fallback;
  }
  const match = trimmed.match(/^[^.!?]+[.!?]?/);
  const sentence = (match ? match[0] : trimmed).trim();
  return sentence.length > 280 ? `${sentence.slice(0, 277).trim()}…` : sentence;
}

function traditionLabel(artwork) {
  const categories = Array.isArray(artwork?.categories)
    ? artwork.categories.map((item) => item?.name).filter(Boolean)
    : [];
  if (categories.length) {
    return categories[0];
  }
  return artwork?.medium || artwork?.technique || null;
}

export function fallbackGuidedLookCopy(artwork = {}) {
  const title = artwork.title || 'This work';
  const artist = artwork.artistName || artwork.artist?.name || null;
  const tradition = traditionLabel(artwork);
  const dimensions = formatDimensions(artwork);
  const year = artwork.yearCreated ? String(artwork.yearCreated) : null;
  const medium = artwork.medium || null;
  const material = artwork.material || null;
  const technique = artwork.technique || null;
  const overviewBody = firstSentence(
    artwork.description || artwork.story,
    tradition
      ? `${tradition} from the Art Nzuri collection.`
      : 'A closer look at this original work from the Art Nzuri collection.',
  );
  const surfaceBits = [
    medium ? `${medium.replace(/[.!?]$/, '')}.` : null,
    material ? `The surface is ${material.replace(/[.!?]$/, '')}.` : null,
    technique ? `It is made ${technique.replace(/[.!?]$/, '')}.` : null,
  ].filter(Boolean);
  const surface = surfaceBits.length
    ? `${surfaceBits.join(' ')} The photograph shows the painted surface as catalogued — no material is claimed beyond these fields.`
    : 'The photograph shows the painted surface. Medium and material are shown only when they are catalogued.';
  let stepBack = `${title}${artist ? ` by ${artist}` : ''}`;
  if (dimensions) {
    stepBack += ` measures ${dimensions}`;
  }
  if (year) {
    stepBack += dimensions ? `, dated ${year}` : `, dated ${year}`;
  }
  stepBack += '. Seen whole, the composition reads as a single work.';
  return {
    overview: {
      title: tradition || title,
      description: overviewBody,
    },
    border: {
      title: 'The border',
      description: 'The outer edge of the painting. This zoom stays on the frame of the image; it does not name a motif that cannot be read from the catalogue.',
    },
    heart: {
      title: 'The heart of the work',
      description: 'The central area of the composition, where the eye is meant to rest.',
    },
    surface: {
      title: 'Surface and material',
      description: surface,
    },
    'step-back': {
      title: 'Step back',
      description: stepBack,
    },
  };
}

export function parseGuidedLookConfig(raw) {
  if (!raw || typeof raw !== 'object') {
    return { enabled: true, steps: [] };
  }
  const enabled = raw.enabled !== false;
  const list = Array.isArray(raw.steps) ? raw.steps : [];
  const steps = list.map((step, index) => {
    const id = GUIDED_LOOK_STEP_IDS[index] || step?.id || `step-${index + 1}`;
    const title = String(step?.title || '').trim();
    const description = String(step?.description || '').trim();
    if (!title || !description) {
      return null;
    }
    return {
      id,
      title,
      description,
      region: clampGuidedLookRegion(step.region || GUIDED_LOOK_DEFAULT_REGIONS[id] || GUIDED_LOOK_FULL_REGION),
      zoom: step.zoom == null ? null : clampGuidedLookNumber(step.zoom, 1, 8, null),
    };
  }).filter(Boolean);
  return { enabled, steps };
}

export function buildGuidedLookSteps(artwork) {
  const config = parseGuidedLookConfig(artwork?.guidedLook);
  const copy = fallbackGuidedLookCopy(artwork);
  return GUIDED_LOOK_STEP_IDS.map((id, index) => {
    const editorial = config.enabled ? config.steps[index] : null;
    const fallbackRegion = GUIDED_LOOK_DEFAULT_REGIONS[id];
    const title = editorial?.title || copy[id].title;
    const description = editorial?.description || copy[id].description;
    const region = clampGuidedLookRegion(editorial?.region || fallbackRegion);
    return {
      id,
      index,
      title,
      description,
      region,
      zoom: editorial?.zoom ?? null,
      source: editorial ? 'editorial' : 'fallback',
    };
  });
}

export function wrapGuidedLookIndex(index, length = GUIDED_LOOK_STEP_COUNT) {
  if (!(length > 0)) {
    return 0;
  }
  const next = Number(index);
  if (!Number.isFinite(next)) {
    return 0;
  }
  return ((Math.trunc(next) % length) + length) % length;
}

export function resolveGuidedLookIndex(index, length = GUIDED_LOOK_STEP_COUNT) {
  if (!(length > 0)) {
    return 0;
  }
  const next = Number(index);
  if (!Number.isFinite(next)) {
    return 0;
  }
  const truncated = Math.trunc(next);
  if (truncated < 0) {
    return 0;
  }
  if (truncated >= length) {
    return 0;
  }
  return truncated;
}

export function searchGuidedLookArtworks(artworks, query) {
  const list = Array.isArray(artworks) ? artworks : [];
  const published = list.filter((item) => item?.id && item.status === 'published');
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) {
    return published;
  }
  return published.filter((item) => {
    const haystack = [
      item.title,
      item.artistName,
      item.artist?.name,
      item.medium,
    ].join(' ').toLowerCase();
    return haystack.includes(needle);
  });
}

export function serializeGuidedLookConfig(config) {
  const parsed = parseGuidedLookConfig(config);
  if (!parsed.enabled && !parsed.steps.length) {
    return null;
  }
  return {
    enabled: parsed.enabled,
    steps: parsed.steps.map((step) => ({
      id: step.id,
      title: step.title,
      description: step.description,
      region: step.region,
      ...(step.zoom ? { zoom: step.zoom } : {}),
    })),
  };
}
