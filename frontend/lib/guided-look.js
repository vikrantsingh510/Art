export const GUIDED_LOOK_STEP_IDS = ['overview', 'border', 'heart', 'surface', 'step-back'];
export const GUIDED_LOOK_MAX_STEPS = 12;
export const GUIDED_LOOK_DURATION_MS = 1400;
export const GUIDED_LOOK_AUTO_ADVANCE_MS = 6500;
export const GUIDED_LOOK_NARRATE_GAP_MS = 900;
export const GUIDED_LOOK_FULL_REGION = { x: 0, y: 0, width: 1, height: 1 };
export const GUIDED_LOOK_STEP_KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Prototype viewBox crops on a 600×750 artboard, as unit fractions of the image.
 *  Documented only. Production tours never use these as verified observations. */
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

export function normalizeGuidedLookStepId(value, fallback) {
  const raw = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  if (GUIDED_LOOK_STEP_KEY_PATTERN.test(raw)) {
    return raw;
  }
  return fallback;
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

function mapStep(step, index) {
  const title = String(step?.title || '').trim();
  const description = String(step?.description || '').trim();
  if (!title || !description) {
    return null;
  }
  const narration = String(step?.narration || '').trim();
  const published = step?.published === true || (step?.published == null);
  return {
    id: normalizeGuidedLookStepId(step?.id, `stop-${index + 1}`),
    index,
    sortOrder: Number.isInteger(step?.sortOrder) ? step.sortOrder : index,
    title,
    description,
    narration: narration || null,
    region: clampGuidedLookRegion(step?.region),
    zoom: step?.zoom == null ? null : clampGuidedLookNumber(step.zoom, 1, 8, null),
    published,
  };
}

export function parseGuidedLookConfig(raw) {
  if (!raw || typeof raw !== 'object') {
    return { available: false, steps: [] };
  }
  const list = Array.isArray(raw.steps) ? raw.steps : [];
  const seen = new Set();
  const steps = [];
  list.forEach((step, index) => {
    const mapped = mapStep(step, index);
    if (!mapped) {
      return;
    }
    let id = mapped.id;
    let suffix = 2;
    while (seen.has(id)) {
      id = normalizeGuidedLookStepId(`${mapped.id}-${suffix}`, `stop-${index + 1}-${suffix}`);
      suffix += 1;
    }
    seen.add(id);
    steps.push({ ...mapped, id });
  });
  steps.sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
  const limited = steps.slice(0, GUIDED_LOOK_MAX_STEPS).map((step, index) => ({
    ...step,
    index,
    sortOrder: index,
  }));
  return {
    available: limited.some((step) => step.published),
    steps: limited,
  };
}

export function serializeGuidedLookConfig(config) {
  const parsed = parseGuidedLookConfig(config);
  if (!parsed.steps.length) {
    return null;
  }
  return {
    steps: parsed.steps.map((step, index) => ({
      id: step.id,
      sortOrder: index,
      title: step.title,
      description: step.description,
      narration: step.narration,
      region: step.region,
      published: step.published === true,
      ...(step.zoom ? { zoom: step.zoom } : {}),
    })),
  };
}

export function buildGuidedLookSteps(artwork, { includeDrafts = false } = {}) {
  const parsed = parseGuidedLookConfig(artwork?.guidedLook);
  const steps = includeDrafts
    ? parsed.steps
    : parsed.steps.filter((step) => step.published === true);
  return steps.map((step, index) => ({ ...step, index }));
}

export function isGuidedLookAvailable(artwork) {
  return buildGuidedLookSteps(artwork).length > 0;
}

export function guidedLookNarrationText(step) {
  if (!step) {
    return '';
  }
  const spoken = String(step.narration || step.description || '').trim();
  const title = String(step.title || '').trim();
  if (title && spoken) {
    return `${title}. ${spoken}`;
  }
  return title || spoken;
}

export function wrapGuidedLookIndex(index, length) {
  const total = Number(length) || 0;
  if (!(total > 0)) {
    return 0;
  }
  const next = Number(index);
  if (!Number.isFinite(next)) {
    return 0;
  }
  return ((Math.trunc(next) % total) + total) % total;
}

export function resolveGuidedLookIndex(index, length) {
  const total = Number(length) || 0;
  if (!(total > 0)) {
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
  if (truncated >= total) {
    return total - 1;
  }
  return truncated;
}

export function searchGuidedLookArtworks(artworks, query) {
  const list = Array.isArray(artworks) ? artworks : [];
  const published = list.filter((item) => (
    item?.id
    && item.status === 'published'
    && isGuidedLookAvailable(item)
  ));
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

export function emptyGuidedLookStep(index = 0) {
  return {
    id: `stop-${index + 1}`,
    sortOrder: index,
    title: '',
    description: '',
    narration: '',
    region: { ...GUIDED_LOOK_FULL_REGION },
    published: false,
  };
}
