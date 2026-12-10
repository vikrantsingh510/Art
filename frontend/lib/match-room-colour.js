import { ARTWORK_COLOUR_IDS, ARTWORK_COLOUR_LABELS } from './artwork-classification.js';

/**
 * Prototype REF centroids from design-reference/art-nzuri/index.html
 * (`red`, `green`, `black` mapped to Phase 1 identifiers vermilion, emerald, noir).
 * Do not change these RGB values.
 */
export const MATCH_ROOM_REF = {
  vermilion: [168, 36, 47],
  indigo: [31, 53, 102],
  emerald: [31, 90, 58],
  gold: [201, 151, 58],
  earth: [138, 74, 42],
  ivory: [239, 230, 210],
  noir: [29, 20, 22],
};

export const MATCH_ROOM_CATEGORY_SWATCHES = {
  vermilion: '#a8242f',
  indigo: '#1f3566',
  emerald: '#1f5a3a',
  gold: '#c9973a',
  earth: '#8a4a2a',
  ivory: '#efe6d2',
  noir: '#1d1416',
};

export const MATCH_ROOM_DEFAULT_HEX = '#d9cbb8';
export const MATCH_ROOM_SAMPLE_SIZE = 64;
export const MATCH_ROOM_DOMINANT_COUNT = 5;
export const MATCH_ROOM_MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MATCH_ROOM_MAX_FILE_LABEL = '10 MB';

const IMAGE_EXTENSION = /\.(jpe?g|png|webp|gif|bmp|avif)$/i;
const REJECTED_IMAGE_TYPES = new Set(['image/svg+xml', 'image/svg', 'image/tiff', 'image/tif']);

export class MatchRoomColourError extends Error {
  constructor(message, code = 'error') {
    super(message);
    this.name = 'MatchRoomColourError';
    this.code = code;
  }
}

export function colourCategoryLabel(id) {
  return ARTWORK_COLOUR_LABELS[id] || id;
}

export function rgbDistanceSquared(a, b) {
  return ((a[0] - b[0]) ** 2) + ((a[1] - b[1]) ** 2) + ((a[2] - b[2]) ** 2);
}

export function rgbToHex(rgb) {
  const channel = (value) => Math.max(0, Math.min(255, Number(value) | 0)).toString(16).padStart(2, '0');
  return `#${channel(rgb[0])}${channel(rgb[1])}${channel(rgb[2])}`;
}

export function parseHexColor(value) {
  const raw = String(value || '').trim();
  const match = /^#?([0-9a-fA-F]{6})$/.exec(raw);
  if (!match) {
    return null;
  }
  const hex = match[1];
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ];
}

export function nearestColourCategory(rgb) {
  let bestId = ARTWORK_COLOUR_IDS[0];
  let bestDistance = Infinity;
  for (const id of ARTWORK_COLOUR_IDS) {
    const distance = rgbDistanceSquared(rgb, MATCH_ROOM_REF[id]);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestId = id;
    }
  }
  return bestId;
}

export function classifyRgbColours(rgbs) {
  const detectedColours = [];
  const categories = [];
  const seen = new Set();
  for (const value of Array.isArray(rgbs) ? rgbs : []) {
    if (!Array.isArray(value) || value.length < 3) {
      continue;
    }
    const rgb = [value[0] | 0, value[1] | 0, value[2] | 0];
    const category = nearestColourCategory(rgb);
    detectedColours.push({
      rgb,
      hex: rgbToHex(rgb),
      category,
      label: colourCategoryLabel(category),
    });
    if (!seen.has(category)) {
      seen.add(category);
      categories.push(category);
    }
  }
  return { detectedColours, categories };
}

export function extractDominantRgbAverages(pixelData, { top = MATCH_ROOM_DOMINANT_COUNT } = {}) {
  const buckets = {};
  const data = pixelData || [];
  for (let index = 0; index < data.length; index += 4) {
    const key = `${data[index] >> 5},${data[index + 1] >> 5},${data[index + 2] >> 5}`;
    const bucket = buckets[key] || (buckets[key] = [0, 0, 0, 0]);
    bucket[0] += data[index];
    bucket[1] += data[index + 1];
    bucket[2] += data[index + 2];
    bucket[3] += 1;
  }
  return Object.values(buckets)
    .sort((left, right) => right[3] - left[3])
    .slice(0, top)
    .map((bucket) => [bucket[0] / bucket[3] | 0, bucket[1] / bucket[3] | 0, bucket[2] / bucket[3] | 0]);
}

export function detectColoursFromHex(value) {
  const rgb = parseHexColor(value);
  if (!rgb) {
    throw new MatchRoomColourError('Choose a valid wall colour.', 'invalid-hex');
  }
  const classified = classifyRgbColours([rgb]);
  return {
    ...classified,
    source: 'manual',
    hex: rgbToHex(rgb),
    rgb,
    previewUrl: null,
  };
}

function looksLikeImageFile(file) {
  const type = String(file?.type || '').toLowerCase();
  const name = String(file?.name || '');
  if (REJECTED_IMAGE_TYPES.has(type)) {
    return false;
  }
  if (type.startsWith('image/')) {
    return true;
  }
  return type === '' && IMAGE_EXTENSION.test(name);
}

export function validateRoomPhotoFile(file, { maxBytes = MATCH_ROOM_MAX_FILE_BYTES } = {}) {
  if (!file) {
    throw new MatchRoomColourError('Choose a photograph of your room.', 'missing');
  }
  if (!file.size) {
    throw new MatchRoomColourError('That file is empty. Choose a photograph of your room.', 'empty');
  }
  if (file.size > maxBytes) {
    throw new MatchRoomColourError(`Choose a photograph smaller than ${MATCH_ROOM_MAX_FILE_LABEL}.`, 'too-large');
  }
  if (!looksLikeImageFile(file)) {
    throw new MatchRoomColourError('Use a JPEG, PNG, WebP or GIF photograph.', 'unsupported-type');
  }
}

function defaultCreateObjectUrl(blob) {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    throw new MatchRoomColourError('This browser could not analyse that photograph.', 'canvas');
  }
  return URL.createObjectURL(blob);
}

function defaultRevokeObjectUrl(url) {
  if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
}

function defaultLoadImage(src) {
  return new Promise((resolve, reject) => {
    if (typeof Image === 'undefined') {
      reject(new Error('decode'));
      return;
    }
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('decode'));
    image.src = src;
  });
}

function defaultCreateCanvasContext(width, height) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d', { willReadFrequently: true });
}

function defaultYieldForPaint() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function revokeQuietly(revokeObjectUrl, url) {
  if (!url) {
    return;
  }
  try {
    revokeObjectUrl(url);
  } catch {
    // Preview URLs must not throw during cleanup.
  }
}

export async function detectColoursFromFile(file, options = {}) {
  validateRoomPhotoFile(file, options);
  const {
    loadImage = defaultLoadImage,
    createCanvasContext = defaultCreateCanvasContext,
    createObjectUrl = defaultCreateObjectUrl,
    revokeObjectUrl = defaultRevokeObjectUrl,
    yieldForPaint = defaultYieldForPaint,
    sampleSize = MATCH_ROOM_SAMPLE_SIZE,
  } = options;

  let objectUrl = null;
  let keepPreview = false;
  try {
    objectUrl = createObjectUrl(file);
    const image = await loadImage(objectUrl);
    await yieldForPaint();
    const context = createCanvasContext(sampleSize, sampleSize);
    if (!context || typeof context.drawImage !== 'function' || typeof context.getImageData !== 'function') {
      throw new MatchRoomColourError('This browser could not analyse that photograph.', 'canvas');
    }
    context.drawImage(image, 0, 0, sampleSize, sampleSize);
    let pixels;
    try {
      pixels = context.getImageData(0, 0, sampleSize, sampleSize).data;
    } catch {
      throw new MatchRoomColourError('This browser could not analyse that photograph.', 'canvas');
    }
    const rgbs = extractDominantRgbAverages(pixels);
    const classified = classifyRgbColours(rgbs);
    keepPreview = true;
    return {
      ...classified,
      source: 'photo',
      previewUrl: objectUrl,
      sampleSize,
    };
  } catch (error) {
    if (error instanceof MatchRoomColourError) {
      throw error;
    }
    throw new MatchRoomColourError('Could not read that image. Try another photograph.', 'undecodable');
  } finally {
    if (!keepPreview) {
      revokeQuietly(revokeObjectUrl, objectUrl);
    }
  }
}

export function createMatchRoomColourSession(options = {}) {
  const {
    detectFromFile = detectColoursFromFile,
    detectFromHex = detectColoursFromHex,
    revokeObjectUrl = defaultRevokeObjectUrl,
  } = options;

  const listeners = new Set();
  let generation = 0;
  const state = {
    loading: false,
    error: '',
    previewUrl: null,
    photoResult: null,
    hex: MATCH_ROOM_DEFAULT_HEX,
    manualResult: detectFromHex(MATCH_ROOM_DEFAULT_HEX),
    manualError: '',
    activeSource: 'manual',
  };

  function snapshot() {
    return {
      loading: state.loading,
      error: state.error,
      previewUrl: state.previewUrl,
      photoResult: state.photoResult,
      hex: state.hex,
      manualResult: state.manualResult,
      manualError: state.manualError,
      activeSource: state.activeSource,
    };
  }

  function emit() {
    const next = snapshot();
    listeners.forEach((listener) => listener(next));
  }

  function revokePreview() {
    revokeQuietly(revokeObjectUrl, state.previewUrl);
    state.previewUrl = null;
  }

  return {
    getState: snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async selectPhoto(file) {
      const token = ++generation;
      state.loading = true;
      state.error = '';
      emit();
      try {
        const result = await detectFromFile(file);
        if (token !== generation) {
          revokeQuietly(revokeObjectUrl, result.previewUrl);
          return snapshot();
        }
        revokePreview();
        state.previewUrl = result.previewUrl || null;
        state.photoResult = result;
        state.activeSource = 'photo';
        state.loading = false;
        state.error = '';
        emit();
        return snapshot();
      } catch (error) {
        if (token !== generation) {
          return snapshot();
        }
        state.loading = false;
        state.error = error instanceof Error ? error.message : 'Could not read that image. Try another photograph.';
        emit();
        return snapshot();
      }
    },
    setManualHex(value) {
      state.hex = value;
      try {
        state.manualResult = detectFromHex(value);
        state.activeSource = 'manual';
        state.manualError = '';
        emit();
      } catch (error) {
        state.manualResult = null;
        state.manualError = error instanceof Error ? error.message : 'Choose a valid wall colour.';
        emit();
      }
      return snapshot();
    },
    removePhoto() {
      generation += 1;
      revokePreview();
      state.photoResult = null;
      state.activeSource = 'manual';
      state.loading = false;
      state.error = '';
      emit();
      return snapshot();
    },
    dispose() {
      generation += 1;
      revokePreview();
      listeners.clear();
    },
  };
}
