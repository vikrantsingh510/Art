import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  liveBuyWithConfidenceFeatures,
  masterpieceStoryHomepageHref,
  INSIDE_A_MASTERPIECE_FEATURE_ID,
} from '../lib/homepage-buy-with-confidence.js';
import {
  MASTERPIECE_FULL_REGION,
  MASTERPIECE_MIN_REGION,
  clientPointToNormalized,
  containPaintedRect,
  constrainRegionToImage,
  isValidMasterpieceRegion,
  lerpMasterpieceRegion,
  masterpieceActiveIndex,
  masterpieceRegionError,
  masterpieceRegionToTransform,
  masterpieceScrollProgress,
  masterpieceTransformStyle,
  moveMasterpieceRegion,
  regionFromDrag,
  resizeMasterpieceRegion,
} from '../lib/masterpiece-region.js';
import {
  LOTUS_IN_MOONLIGHT_ARTWORK_ID,
  LOTUS_IN_MOONLIGHT_MASTERPIECE_STORY,
  MASTERPIECE_FULL_FRAME,
  lotusInMoonlightStoryPutBody,
} from '../lib/lotus-in-moonlight-masterpiece-story.js';
import {
  emptyMasterpieceStory,
  isMasterpieceStoryComplete,
  masterpiecePublishErrors,
  publicStoryFromEditorState,
} from '../lib/masterpiece-story.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(frontendRoot, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

const portraitPainted = containPaintedRect({
  boxLeft: 100,
  boxTop: 50,
  boxWidth: 400,
  boxHeight: 500,
  naturalWidth: 600,
  naturalHeight: 750,
});

test('region mapping accounts for object-fit contain letterboxing and image aspect', () => {
  assert.ok(portraitPainted);
  assert.equal(portraitPainted.width, 400);
  assert.equal(portraitPainted.height, 500);
  const landscapeLetterbox = containPaintedRect({
    boxLeft: 0,
    boxTop: 0,
    boxWidth: 1000,
    boxHeight: 400,
    naturalWidth: 600,
    naturalHeight: 750,
  });
  assert.ok(landscapeLetterbox.width < 1000);
  assert.equal(landscapeLetterbox.height, 400);
  assert.ok(landscapeLetterbox.left > 0);

  const point = clientPointToNormalized({ x: 100 + 80, y: 50 + 100 }, portraitPainted);
  assert.equal(Number(point.x.toFixed(3)), 0.2);
  assert.equal(Number(point.y.toFixed(3)), 0.2);

  const drag = regionFromDrag({ x: 0.18, y: 0.12 }, { x: 0.6, y: 0.47 });
  assert.deepEqual(drag, { x: 0.18, y: 0.12, width: 0.42, height: 0.35 });
});

test('moving and resizing a region stays inside the image and does not silently expand tiny selections', () => {
  const region = { x: 0.2, y: 0.2, width: 0.3, height: 0.25 };
  const moved = moveMasterpieceRegion(region, 0.9, 0);
  assert.equal(moved.x + moved.width, 1);
  assert.equal(moved.width, 0.3);

  const resized = resizeMasterpieceRegion(region, 'se', 0.9, 0.9);
  assert.ok(resized.x + resized.width <= 1.000001);
  assert.ok(resized.y + resized.height <= 1.000001);

  const tiny = { x: 0.4, y: 0.4, width: 0.02, height: 0.02 };
  const constrained = constrainRegionToImage(tiny);
  assert.equal(constrained.width, 0.02);
  assert.equal(isValidMasterpieceRegion(tiny), false);
  assert.match(masterpieceRegionError(tiny), /at least/);
  assert.equal(MASTERPIECE_MIN_REGION, 0.04);
});

test('touch-like pointer coordinates map through the painted rect', () => {
  const start = clientPointToNormalized({ x: portraitPainted.left, y: portraitPainted.top }, portraitPainted);
  const end = clientPointToNormalized({
    x: portraitPainted.left + portraitPainted.width * 0.5,
    y: portraitPainted.top + portraitPainted.height * 0.4,
  }, portraitPainted);
  const region = regionFromDrag(start, end);
  assert.equal(Number(region.width.toFixed(3)), 0.5);
  assert.equal(Number(region.height.toFixed(3)), 0.4);
  assert.equal(isValidMasterpieceRegion(region), true);
});

test('uniform transforms preserve aspect and return to the full artwork', () => {
  const full = masterpieceRegionToTransform(MASTERPIECE_FULL_REGION);
  assert.equal(full.scale, 1);
  assert.equal(full.originX, 0.5);

  const detail = masterpieceRegionToTransform({ x: 0.2, y: 0.1, width: 0.2, height: 0.4 });
  assert.equal(detail.scale, 2.5);
  const style = masterpieceTransformStyle({ x: 0, y: 0, width: 1, height: 1 });
  assert.match(style.transform, /scale\(1\)/);

  const mid = lerpMasterpieceRegion(
    { x: 0, y: 0, width: 1, height: 1 },
    { x: 0.2, y: 0.2, width: 0.2, height: 0.2 },
    1,
  );
  assert.equal(mid.width, 0.2);
  const reduced = lerpMasterpieceRegion(
    { x: 0, y: 0, width: 1, height: 1 },
    { x: 0.2, y: 0.2, width: 0.2, height: 0.2 },
    0.4,
    { reducedMotion: true },
  );
  assert.equal(reduced.width, 1);
});

test('scroll progress lands on the final full-artwork step', () => {
  const progress = masterpieceScrollProgress({
    sectionTop: -1000,
    sectionHeight: 1000,
    viewportHeight: 100,
    stepCount: 7,
  });
  assert.equal(progress, 6);
  assert.equal(masterpieceActiveIndex(progress, 7), 6);
});

test('incomplete stories cannot publish and public editor state drops invalid steps', () => {
  const empty = emptyMasterpieceStory('art-1');
  assert.ok(masterpiecePublishErrors(empty).length >= 3);
  assert.equal(isMasterpieceStoryComplete(empty), false);
  const preview = publicStoryFromEditorState({
    introHeading: 'Step inside',
    introDescription: 'Look closer.',
    steps: [
      { heading: 'The Arch', description: 'Gold foil.', region: { x: 0.2, y: 0.1, width: 0.4, height: 0.4 } },
      { heading: '', description: 'Missing heading', region: { x: 0.1, y: 0.1, width: 0.3, height: 0.3 } },
    ],
  });
  assert.equal(preview.steps.length, 1);
});

test('homepage Inside a Masterpiece tile stays unpublished until a valid published story exists', () => {
  const tile = liveBuyWithConfidenceFeatures().find((item) => item.id === INSIDE_A_MASTERPIECE_FEATURE_ID);
  assert.equal(tile, undefined);
  assert.equal(masterpieceStoryHomepageHref({ id: 'abc', masterpieceStoryAvailable: false }), null);
  const href = masterpieceStoryHomepageHref({ id: 'e9ffd7fc-c2c4-4027-a6eb-fad233d17724', masterpieceStoryAvailable: true });
  assert.equal(href, '/artwork/e9ffd7fc-c2c4-4027-a6eb-fad233d17724/inside');
  const published = liveBuyWithConfidenceFeatures({
    masterpieceStoryArtworkHref: href,
  }).find((item) => item.id === INSIDE_A_MASTERPIECE_FEATURE_ID);
  assert.equal(published.href, href);
  assert.equal(published.cta, 'Step inside');

  const home = read('app/(gallery)/(salon)/page.js');
  const confidence = read('lib/homepage-buy-with-confidence.js');
  assert.match(home, /masterpieceStory: 'available'/);
  assert.match(home, /masterpieceStoryHomepageHref/);
  assert.doesNotMatch(confidence, /id: INSIDE_A_MASTERPIECE_FEATURE_ID[\s\S]{0,200}href:/);
});

test('admin visual editor and storefront experience are wired without replacing existing PDP tools', () => {
  const editor = read('components/masterpiece-region-editor.js');
  const manager = read('components/artwork-masterpiece-story-manager.js');
  const experience = read('components/masterpiece-story-experience.js');
  const pdp = read('app/(gallery)/artwork/[id]/page.js');
  const inside = read('app/(gallery)/artwork/[id]/inside/page.js');
  const edit = read('app/admin/artworks/[id]/edit/page.js');
  const css = read('app/globals.css');
  const api = read('lib/api-client.js');

  assert.match(editor, /containedImageRect/);
  assert.match(editor, /onPointerDown/);
  assert.match(editor, /touches/);
  assert.match(editor, /ArrowLeft/);
  assert.match(manager, /ArtworkMasterpieceStoryManager/);
  assert.match(manager, /Preview/);
  assert.match(manager, /unpublished/);
  assert.match(experience, /prefers-reduced-motion/);
  assert.match(experience, /Previous detail/);
  assert.match(experience, /masterpieceTransformStyle/);
  assert.match(experience, /imageRef/);
  assert.match(experience, /node\?\.complete && node\.naturalWidth > 0/);
  assert.match(pdp, /MasterpieceStoryLauncher/);
  assert.match(pdp, /ArtworkGallery/);
  assert.match(pdp, /ArtworkRakingLight/);
  assert.match(pdp, /GuidedLookLauncher/);
  assert.match(pdp, /ArtworkSizeGuide/);
  assert.match(inside, /loadMasterpieceStory/);
  assert.match(inside, /notFound/);
  assert.match(edit, /ArtworkMasterpieceStoryManager/);
  assert.match(css, /masterpiece-story-sticky/);
  assert.match(css, /@media \(max-width: 1000px\)|@media \(min-width: 1000px\)/);
  assert.match(api, /adminArtworkMasterpieceStory/);
  assert.match(api, /getArtworkMasterpieceStory/);
});

test('Lotus in Moonlight story has seven valid stops drawn from the listing, not the Tanjore prototype', () => {
  const story = LOTUS_IN_MOONLIGHT_MASTERPIECE_STORY;
  assert.equal(LOTUS_IN_MOONLIGHT_ARTWORK_ID, '8f3171f4-acbf-4024-a8d8-c7471b3644d5');
  assert.equal(story.steps.length, 7);
  assert.deepEqual(story.steps.map((step) => step.heading), [
    'Lotus in Moonlight',
    'The golden moon',
    'The heart of the bloom',
    'Creamy petals',
    'Emerald foliage',
    'Unopened buds',
    'Step back',
  ]);
  assert.deepEqual(story.steps[0].region, MASTERPIECE_FULL_FRAME);
  assert.deepEqual(story.steps[6].region, MASTERPIECE_FULL_FRAME);
  for (const step of story.steps) {
    assert.equal(isValidMasterpieceRegion(step.region), true, step.heading);
  }
  assert.deepEqual(masterpiecePublishErrors({
    introHeading: story.introHeading,
    introDescription: story.introDescription,
    steps: story.steps,
  }), []);
  assert.equal(isMasterpieceStoryComplete({
    introHeading: story.introHeading,
    introDescription: story.introDescription,
    steps: story.steps,
  }), true);

  const text = JSON.stringify(lotusInMoonlightStoryPutBody({ enabled: false }));
  assert.match(text, /Rahul Subramaniam/);
  assert.match(text, /impasto, palette knife and layered brushwork/i);
  assert.match(text, /90 × 120 cm/);
  assert.doesNotMatch(text, /Tanjore|Thanjavur|Maratha|peacock|chalk paste|gold foil|Emerald Arch/i);
  assert.doesNotMatch(read('lib/lotus-in-moonlight-masterpiece-story.js'), /tanjore-1|#story/);
});

test('homepage Inside a Masterpiece href is artwork-specific and stays off without a published story', () => {
  assert.equal(
    masterpieceStoryHomepageHref({
      id: LOTUS_IN_MOONLIGHT_ARTWORK_ID,
      masterpieceStoryAvailable: false,
    }),
    null,
  );
  assert.equal(
    masterpieceStoryHomepageHref({
      id: LOTUS_IN_MOONLIGHT_ARTWORK_ID,
      masterpieceStoryAvailable: true,
    }),
    `/artwork/${LOTUS_IN_MOONLIGHT_ARTWORK_ID}/inside`,
  );
  const hidden = liveBuyWithConfidenceFeatures().find((item) => item.id === INSIDE_A_MASTERPIECE_FEATURE_ID);
  assert.equal(hidden, undefined);
  const shown = liveBuyWithConfidenceFeatures({
    masterpieceStoryArtworkHref: `/artwork/${LOTUS_IN_MOONLIGHT_ARTWORK_ID}/inside`,
  }).find((item) => item.id === INSIDE_A_MASTERPIECE_FEATURE_ID);
  assert.equal(shown.href, `/artwork/${LOTUS_IN_MOONLIGHT_ARTWORK_ID}/inside`);
  assert.equal(shown.cta, 'Step inside');
});

test('design-reference prototype story helpers remain untouched', () => {
  const prototype = fs.readFileSync(
    path.join(repoRoot, 'design-reference/art-nzuri/index.html'),
    'utf8',
  );
  assert.match(prototype, /function story\(\)/);
  assert.match(prototype, /function storyInit\(\)/);
  assert.match(prototype, /function storyScroll\(\)/);
  assert.match(prototype, /const STY=/);
});
