export const ZOOM_MIN = 1;
export const ZOOM_MAX = 8;
export const ZOOM_IN_FACTOR = 1.6;
export const ZOOM_OUT_FACTOR = 0.625;
export const WHEEL_ZOOM_IN = 1.15;
export const WHEEL_ZOOM_OUT = 0.87;
export const LENS_SIZE = 200;
export const LENS_ZOOM = 2.8;

export const MAGNIFIER_HOVER_QUERY = '(hover: hover)';

export const MAGNIFIER_BLOCKING_SELECTORS = [
  '.gl [role="dialog"][aria-modal="true"]',
  '[aria-label="Preview in a room photo"][aria-modal="true"]',
  '.tiltzone',
  '.hands',
  '.raking-light-stage',
];

export function createZoomState() {
  return { z: ZOOM_MIN, x: 0, y: 0 };
}

export function clampZoom(value) {
  const zoom = Number(value);
  if (!Number.isFinite(zoom)) {
    return ZOOM_MIN;
  }
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
}

export function sanitizeZoomState(state) {
  const z = clampZoom(state?.z);
  const x = Number.isFinite(Number(state?.x)) ? Number(state.x) : 0;
  const y = Number.isFinite(Number(state?.y)) ? Number(state.y) : 0;
  if (z <= ZOOM_MIN) {
    return createZoomState();
  }
  return { z, x, y };
}

export function zoomTransformStyle(state) {
  const current = sanitizeZoomState(state);
  return {
    transform: `translate(${current.x}px, ${current.y}px) scale(${current.z})`,
    transformOrigin: '0 0',
  };
}

function viewportPoint(clientX, clientY, viewport) {
  const left = Number(viewport?.left);
  const top = Number(viewport?.top);
  if (!Number.isFinite(left) || !Number.isFinite(top)) {
    return null;
  }
  const x = Number(clientX);
  const y = Number(clientY);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }
  return { px: x - left, py: y - top };
}

export function zoomAt(state, factor, clientX, clientY, viewport) {
  const current = sanitizeZoomState(state);
  const point = viewportPoint(clientX, clientY, viewport);
  const multiplier = Number(factor);
  if (!point || !Number.isFinite(multiplier) || multiplier <= 0) {
    return current;
  }
  const nextZ = clampZoom(current.z * multiplier);
  if (nextZ === current.z) {
    return nextZ <= ZOOM_MIN ? createZoomState() : current;
  }
  const x = point.px - ((point.px - current.x) * nextZ) / current.z;
  const y = point.py - ((point.py - current.y) * nextZ) / current.z;
  return sanitizeZoomState({ z: nextZ, x, y });
}

export function zoomToAt(state, nextZoom, clientX, clientY, viewport) {
  const current = sanitizeZoomState(state);
  const target = clampZoom(nextZoom);
  if (!(current.z > 0)) {
    return current;
  }
  return zoomAt(state, target / current.z, clientX, clientY, viewport);
}

export function wheelZoomFactor(deltaY) {
  const delta = Number(deltaY);
  if (!Number.isFinite(delta)) {
    return 1;
  }
  return delta < 0 ? WHEEL_ZOOM_IN : WHEEL_ZOOM_OUT;
}

export function panZoom(state, dx, dy) {
  const current = sanitizeZoomState(state);
  if (current.z <= ZOOM_MIN) {
    return current;
  }
  const x = Number(dx);
  const y = Number(dy);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return current;
  }
  return sanitizeZoomState({
    z: current.z,
    x: current.x + x,
    y: current.y + y,
  });
}

export function pointerDistance(a, b) {
  if (!a || !b) {
    return 0;
  }
  const dx = Number(a.x) - Number(b.x);
  const dy = Number(a.y) - Number(b.y);
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
    return 0;
  }
  return Math.hypot(dx, dy);
}

export function pointerMidpoint(a, b) {
  if (!a || !b) {
    return null;
  }
  const x = (Number(a.x) + Number(b.x)) / 2;
  const y = (Number(a.y) + Number(b.y)) / 2;
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }
  return { x, y };
}

export function createLightboxGesture() {
  return {
    pointers: new Map(),
    pinch: null,
    drag: null,
    swipeOriginX: null,
    pinched: false,
  };
}

export function resetLightboxGesture(session) {
  if (!session) {
    return createLightboxGesture();
  }
  session.pointers.clear();
  session.pinch = null;
  session.drag = null;
  session.swipeOriginX = null;
  session.pinched = false;
  return session;
}

function pointerList(session) {
  return [...session.pointers.values()];
}

export function gesturePointerDown(session, pointer, zoomState) {
  const x = Number(pointer?.x);
  const y = Number(pointer?.y);
  const id = pointer?.id;
  if (!session || id == null || !Number.isFinite(x) || !Number.isFinite(y)) {
    return { type: 'ignore', state: sanitizeZoomState(zoomState) };
  }
  session.pointers.set(id, { x, y });
  const points = pointerList(session);
  const current = sanitizeZoomState(zoomState);
  if (points.length >= 2) {
    session.pinched = true;
    session.drag = null;
    session.swipeOriginX = null;
    session.pinch = {
      startDistance: pointerDistance(points[0], points[1]),
      startZoom: current.z,
    };
    return { type: 'pinch-start', state: current };
  }
  session.drag = {
    x,
    y,
    originX: current.x,
    originY: current.y,
  };
  session.swipeOriginX = current.z <= ZOOM_MIN ? x : null;
  return { type: 'down', state: current };
}

export function gesturePointerMove(session, pointer, zoomState, viewport) {
  const current = sanitizeZoomState(zoomState);
  const id = pointer?.id;
  const x = Number(pointer?.x);
  const y = Number(pointer?.y);
  if (!session || id == null || !session.pointers.has(id) || !Number.isFinite(x) || !Number.isFinite(y)) {
    return { type: 'ignore', state: current };
  }
  session.pointers.set(id, { x, y });
  const points = pointerList(session);
  if (session.pinch && points.length >= 2) {
    const distance = pointerDistance(points[0], points[1]);
    const startDistance = Number(session.pinch.startDistance);
    if (!(startDistance > 0) || !Number.isFinite(distance)) {
      return { type: 'pinch', state: current };
    }
    const midpoint = pointerMidpoint(points[0], points[1]);
    if (!midpoint) {
      return { type: 'pinch', state: current };
    }
    const next = zoomToAt(
      current,
      session.pinch.startZoom * (distance / startDistance),
      midpoint.x,
      midpoint.y,
      viewport,
    );
    return { type: 'pinch', state: next };
  }
  if (session.drag && current.z > ZOOM_MIN && points.length === 1) {
    const next = sanitizeZoomState({
      z: current.z,
      x: session.drag.originX + (x - session.drag.x),
      y: session.drag.originY + (y - session.drag.y),
    });
    return { type: 'pan', state: next };
  }
  return { type: 'move', state: current };
}

export function gesturePointerUp(session, pointerId) {
  if (!session) {
    return { type: 'end', pinched: false, swipeOriginX: null };
  }
  session.pointers.delete(pointerId);
  if (session.pointers.size < 2) {
    session.pinch = null;
  }
  if (session.pointers.size === 0) {
    const pinched = session.pinched;
    const swipeOriginX = session.swipeOriginX;
    session.drag = null;
    session.swipeOriginX = null;
    session.pinched = false;
    return { type: 'end', pinched, swipeOriginX };
  }
  session.drag = null;
  return { type: 'up', pinched: session.pinched, swipeOriginX: null };
}

export function containedImageRect(element) {
  if (!element || typeof element.getBoundingClientRect !== 'function') {
    return null;
  }
  const rect = element.getBoundingClientRect();
  const width = Number(rect.width);
  const height = Number(rect.height);
  if (!(width > 0) || !(height > 0)) {
    return null;
  }
  const naturalWidth = Number(element.naturalWidth);
  const naturalHeight = Number(element.naturalHeight);
  if (!(naturalWidth > 0) || !(naturalHeight > 0)) {
    return {
      left: rect.left,
      top: rect.top,
      width,
      height,
      right: rect.left + width,
      bottom: rect.top + height,
    };
  }
  const scale = Math.min(width / naturalWidth, height / naturalHeight);
  const drawnWidth = naturalWidth * scale;
  const drawnHeight = naturalHeight * scale;
  const left = rect.left + (width - drawnWidth) / 2;
  const top = rect.top + (height - drawnHeight) / 2;
  return {
    left,
    top,
    width: drawnWidth,
    height: drawnHeight,
    right: left + drawnWidth,
    bottom: top + drawnHeight,
  };
}

export function magnifierPlacement({
  clientX,
  clientY,
  stageRect,
  imageRect,
  lensSize = LENS_SIZE,
  zoom = LENS_ZOOM,
} = {}) {
  const x = Number(clientX);
  const y = Number(clientY);
  const size = Number(lensSize);
  const factor = Number(zoom);
  if (!stageRect || !imageRect || !Number.isFinite(x) || !Number.isFinite(y) || !(size > 0) || !(factor > 0)) {
    return null;
  }
  if (x < imageRect.left || x > imageRect.right || y < imageRect.top || y > imageRect.bottom) {
    return null;
  }
  return {
    left: x - stageRect.left - size / 2,
    top: y - stageRect.top - size / 2,
    innerWidth: imageRect.width * factor,
    innerHeight: imageRect.height * factor,
    innerLeft: size / 2 - (x - imageRect.left) * factor,
    innerTop: size / 2 - (y - imageRect.top) * factor,
  };
}

export function canHoverMagnifier(matchMediaImpl = globalThis.matchMedia) {
  if (typeof matchMediaImpl !== 'function') {
    return false;
  }
  try {
    return Boolean(matchMediaImpl(MAGNIFIER_HOVER_QUERY)?.matches);
  } catch {
    return false;
  }
}

export function isHoverPointer(event) {
  const type = event?.pointerType;
  return type !== 'touch';
}

export function isMagnifierBlocked(root = globalThis.document) {
  if (!root?.querySelector) {
    return false;
  }
  return MAGNIFIER_BLOCKING_SELECTORS.some((selector) => Boolean(root.querySelector(selector)));
}

export function requestOriginalImage(url, { ImageImpl = globalThis.Image } = {}) {
  return new Promise((resolve) => {
    if (!url || typeof ImageImpl !== 'function') {
      resolve(null);
      return;
    }
    const image = new ImageImpl();
    image.onload = () => resolve(url);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}
