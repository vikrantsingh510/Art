export const MASTERPIECE_MIN_REGION = 0.04;
export const MASTERPIECE_MAX_STEPS = 12;
export const MASTERPIECE_FULL_REGION = Object.freeze({
  x: 0,
  y: 0,
  width: 1,
  height: 1,
});

function asNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : Number.NaN;
}

export function roundMasterpieceCoord(value) {
  return Math.round(asNumber(value) * 1_000_000) / 1_000_000;
}

export function parseMasterpieceRegion(region) {
  if (!region || typeof region !== 'object') {
    return null;
  }
  const x = roundMasterpieceCoord(region.x);
  const y = roundMasterpieceCoord(region.y);
  const width = roundMasterpieceCoord(region.width);
  const height = roundMasterpieceCoord(region.height);
  if (![x, y, width, height].every(Number.isFinite)) {
    return null;
  }
  return { x, y, width, height };
}

export function masterpieceRegionError(region) {
  const next = parseMasterpieceRegion(region);
  if (!next) {
    return 'A rectangular region on the artwork is required.';
  }
  if (next.width <= 0 || next.height <= 0) {
    return 'Region width and height must be greater than zero.';
  }
  if (next.width < MASTERPIECE_MIN_REGION || next.height < MASTERPIECE_MIN_REGION) {
    return `Region must be at least ${MASTERPIECE_MIN_REGION * 100}% of the artwork on each side.`;
  }
  if (next.x < 0 || next.y < 0 || next.x > 1 || next.y > 1) {
    return 'Region must stay inside the artwork.';
  }
  if (next.width > 1 || next.height > 1) {
    return 'Region cannot exceed the artwork.';
  }
  if (next.x + next.width > 1.000001 || next.y + next.height > 1.000001) {
    return 'Region must stay inside the artwork.';
  }
  return null;
}

export function isValidMasterpieceRegion(region) {
  return masterpieceRegionError(region) === null;
}

/**
 * Painted bounds of an object-fit:contain image inside its box, including
 * letterboxing. Coordinates are in the same space as the box origin.
 */
export function containPaintedRect({
  boxLeft = 0,
  boxTop = 0,
  boxWidth,
  boxHeight,
  naturalWidth,
  naturalHeight,
} = {}) {
  const width = asNumber(boxWidth);
  const height = asNumber(boxHeight);
  if (!(width > 0) || !(height > 0)) {
    return null;
  }
  const natW = asNumber(naturalWidth);
  const natH = asNumber(naturalHeight);
  if (!(natW > 0) || !(natH > 0)) {
    return {
      left: boxLeft,
      top: boxTop,
      width,
      height,
      right: boxLeft + width,
      bottom: boxTop + height,
    };
  }
  const scale = Math.min(width / natW, height / natH);
  const drawnWidth = natW * scale;
  const drawnHeight = natH * scale;
  const left = boxLeft + (width - drawnWidth) / 2;
  const top = boxTop + (height - drawnHeight) / 2;
  return {
    left,
    top,
    width: drawnWidth,
    height: drawnHeight,
    right: left + drawnWidth,
    bottom: top + drawnHeight,
  };
}

export function clientPointToNormalized(point, painted) {
  if (!point || !painted || !(painted.width > 0) || !(painted.height > 0)) {
    return null;
  }
  return {
    x: (asNumber(point.x) - painted.left) / painted.width,
    y: (asNumber(point.y) - painted.top) / painted.height,
  };
}

export function normalizedToOverlayPercent(region) {
  const next = parseMasterpieceRegion(region);
  if (!next) {
    return null;
  }
  return {
    left: `${next.x * 100}%`,
    top: `${next.y * 100}%`,
    width: `${next.width * 100}%`,
    height: `${next.height * 100}%`,
  };
}

export function regionFromDrag(start, end) {
  if (!start || !end) {
    return null;
  }
  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  return {
    x,
    y,
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

/**
 * Keep a live drag inside the image. Does not expand a too-small region.
 */
export function constrainRegionToImage(region) {
  const next = parseMasterpieceRegion(region);
  if (!next) {
    return null;
  }
  let { x, y, width, height } = next;
  width = Math.max(0, Math.min(1, width));
  height = Math.max(0, Math.min(1, height));
  x = Math.min(Math.max(0, x), 1 - width);
  y = Math.min(Math.max(0, y), 1 - height);
  return {
    x: roundMasterpieceCoord(x),
    y: roundMasterpieceCoord(y),
    width: roundMasterpieceCoord(width),
    height: roundMasterpieceCoord(height),
  };
}

export function moveMasterpieceRegion(region, dx, dy) {
  const next = parseMasterpieceRegion(region);
  if (!next) {
    return null;
  }
  return constrainRegionToImage({
    ...next,
    x: next.x + asNumber(dx),
    y: next.y + asNumber(dy),
  });
}

export function resizeMasterpieceRegion(region, handle, dx, dy) {
  const next = parseMasterpieceRegion(region);
  if (!next) {
    return null;
  }
  let { x, y, width, height } = next;
  const deltaX = asNumber(dx) || 0;
  const deltaY = asNumber(dy) || 0;
  const kind = String(handle || '');

  if (kind.includes('w')) {
    const nextX = x + deltaX;
    width += x - nextX;
    x = nextX;
  } else if (kind.includes('e')) {
    width += deltaX;
  }

  if (kind.includes('n')) {
    const nextY = y + deltaY;
    height += y - nextY;
    y = nextY;
  } else if (kind.includes('s')) {
    height += deltaY;
  }

  return constrainRegionToImage({ x, y, width, height });
}

export function masterpieceEase(t) {
  const k = Math.min(1, Math.max(0, asNumber(t) || 0));
  return k < 0.5 ? 2 * k * k : 1 - ((-2 * k + 2) ** 2) / 2;
}

export function lerpMasterpieceRegion(from, to, t, { reducedMotion = false } = {}) {
  const start = parseMasterpieceRegion(from) || { ...MASTERPIECE_FULL_REGION };
  const end = parseMasterpieceRegion(to) || { ...MASTERPIECE_FULL_REGION };
  const raw = asNumber(t);
  const k = Number.isFinite(raw) ? Math.min(1, Math.max(0, raw)) : 0;
  const e = reducedMotion ? (k >= 1 ? 1 : 0) : masterpieceEase(k);
  return {
    x: roundMasterpieceCoord(start.x + (end.x - start.x) * e),
    y: roundMasterpieceCoord(start.y + (end.y - start.y) * e),
    width: roundMasterpieceCoord(start.width + (end.width - start.width) * e),
    height: roundMasterpieceCoord(start.height + (end.height - start.height) * e),
  };
}

/**
 * Uniform scale so the larger region side fills the frame. The painting is
 * never stretched; the selected region stays fully visible.
 */
export function masterpieceRegionToTransform(region) {
  const next = parseMasterpieceRegion(region) || { ...MASTERPIECE_FULL_REGION };
  const span = Math.max(next.width, next.height);
  const scale = span > 0 ? 1 / span : 1;
  return {
    scale: Number.isFinite(scale) && scale > 0 ? scale : 1,
    originX: next.x + next.width / 2,
    originY: next.y + next.height / 2,
  };
}

export function masterpieceTransformStyle(region) {
  const { scale, originX, originY } = masterpieceRegionToTransform(region);
  return {
    transform: `scale(${scale})`,
    transformOrigin: `${originX * 100}% ${originY * 100}%`,
  };
}

export function masterpieceScrollProgress({
  sectionTop,
  sectionHeight,
  viewportHeight,
  stepCount,
} = {}) {
  const count = Math.max(1, Number(stepCount) || 1);
  const tot = Math.max(1, asNumber(sectionHeight) - asNumber(viewportHeight) * 0.85);
  const pr = Math.min(1, Math.max(0, -asNumber(sectionTop) / tot));
  return pr * Math.max(0, count - 1);
}

export function masterpieceActiveIndex(progress, stepCount) {
  const count = Math.max(1, Number(stepCount) || 1);
  const value = asNumber(progress);
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(count - 1, Math.max(0, Math.round(value)));
}

export function masterpieceSectionHeightVh(stepCount) {
  return Math.max(1, Number(stepCount) || 1) * 85;
}

export const MASTERPIECE_RESIZE_HANDLES = ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'];
