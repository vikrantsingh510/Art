import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  GUIDED_LOOK_DEFAULT_REGIONS,
  GUIDED_LOOK_DURATION_MS,
  GUIDED_LOOK_FULL_REGION,
  GUIDED_LOOK_STEP_IDS,
  buildGuidedLookSteps,
  clampGuidedLookRegion,
  guidedLookDurationMs,
  guidedLookEase,
  guidedLookNarrationText,
  guidedLookRegionToTransform,
  isGuidedLookAvailable,
  lerpGuidedLookRegion,
  parseGuidedLookConfig,
  resolveGuidedLookIndex,
  searchGuidedLookArtworks,
  serializeGuidedLookConfig,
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

function publishedStop(extras = {}) {
  return {
    id: extras.id || 'overview',
    title: extras.title || 'The whole work',
    description: extras.description || 'A recorded overview of this original.',
    narration: extras.narration || null,
    published: extras.published !== false,
    region: extras.region || GUIDED_LOOK_FULL_REGION,
    sortOrder: extras.sortOrder ?? 0,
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
  assert.match(launcher, /guidedLook: 'available'/);
  assert.match(launcher, /status === 'published'/);
  assert.match(launcher, /triggerRef\.current\?\.focus/);
  assert.match(modal, /role="dialog"/);
  assert.match(modal, /aria-modal="true"/);
  assert.match(modal, /Escape/);
  assert.match(modal, /Restart/);
  assert.match(modal, /guided-look-empty/);
});

test('unpublished and missing tours stay empty and never invent prototype stops', () => {
  assert.deepEqual(buildGuidedLookSteps(artwork()), []);
  assert.equal(isGuidedLookAvailable(artwork()), false);
  assert.deepEqual(buildGuidedLookSteps(artwork({
    guidedLook: {
      steps: [publishedStop({ published: false, title: 'Draft border' })],
    },
  })), []);
  const published = buildGuidedLookSteps(artwork({
    guidedLook: {
      available: true,
      steps: [
        publishedStop({ id: 'heart', sortOrder: 1, title: 'Lotus heart', description: 'The recorded centre of this work.' }),
        publishedStop({ id: 'edge', sortOrder: 0, title: 'Painted edge', description: 'A recorded outer edge.' }),
      ],
    },
  }));
  assert.deepEqual(published.map((step) => step.id), ['edge', 'heart']);
  assert.equal(published[0].title, 'Painted edge');
  assert.doesNotMatch(published.map((step) => step.title).join(' '), /The border|The heart of the work/);
  assert.deepEqual(GUIDED_LOOK_STEP_IDS, ['overview', 'border', 'heart', 'surface', 'step-back']);
});

test('selecting another artwork uses only that work\'s published stops', () => {
  const lotus = artwork({
    guidedLook: { steps: [publishedStop({ title: 'Moon lotus', description: 'A recorded lotus stop.' })] },
  });
  const dusk = artwork({
    id: '22222222-2222-4222-8222-222222222222',
    title: 'Riverside at Dusk',
    guidedLook: { steps: [publishedStop({ id: 'river', title: 'River light', description: 'A recorded dusk stop.' })] },
  });
  const first = buildGuidedLookSteps(lotus);
  const second = buildGuidedLookSteps(dusk);
  assert.equal(first[0].index, 0);
  assert.notEqual(first[0].description, second[0].description);
  assert.equal(second[0].title, 'River light');
  const launcher = read('components/guided-look-launcher.js');
  const modal = read('components/guided-look-modal.js');
  assert.match(launcher, /onSelectArtwork=\{setSelected\}/);
  assert.match(modal, /artwork\?\.id/);
  assert.match(modal, /goToRef\.current\(0\)/);
});

test('search only returns published works that have a guided look', () => {
  const pool = [
    artwork({
      title: 'Lotus in Moonlight',
      guidedLook: { steps: [publishedStop()] },
    }),
    artwork({ id: 'draft', title: 'Hidden draft', status: 'draft', guidedLook: { steps: [publishedStop()] } }),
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
  assert.equal(searchGuidedLookArtworks(pool, 'vishal').length, 0);
  assert.equal(searchGuidedLookArtworks(pool, '').every((item) => item.status === 'published'), true);
});

test('editorial crop coordinates stay inside the image and drafts are omitted from the public tour', () => {
  const steps = buildGuidedLookSteps(artwork({
    guidedLook: {
      steps: [
        {
          title: 'Custom overview',
          description: 'Editorial overview.',
          published: true,
          region: { x: 0.1, y: 0.2, width: 0.4, height: 0.3 },
        },
        {
          title: 'Draft only',
          description: 'Should not appear publicly.',
          published: false,
          region: GUIDED_LOOK_FULL_REGION,
        },
      ],
    },
  }));
  assert.equal(steps.length, 1);
  assert.equal(steps[0].title, 'Custom overview');
  assert.equal(steps[0].published, true);
  assert.deepEqual(clampGuidedLookRegion({ x: -2, y: 0.9, width: 3, height: 0.5 }), {
    x: 0,
    y: 0.5,
    width: 1,
    height: 0.5,
  });
  assert.deepEqual(clampGuidedLookRegion(null), GUIDED_LOOK_FULL_REGION);
  const parsed = parseGuidedLookConfig({
    steps: [{ title: '', description: 'missing title', region: GUIDED_LOOK_FULL_REGION, published: true }],
  });
  assert.equal(parsed.steps.length, 0);
  const serialized = serializeGuidedLookConfig({
    steps: [publishedStop({ narration: 'Spoken line.' })],
  });
  assert.equal(serialized.steps[0].narration, 'Spoken line.');
  assert.equal(guidedLookNarrationText(serialized.steps[0]), 'The whole work. Spoken line.');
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

test('previous stays on step 1, next does not wrap, and narration can fall back to manual controls', () => {
  assert.equal(resolveGuidedLookIndex(-1, 5), 0);
  assert.equal(resolveGuidedLookIndex(0, 5), 0);
  assert.equal(resolveGuidedLookIndex(4, 5), 4);
  assert.equal(resolveGuidedLookIndex(5, 5), 4);
  const modal = read('components/guided-look-modal.js');
  assert.match(modal, /stepIndex === 0/);
  assert.match(modal, /Restart/);
  assert.match(modal, /speakGuidedLookLine/);
  assert.match(modal, /canSpeakGuidedLook/);
  assert.match(modal, /Spoken narration is not available/);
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

test('admin editor can add reorder publish and unpublish stops without seeding prototype copy', () => {
  const editor = read('components/guided-look-editor.js');
  const form = read('components/artwork-form.js');
  const schema = fs.readFileSync(path.join(frontendRoot, '../backend/src/db/schema/artworks.schema.js'), 'utf8');
  const service = fs.readFileSync(path.join(frontendRoot, '../backend/src/services/artwork.service.js'), 'utf8');
  assert.match(editor, /Guided look/);
  assert.match(editor, /Add a stop/);
  assert.match(editor, /Move up/);
  assert.match(editor, /Published/);
  assert.match(editor, /Narration \(optional\)/);
  assert.doesNotMatch(editor, /Leave off to use fallback copy/);
  assert.match(form, /GuidedLookEditor/);
  assert.match(form, /guidedLook/);
  assert.match(schema, /guidedLook: jsonb\('guided_look'\)/);
  assert.match(service, /publicGuidedLook/);
  assert.match(service, /adminGuidedLook/);
  assert.match(service, /serializeGuidedLookConfig/);
});
