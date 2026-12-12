import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'url';
import test from 'node:test';
import {
  RAKING_LIGHT_ANGLES,
  RAKING_LIGHT_COPY,
  RAKING_LIGHT_POSITION_HINTS,
  RAKING_LIGHT_POSITION_LABELS,
  RAKING_LIGHT_VIEWING_HREF,
  adjacentRakingLightAngles,
  adminRakingLightSlots,
  buildRakingLightStoragePath,
  completeRakingLight,
  rakingLightAlt,
  rakingLightAngleAtIndex,
  rakingLightIndexForAngle,
  rakingLightSliderIndex,
  rakingLightVisibleAngles,
  rakingLayerOpacities,
  rakingPositionFromClientX,
  rakingPositionFromGamma,
  snapRakingPosition,
} from '../lib/raking-light.js';
import { MAGNIFIER_BLOCKING_SELECTORS } from '../lib/artwork-zoom.js';
import { orderedGalleryImages } from '../lib/artwork-gallery.js';
import {
  BUY_WITH_CONFIDENCE_FEATURES,
  liveBuyWithConfidenceFeatures,
  rakingLightHomepageHref,
} from '../lib/homepage-buy-with-confidence.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

const artworkId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function completeArtwork() {
  return {
    id: artworkId,
    title: 'Lotus Pond',
    rakingLight: {
      enabled: true,
      available: true,
      images: {
        left: { id: 'l', lightingAngle: 'left', storagePath: `${artworkId}/raking/left-studio.jpg` },
        center: { id: 'c', lightingAngle: 'center', storagePath: `${artworkId}/raking/center-studio.jpg` },
        right: { id: 'r', lightingAngle: 'right', storagePath: `${artworkId}/raking/right-studio.jpg` },
      },
    },
    images: [{ id: 'gallery', displayOrder: 0, isPrimary: true, storagePath: `${artworkId}/hero.jpg` }],
  };
}

test('complete raking-light sets expose left, centre and right photographs', () => {
  const artwork = completeArtwork();
  const set = completeRakingLight(artwork);
  assert.equal(set.available, true);
  assert.deepEqual(RAKING_LIGHT_ANGLES, ['left', 'center', 'right']);
  assert.equal(rakingLightAngleAtIndex(0), 'left');
  assert.equal(rakingLightAngleAtIndex(1), 'center');
  assert.equal(rakingLightAngleAtIndex(2), 'right');
  assert.equal(rakingLightSliderIndex(-4), 0);
  assert.equal(rakingLightSliderIndex(9), 2);
  assert.equal(rakingLightIndexForAngle('right'), 2);
  assert.deepEqual(adjacentRakingLightAngles('center'), ['left', 'right']);
  assert.deepEqual(adjacentRakingLightAngles('left'), ['center']);
  assert.deepEqual(rakingLightVisibleAngles('left'), ['left', 'center']);
  assert.match(rakingLightAlt(artwork, 'left'), /left/);
});

test('more than ten artworks can each expose a complete raking-light set', () => {
  const lots = Array.from({ length: 11 }, (_, index) => {
    const id = `bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb${String(index).padStart(2, '0')}`;
    return completeRakingLight({
      id,
      rakingLight: {
        enabled: true,
        available: true,
        images: {
          left: { storagePath: `${id}/raking/left-studio.jpg` },
          center: { storagePath: `${id}/raking/center-studio.jpg` },
          right: { storagePath: `${id}/raking/right-studio.jpg` },
        },
      },
    });
  });
  assert.equal(lots.length, 11);
  assert.equal(lots.every((payload) => payload?.available === true), true);
});

test('incomplete, missing, disabled and URL-based raking-light sets stay hidden', () => {
  assert.equal(completeRakingLight({}), null);
  assert.equal(completeRakingLight({ rakingLight: { available: false, images: {} } }), null);
  assert.equal(completeRakingLight({
    rakingLight: {
      enabled: true,
      available: true,
      images: {
        left: { storagePath: `${artworkId}/raking/left-studio.jpg` },
        center: { storagePath: `${artworkId}/raking/center-studio.jpg` },
      },
    },
  }), null);
  assert.equal(completeRakingLight({
    rakingLight: {
      enabled: false,
      available: true,
      images: {
        left: { storagePath: `${artworkId}/raking/left-studio.jpg` },
        center: { storagePath: `${artworkId}/raking/center-studio.jpg` },
        right: { storagePath: `${artworkId}/raking/right-studio.jpg` },
      },
    },
  }), null);
  assert.equal(completeRakingLight({
    rakingLight: {
      available: true,
      images: {
        left: { storagePath: `${artworkId}/raking/left-studio.jpg` },
        center: { storagePath: `${artworkId}/raking/center-studio.jpg` },
        right: { storagePath: `${artworkId}/raking/right-studio.jpg` },
      },
    },
  }), null);
  assert.equal(completeRakingLight({
    rakingLight: {
      enabled: true,
      available: true,
      images: {
        left: { storagePath: 'https://cdn.example/left.jpg' },
        center: { storagePath: `${artworkId}/raking/center-studio.jpg` },
        right: { storagePath: `${artworkId}/raking/right-studio.jpg` },
      },
    },
  }), null);
  const slots = adminRakingLightSlots({
    rakingLight: {
      enabled: false,
      available: false,
      images: { left: { storagePath: `${artworkId}/raking/left-studio.jpg` } },
    },
  });
  assert.equal(slots.enabled, false);
  assert.equal(slots.available, false);
  assert.equal('remainingPilotSlots' in slots, false);
  assert.equal('completeSetCount' in slots, false);
  assert.equal(slots.images.center, null);
  assert.equal(RAKING_LIGHT_POSITION_HINTS.left.includes('left'), true);
});

test('raking-light photographs are not mixed into the catalogue gallery', () => {
  const artwork = completeArtwork();
  assert.deepEqual(orderedGalleryImages(artwork).map((image) => image.id), ['gallery']);
  assert.match(buildRakingLightStoragePath(artworkId, 'left', 'Left Light.jpg'), new RegExp(`${artworkId}/raking/left-`));
});

test('PDP inspector uses a labelled slider and honest photographed copy', () => {
  const inspector = read('components/artwork-raking-light.js');
  const page = read('app/(gallery)/artwork/[id]/page.js');
  const css = read('app/globals.css');
  const manager = read('components/artwork-raking-light-manager.js');
  const editPage = read('app/admin/artworks/[id]/edit/page.js');

  assert.match(page, /ArtworkRakingLight/);
  assert.match(page, /ArtworkGallery/);
  assert.match(page, /ArtworkArPanel/);
  assert.match(page, /AddToCartButton/);
  assert.match(inspector, /type="range"/);
  assert.match(inspector, /min="0"/);
  assert.match(inspector, /max="2"/);
  assert.match(inspector, /onInput/);
  assert.match(inspector, /onKeyDown/);
  assert.match(inspector, /onPointerDown/);
  assert.match(inspector, /onPointerMove/);
  assert.match(inspector, /ArrowLeft/);
  assert.match(css, /touch-action:\s*manipulation/);
  assert.match(inspector, /RAKING_LIGHT_COPY\.exit/);
  assert.match(inspector, /ArtworkImage/);
  assert.match(inspector, /hover=\{false\}/);
  assert.match(inspector, /onError/);
  assert.match(inspector, /prefers-reduced-motion|raking-light-layer/);
  assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*\.raking-light-layer/);
  assert.match(inspector, /DeviceOrientationEvent\.requestPermission/);
  assert.match(inspector, /data-testid="raking-light-tilt"/);
  assert.doesNotMatch(inspector, /tiltSet|lpToggle|mix-blend|radial-gradient|gyroscope/);
  assert.doesNotMatch(inspector, /scientifically verifies|detects gold|reconstructs/);
  assert.match(RAKING_LIGHT_COPY.disclosure, /does not move a physical lamp/);
  assert.match(RAKING_LIGHT_COPY.disclosure, /verify authenticity/);
  assert.equal(RAKING_LIGHT_POSITION_LABELS.center, 'Centre');
  assert.equal(RAKING_LIGHT_VIEWING_HREF, '/live-studio-viewing');
  assert.match(inspector, /RAKING_LIGHT_VIEWING_HREF/);
  assert.match(manager, /ArtworkRakingLightManager/);
  assert.match(editPage, /ArtworkRakingLightManager/);
  assert.match(manager, /buildRakingLightStoragePath/);
  assert.match(manager, /upsertArtworkRakingImage/);
  assert.match(manager, /updateArtworkRakingLightEnabled/);
  assert.match(manager, /raking-light-enabled-toggle/);
  assert.match(manager, /RAKING_LIGHT_COPY\.adminToggle/);
  assert.match(manager, /enabled \? \(/);
  assert.match(manager, /raking-light-upload-slots/);
  assert.match(manager, /raking-light-set-status/);
  assert.doesNotMatch(manager, /MAX_RAKING_LIGHT_SETS|remainingPilotSlots|adminPilotFull|pilot slots/);
  assert.doesNotMatch(read('lib/raking-light.js'), /Pilot limit|MAX_RAKING_LIGHT_SETS|adminPilotFull/);
  assert.match(manager, /RAKING_LIGHT_POSITION_HINTS/);
  assert.match(manager, /Uploaded/);
  assert.match(inspector, /id="raking-light"/);
  assert.match(inspector, /aria-controls="raking-light"/);
  assert.doesNotMatch(manager, /onToggle[\s\S]{0,400}removeArtworkRakingImage/);
  assert.doesNotMatch(manager, /miniature-0/);
  assert.ok(MAGNIFIER_BLOCKING_SELECTORS.includes('.raking-light-stage'));
});

test('homepage raking-light tile appears when a published artwork has a complete enabled set', () => {
  const tile = BUY_WITH_CONFIDENCE_FEATURES.find((item) => item.id === 'raking-light');
  assert.equal(tile.title, 'Raking light');
  assert.equal(tile.href, undefined);
  assert.match(tile.description, /does not detect gold leaf automatically/);
  const homepage = read('lib/homepage-buy-with-confidence.js');
  const home = read('app/(gallery)/(salon)/page.js');
  assert.doesNotMatch(homepage, /id: RAKING_LIGHT_FEATURE_ID[\s\S]{0,240}href:/);
  assert.equal(liveBuyWithConfidenceFeatures().some((item) => item.id === 'raking-light'), false);
  assert.equal(liveBuyWithConfidenceFeatures({
    rakingLightHomepageVisible: true,
  }).some((item) => item.id === 'raking-light'), false);
  const href = rakingLightHomepageHref(completeArtwork());
  assert.equal(href, `/artwork/${artworkId}#raking-light`);
  assert.equal(rakingLightHomepageHref({ id: artworkId, rakingLight: { available: true } }), null);
  const published = liveBuyWithConfidenceFeatures({
    rakingLightArtworkHref: href,
  }).find((item) => item.id === 'raking-light');
  assert.equal(published.href, href);
  assert.equal(published.cta, 'Try raking light');
  assert.doesNotMatch(home, /rakingLightHomepageVisible/);
  assert.match(home, /rakingLight: 'available'/);
  assert.doesNotMatch(homepage, /reveal relief, brush ridges and real gold leaf/);
  assert.match(read('app/globals.css'), /\.home-confidence-grid\[data-count="5"\]/);
});

test('visible angles preload the selected photograph and its neighbour only', () => {
  assert.deepEqual(rakingLightVisibleAngles('center'), ['center', 'left', 'right']);
  assert.deepEqual(rakingLightVisibleAngles('right'), ['right', 'center']);
});

test('raking light blends captured stills from pointer position and snaps under reduced motion', () => {
  assert.deepEqual(rakingLayerOpacities(0), { left: 1, center: 0, right: 0 });
  assert.deepEqual(rakingLayerOpacities(1), { left: 0, center: 1, right: 0 });
  assert.deepEqual(rakingLayerOpacities(2), { left: 0, center: 0, right: 1 });
  assert.deepEqual(rakingLayerOpacities(0.5), { left: 0.5, center: 0.5, right: 0 });
  assert.equal(rakingPositionFromClientX(50, { left: 0, width: 100 }), 1);
  assert.equal(rakingPositionFromGamma(0), 1);
  assert.equal(rakingPositionFromGamma(-45), 0);
  assert.equal(rakingPositionFromGamma(45), 2);
  assert.equal(rakingPositionFromGamma('nope'), null);
  assert.equal(snapRakingPosition(0.4, { reducedMotion: true }), 0);
  assert.equal(snapRakingPosition(0.6, { reducedMotion: true }), 1);
  assert.equal(snapRakingPosition(0.4, { reducedMotion: false }), 0.4);
  const inspector = read('components/artwork-raking-light.js');
  assert.match(inspector, /prefers-reduced-motion: reduce/);
  assert.match(inspector, /RAKING_LIGHT_COPY\.tiltDenied/);
  assert.match(inspector, /RAKING_LIGHT_COPY\.tiltUnsupported/);
  assert.match(inspector, /async function onTiltToggle/);
  assert.doesNotMatch(inspector, /useEffect\(\(\) => \{\s*[\s\S]{0,200}requestPermission/);
});
