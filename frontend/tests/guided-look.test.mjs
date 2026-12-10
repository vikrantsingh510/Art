import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  GUIDED_LOOK_DEFAULT_REGIONS,
  GUIDED_LOOK_DURATION_MS,
  GUIDED_LOOK_FULL_REGION,
  GUIDED_LOOK_STEP_COUNT,
  GUIDED_LOOK_STEP_IDS,
  buildGuidedLookSteps,
  clampGuidedLookRegion,
  fallbackGuidedLookCopy,
  guidedLookDurationMs,
  guidedLookEase,
  guidedLookRegionToTransform,
  lerpGuidedLookRegion,
  parseGuidedLookConfig,
  resolveGuidedLookIndex,
  searchGuidedLookArtworks,
} from '../lib/guided-look.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

function artwork(extras = {}) {
  return {
    id: extras.id || '11111111-1111-4111-8111-111111111111',
    title: extras.title || 'Lotus in Moonlight',
    artistName: extras.artistName || 'Rahul Subramaniam',
    status: extras.status || 'published',
    medium: extras.medium || 'Oil on canvas',
    material: extras.material || 'Canvas',
    technique: extras.technique || 'hand-painted',
    yearCreated: extras.yearCreated ?? 2024,
    width: extras.width ?? 90,
    height: extras.height ?? 120,
    dimensionUnit: extras.dimensionUnit || 'cm',
    description: extras.description || 'A lotus under a gold moon.',
    guidedLook: extras.guidedLook,
  };
}

test('homepage Guided Look opens a shared modal without a prototype href', () => {
  const home = read('components/homepage-gallery-technology.js');
  const pdp = read('app/(gallery)/artwork/[id]/page.js');
  const launcher = read('components/guided-look-launcher.js');
  const modal = read('components/guided-look-modal.js');
  assert.match(home, /GuidedLookLauncher/);
  assert.match(home, /variant="tool"/);
  assert.doesNotMatch(home, /pichwai-2|tanjore-1|#guide/);
  assert.match(pdp, /<GuidedLookLauncher artwork=\{artwork\}/);
  assert.match(launcher, /listArtworks\(\{ limit: 100 \}\)/);
  assert.match(launcher, /status === 'published'/);
  assert.match(launcher, /triggerRef\.current\?\.focus/);
  assert.match(modal, /role="dialog"/);
  assert.match(modal, /aria-modal="true"/);
  assert.match(modal, /Escape/);
});

test('selecting another artwork resets to step 1 and uses that work\'s steps', () => {
  const lotus = artwork();
  const dusk = artwork({
    id: '22222222-2222-4222-8222-222222222222',
    title: 'Riverside at Dusk',
    medium: 'Acrylic',
    description: 'A river at sundown.',
  });
  const first = buildGuidedLookSteps(lotus);
  const second = buildGuidedLookSteps(dusk);
  assert.equal(first[0].index, 0);
  assert.equal(first[0].id, 'overview');
  assert.notEqual(first[0].description, second[0].description);
  assert.match(second[4].description, /Riverside at Dusk/);
  const launcher = read('components/guided-look-launcher.js');
  const modal = read('components/guided-look-modal.js');
  assert.match(launcher, /onSelectArtwork=\{setSelected\}/);
  assert.match(modal, /artwork\?\.id/);
  assert.match(modal, /goToRef\.current\(0\)/);
});

test('search only returns published catalogue records', () => {
  const pool = [
    artwork({ title: 'Lotus in Moonlight' }),
    artwork({ id: 'draft', title: 'Hidden draft', status: 'draft' }),
    artwork({
      id: '33333333-3333-4333-8333-333333333333',
      title: 'A Moment of Innocence',
      artistName: 'Vishal Singh',
    }),
  ];
  const lotus = searchGuidedLookArtworks(pool, 'lotus');
  assert.equal(lotus.length, 1);
  assert.equal(lotus[0].title, 'Lotus in Moonlight');
  assert.equal(searchGuidedLookArtworks(pool, 'hidden').length, 0);
  assert.equal(searchGuidedLookArtworks(pool, 'vishal').length, 1);
  assert.equal(searchGuidedLookArtworks(pool, '').every((item) => item.status === 'published'), true);
});

test('five steps use artwork data and default prototype crop fractions', () => {
  const steps = buildGuidedLookSteps(artwork());
  assert.equal(steps.length, GUIDED_LOOK_STEP_COUNT);
  assert.deepEqual(steps.map((item) => item.id), GUIDED_LOOK_STEP_IDS);
  assert.deepEqual(steps[0].region, GUIDED_LOOK_FULL_REGION);
  assert.deepEqual(steps[1].region, clampGuidedLookRegion(GUIDED_LOOK_DEFAULT_REGIONS.border));
  assert.deepEqual(steps[2].region, clampGuidedLookRegion(GUIDED_LOOK_DEFAULT_REGIONS.heart));
  assert.deepEqual(steps[3].region, clampGuidedLookRegion(GUIDED_LOOK_DEFAULT_REGIONS.surface));
  assert.deepEqual(steps[4].region, GUIDED_LOOK_FULL_REGION);
  assert.match(steps[0].description, /lotus/i);
  assert.equal(steps[1].title, 'The border');
  assert.equal(steps[2].title, 'The heart of the work');
  assert.match(steps[3].description, /Oil on canvas/);
  assert.match(steps[4].description, /Lotus in Moonlight/);
  assert.match(steps[4].description, /90 × 120 cm/);
  assert.match(steps[4].description, /2024/);
});

test('editorial crop coordinates override fallbacks and invalid crops clamp to the image', () => {
  const steps = buildGuidedLookSteps(artwork({
    guidedLook: {
      enabled: true,
      steps: [{
        title: 'Custom overview',
        description: 'Editorial overview.',
        region: { x: 0.1, y: 0.2, width: 0.4, height: 0.3 },
      }],
    },
  }));
  assert.equal(steps[0].title, 'Custom overview');
  assert.equal(steps[0].source, 'editorial');
  assert.equal(steps[1].source, 'fallback');
  assert.deepEqual(clampGuidedLookRegion({ x: -2, y: 0.9, width: 3, height: 0.5 }), {
    x: 0,
    y: 0.5,
    width: 1,
    height: 0.5,
  });
  assert.deepEqual(clampGuidedLookRegion(null), GUIDED_LOOK_FULL_REGION);
  const parsed = parseGuidedLookConfig({
    steps: [{ title: '', description: 'missing title', region: GUIDED_LOOK_FULL_REGION }],
  });
  assert.equal(parsed.steps.length, 0);
});

test('zoom transforms preserve aspect and reduced motion skips the 1400ms ease', () => {
  const full = guidedLookRegionToTransform(GUIDED_LOOK_FULL_REGION);
  assert.equal(full.scale, 1);
  const border = guidedLookRegionToTransform(GUIDED_LOOK_DEFAULT_REGIONS.border);
  assert.ok(border.scale > 2);
  const mid = lerpGuidedLookRegion(GUIDED_LOOK_FULL_REGION, GUIDED_LOOK_DEFAULT_REGIONS.heart, 0.5);
  assert.ok(mid.width < 1 && mid.width > GUIDED_LOOK_DEFAULT_REGIONS.heart.width);
  assert.equal(guidedLookEase(0), 0);
  assert.equal(guidedLookEase(1), 1);
  assert.equal(guidedLookDurationMs(false), GUIDED_LOOK_DURATION_MS);
  assert.equal(guidedLookDurationMs(true), 1);
  const modal = read('components/guided-look-modal.js');
  assert.match(modal, /prefers-reduced-motion/);
  assert.match(modal, /guidedLookDurationMs/);
  assert.match(modal, /lerpGuidedLookRegion/);
});

test('previous stays on step 1, next wraps, and copy never invents unpublished works', () => {
  assert.equal(resolveGuidedLookIndex(-1), 0);
  assert.equal(resolveGuidedLookIndex(0), 0);
  assert.equal(resolveGuidedLookIndex(4), 4);
  assert.equal(resolveGuidedLookIndex(5), 0);
  const copy = fallbackGuidedLookCopy(artwork({ medium: null, material: null, technique: null, description: '' }));
  assert.equal(copy.border.description.includes('Pichwai'), false);
  assert.equal(copy.surface.description.includes('gold leaf'), false);
  const modal = read('components/guided-look-modal.js');
  assert.match(modal, /stepIndex === 0/);
  assert.match(modal, /speakGuidedLookLine/);
  assert.match(modal, /startTanpura/);
  assert.match(modal, /stopGuidedLookSpeech/);
  const speech = read('lib/guided-look-speech.js');
  assert.match(speech, /speechSynthesis/);
  assert.match(speech, /cancel\(\)/);
  const tanpura = read('lib/tanpura.js');
  assert.match(tanpura, /AudioContext/);
  assert.match(tanpura, /createPeriodicWave/);
  assert.doesNotMatch(tanpura, /new Audio\(/);
});

test('admin editor and API mapping keep Guided Look optional', () => {
  const editor = read('components/guided-look-editor.js');
  const form = read('components/artwork-form.js');
  const schema = fs.readFileSync(path.join(frontendRoot, '../backend/src/db/schema/artworks.schema.js'), 'utf8');
  const service = fs.readFileSync(path.join(frontendRoot, '../backend/src/services/artwork.service.js'), 'utf8');
  assert.match(editor, /Guided look/);
  assert.match(form, /GuidedLookEditor/);
  assert.match(form, /guidedLook/);
  assert.match(schema, /guidedLook: jsonb\('guided_look'\)/);
  assert.match(service, /guidedLook: row\.guidedLook \?\? null/);
  assert.match(service, /guidedLook: payload\.guidedLook \?\? null/);
});
