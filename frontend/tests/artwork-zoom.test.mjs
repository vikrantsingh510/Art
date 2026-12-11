import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { swipeDirection } from '../lib/artwork-gallery.js';
import {
  LENS_SIZE,
  LENS_ZOOM,
  MAGNIFIER_BLOCKING_SELECTORS,
  MAGNIFIER_HOVER_QUERY,
  ZOOM_IN_FACTOR,
  ZOOM_MAX,
  ZOOM_MIN,
  ZOOM_OUT_FACTOR,
  WHEEL_ZOOM_IN,
  WHEEL_ZOOM_OUT,
  canHoverMagnifier,
  clampZoom,
  containedImageRect,
  createLightboxGesture,
  createZoomState,
  gesturePointerDown,
  gesturePointerMove,
  gesturePointerUp,
  isHoverPointer,
  isMagnifierBlocked,
  magnifierPlacement,
  panZoom,
  requestOriginalImage,
  resetLightboxGesture,
  sanitizeZoomState,
  wheelZoomFactor,
  zoomAt,
  zoomToAt,
  zoomTransformStyle,
} from '../lib/artwork-zoom.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

function viewport(width = 400, height = 500) {
  return { left: 10, top: 20, width, height };
}

function pointUnderCursor(state, clientX, clientY, box) {
  const current = sanitizeZoomState(state);
  return {
    x: (clientX - box.left - current.x) / current.z,
    y: (clientY - box.top - current.y) / current.z,
  };
}

test('zoom never goes below 1x or above 8x', () => {
  assert.equal(ZOOM_MIN, 1);
  assert.equal(ZOOM_MAX, 8);
  assert.equal(clampZoom(0), 1);
  assert.equal(clampZoom(-4), 1);
  assert.equal(clampZoom(Number.NaN), 1);
  assert.equal(clampZoom(12), 8);
  assert.equal(zoomAt(createZoomState(), 0.5, 100, 100, viewport()).z, 1);
  assert.equal(zoomAt(createZoomState(), 20, 100, 100, viewport()).z, 8);
});

test('zooming around a point preserves its relative position', () => {
  const box = viewport();
  const clientX = 90;
  const clientY = 140;
  const start = createZoomState();
  const before = pointUnderCursor(start, clientX, clientY, box);
  const zoomed = zoomAt(start, 2, clientX, clientY, box);
  const after = pointUnderCursor(zoomed, clientX, clientY, box);
  assert.equal(zoomed.z, 2);
  assert.ok(Math.abs(before.x - after.x) < 1e-9);
  assert.ok(Math.abs(before.y - after.y) < 1e-9);
});

test('fit and returning to 1x reset pan', () => {
  const box = viewport();
  const zoomed = zoomAt(createZoomState(), 4, 120, 180, box);
  assert.ok(zoomed.z > 1);
  assert.ok(zoomed.x !== 0 || zoomed.y !== 0);
  const fitted = sanitizeZoomState({ z: 1, x: zoomed.x, y: zoomed.y });
  assert.deepEqual(fitted, createZoomState());
  const zoomedOut = zoomAt(zoomed, 0.1, 120, 180, box);
  assert.deepEqual(zoomedOut, createZoomState());
});

test('wheel zoom uses the prototype factors', () => {
  assert.equal(wheelZoomFactor(-1), WHEEL_ZOOM_IN);
  assert.equal(wheelZoomFactor(1), WHEEL_ZOOM_OUT);
  assert.equal(WHEEL_ZOOM_IN, 1.15);
  assert.equal(WHEEL_ZOOM_OUT, 0.87);
  assert.equal(ZOOM_IN_FACTOR, 1.6);
  assert.equal(ZOOM_OUT_FACTOR, 0.625);
  const next = zoomAt(createZoomState(), wheelZoomFactor(-40), 80, 90, viewport());
  assert.equal(next.z, 1.15);
});

test('pinch zoom respects the 1x to 8x clamp', () => {
  const box = viewport();
  const start = zoomToAt(createZoomState(), 2, 100, 120, box);
  const over = zoomToAt(start, 80, 100, 120, box);
  const under = zoomToAt(start, 0.01, 100, 120, box);
  assert.equal(over.z, 8);
  assert.equal(under.z, 1);
  assert.equal(under.x, 0);
  assert.equal(under.y, 0);
});

test('pan works only above 1x', () => {
  assert.deepEqual(panZoom(createZoomState(), 40, -20), createZoomState());
  const zoomed = sanitizeZoomState({ z: 3, x: 10, y: 12 });
  assert.deepEqual(panZoom(zoomed, 5, -4), { z: 3, x: 15, y: 8 });
});

test('lightbox swipe still changes images at 1x and pan does not', () => {
  const session = createLightboxGesture();
  gesturePointerDown(session, { id: 1, x: 200, y: 80 }, createZoomState());
  const ended = gesturePointerUp(session, 1);
  assert.equal(ended.type, 'end');
  assert.equal(ended.pinched, false);
  assert.equal(swipeDirection(140 - ended.swipeOriginX), 'next');

  const zoomedSession = createLightboxGesture();
  const zoomed = sanitizeZoomState({ z: 3, x: 0, y: 0 });
  gesturePointerDown(zoomedSession, { id: 2, x: 200, y: 80 }, zoomed);
  const move = gesturePointerMove(
    zoomedSession,
    { id: 2, x: 140, y: 90 },
    zoomed,
    viewport(),
  );
  assert.equal(move.type, 'pan');
  assert.equal(move.state.z, 3);
  const zoomedEnd = gesturePointerUp(zoomedSession, 2);
  assert.equal(zoomedEnd.type, 'end');
});

test('pinch never reports a swipe and pointer cancellation clears gesture state', () => {
  const session = createLightboxGesture();
  const start = createZoomState();
  gesturePointerDown(session, { id: 1, x: 100, y: 100 }, start);
  gesturePointerDown(session, { id: 2, x: 180, y: 100 }, start);
  assert.equal(session.pinched, true);
  assert.equal(session.swipeOriginX, null);
  const pinch = gesturePointerMove(
    session,
    { id: 2, x: 260, y: 100 },
    start,
    viewport(),
  );
  assert.equal(pinch.type, 'pinch');
  assert.ok(pinch.state.z > 1);
  gesturePointerUp(session, 1);
  const ended = gesturePointerUp(session, 2);
  assert.equal(ended.pinched, true);

  const cancelled = createLightboxGesture();
  gesturePointerDown(cancelled, { id: 9, x: 10, y: 10 }, start);
  const afterCancel = gesturePointerUp(cancelled, 9);
  resetLightboxGesture(cancelled);
  assert.equal(cancelled.pointers.size, 0);
  assert.equal(cancelled.pinch, null);
  assert.equal(cancelled.drag, null);
  assert.equal(cancelled.pinched, false);
  assert.equal(afterCancel.type, 'end');
});

test('lens placement uses artwork image bounds and hides outside them', () => {
  const stageRect = { left: 0, top: 0 };
  const imageRect = {
    left: 40,
    top: 60,
    width: 200,
    height: 250,
    right: 240,
    bottom: 310,
  };
  assert.equal(magnifierPlacement({
    clientX: 10,
    clientY: 70,
    stageRect,
    imageRect,
  }), null);
  const inside = magnifierPlacement({
    clientX: 140,
    clientY: 160,
    stageRect,
    imageRect,
  });
  assert.equal(inside.left, 140 - LENS_SIZE / 2);
  assert.equal(inside.top, 160 - LENS_SIZE / 2);
  assert.equal(inside.innerWidth, 200 * LENS_ZOOM);
  assert.equal(inside.innerHeight, 250 * LENS_ZOOM);
});

test('lens hover capability and overlay blockers', () => {
  assert.equal(canHoverMagnifier(() => ({ matches: false })), false);
  assert.equal(canHoverMagnifier(() => ({ matches: true })), true);
  assert.equal(canHoverMagnifier(), false);
  assert.equal(isHoverPointer({ pointerType: 'touch' }), false);
  assert.equal(isHoverPointer({ pointerType: 'mouse' }), true);
  assert.equal(isMagnifierBlocked({
    querySelector: (selector) => (selector === '.tiltzone' ? {} : null),
  }), true);
  assert.equal(isMagnifierBlocked({
    querySelector: (selector) => (selector.includes('Preview in a room photo') ? {} : null),
  }), true);
  assert.equal(isMagnifierBlocked({
    querySelector: (selector) => (selector.startsWith('.gl ') ? {} : null),
  }), true);
  assert.equal(isMagnifierBlocked({ querySelector: () => null }), false);
  assert.ok(MAGNIFIER_BLOCKING_SELECTORS.includes('.hands'));
  assert.ok(MAGNIFIER_BLOCKING_SELECTORS.includes('.raking-light-stage'));
  assert.equal(isMagnifierBlocked({
    querySelector: (selector) => (selector === '.raking-light-stage' ? {} : null),
  }), true);
  assert.equal(MAGNIFIER_HOVER_QUERY, '(hover: hover)');
});

test('contained image rect uses object-contain painting bounds', () => {
  const element = {
    naturalWidth: 100,
    naturalHeight: 200,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 200, height: 200 }),
  };
  const rect = containedImageRect(element);
  assert.equal(rect.width, 100);
  assert.equal(rect.height, 200);
  assert.equal(rect.left, 50);
  assert.equal(rect.top, 0);
});

test('original image requests resolve on load and fail closed', async () => {
  class FakeImage {
    set src(value) {
      this._src = value;
      if (String(value).includes('fail')) {
        this.onerror?.();
      } else {
        this.onload?.();
      }
    }
  }
  assert.equal(await requestOriginalImage('https://example.test/art.jpg', { ImageImpl: FakeImage }), 'https://example.test/art.jpg');
  assert.equal(await requestOriginalImage('https://example.test/fail.jpg', { ImageImpl: FakeImage }), null);
  assert.equal(await requestOriginalImage(''), null);
});

test('transform origin stays at 0 0', () => {
  const style = zoomTransformStyle({ z: 2, x: 12, y: -8 });
  assert.equal(style.transformOrigin, '0 0');
  assert.equal(style.transform, 'translate(12px, -8px) scale(2)');
});

test('gallery lightbox zoom is isolated from planner, gallery, AR and Guided Look', () => {
  const gallery = read('components/artwork-gallery.js');
  const zoom = read('components/artwork-lightbox-zoom.js');
  const magnifier = read('components/artwork-magnifier.js');
  const image = read('components/artwork-image.js');
  const css = read('app/globals.css');
  const hook = read('lib/use-artwork-original.js');

  assert.match(gallery, /ArtworkLightboxZoom/);
  assert.doesNotMatch(gallery, /focusPercent/);
  assert.match(gallery, /ArtworkMagnifier/);
  assert.match(gallery, /createPortal/);
  assert.match(gallery, /event\.key === 'Escape'/);
  assert.match(gallery, /event\.key === 'ArrowRight'/);
  assert.match(gallery, /swipeDirection/);
  assert.match(gallery, /enabled=\{!lightbox\}/);
  assert.doesNotMatch(gallery, /hover=\{false\}/);
  assert.doesNotMatch(gallery, /#ws|#g3d|#lbIn/);
  assert.doesNotMatch(zoom, /#ws|#g3d|virtual-gallery|gallery-wall-planner|GuidedLook|ArViewer/);
  assert.match(zoom, /\{ passive: false \}/);
  assert.match(zoom, /data-artwork-zoom-surface/);
  assert.match(zoom, /aria-label="Zoom in"/);
  assert.match(zoom, /aria-label="Zoom out"/);
  assert.match(zoom, /aria-label="Fit"/);
  assert.match(zoom, /removeEventListener\('wheel'/);
  assert.match(zoom, /removeEventListener\('pointermove'/);
  assert.match(zoom, /removeEventListener\('pointercancel'/);
  assert.match(magnifier, /MAGNIFIER_HOVER_QUERY/);
  assert.match(magnifier, /isMagnifierBlocked/);
  assert.match(magnifier, /isHoverPointer/);
  assert.match(hook, /if \(!url\)/);
  assert.match(hook, /requestOriginalImage/);
  assert.match(image, /artworkStorefrontImageUrl/);
  assert.doesNotMatch(image, /artworkOriginalImageUrl/);
  assert.match(css, /\.artwork-lens \{[\s\S]*width:\s*200px/);
  assert.match(css, /\.artwork-lightbox-zoom \{[\s\S]*touch-action:\s*none/);
  assert.match(css, /\.artwork-lightbox-zoom-controls \{[\s\S]*flex-shrink:\s*0/);
  assert.doesNotMatch(gallery, /bg-charcoal\/80/);
});
