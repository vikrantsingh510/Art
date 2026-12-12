import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  PLANNER_FRAME_ALLOWANCE_CM,
  PLANNER_GAP,
  PLANNER_PRESETS,
  PLANNER_ROUTE,
  PLANNER_SOFA_HEIGHT_CM,
  PLANNER_SOFA_SAFETY_CM,
  PLANNER_STORAGE_KEY,
  PLANNER_WALL_COLOURS,
  PLANNER_WALL_HEIGHT_CM,
  PLANNER_WALL_WIDTH,
  addPlannerArtworksToCart,
  arrangePlannerWall,
  arrangePlannerWallDetailed,
  constrainPlannerPlacement,
  createPlannerState,
  hydratePlannerState,
  isPlannerEligible,
  layoutPlannerItems,
  movePlannerPlacement,
  plannerArrangementCopy,
  plannerCartFeedback,
  plannerContainScale,
  plannerFramesOverlap,
  plannerHangingSizeCm,
  plannerPriceTotalPaise,
  plannerUsableRegion,
  placementsRespectUsableRegion,
  pxToCm,
  readPlannerState,
  relayoutPlanner,
  resizePlannerPlacement,
  resolvePlannerPreset,
  sofaClearanceTopCm,
  writePlannerState,
} from '../lib/gallery-wall-planner.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

function artwork(id, extras = {}) {
  return {
    id,
    title: extras.title || id,
    artistName: extras.artistName || 'Studio',
    status: extras.status || 'published',
    isPurchasable: extras.isPurchasable !== false,
    width: Object.hasOwn(extras, 'width') ? extras.width : 50,
    height: Object.hasOwn(extras, 'height') ? extras.height : 40,
    dimensionUnit: extras.unit || 'cm',
    pricePaise: extras.pricePaise ?? 1000000,
    medium: extras.medium || 'Oil',
    categories: extras.categories || [],
  };
}

const three = [
  artwork('a', { width: 40, height: 50, pricePaise: 4000000, title: 'Alpha', medium: 'Tanjore gold' }),
  artwork('b', { width: 60, height: 40, pricePaise: 2500000, title: 'Beta' }),
  artwork('c', { width: 30, height: 30, pricePaise: 1500000, title: 'Gamma', medium: 'Madhubani' }),
];

test('planner route exists as a production storefront page', () => {
  assert.equal(PLANNER_ROUTE, '/planner');
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/planner/page.js')), true);
  const page = read('app/(gallery)/planner/page.js');
  assert.match(page, /listArtworks\(\{ limit: 100 \}\)/);
  assert.match(page, /<GalleryWallPlanner artworks=\{artworks\} \/>/);
  assert.doesNotMatch(page, /tanjore-1|pichwai-1|gond-0/);
});

test('inch-to-cm conversion and hanging frame allowance keep catalogue size separate', () => {
  const inches = plannerHangingSizeCm(artwork('in', { width: 10, height: 20, unit: 'in' }));
  assert.equal(inches.artworkWidthCm, 25.4);
  assert.equal(inches.artworkHeightCm, 50.8);
  assert.equal(inches.widthCm, 25.4 + PLANNER_FRAME_ALLOWANCE_CM);
  assert.equal(inches.heightCm, 50.8 + PLANNER_FRAME_ALLOWANCE_CM);
  assert.equal(Number((inches.artworkWidthCm / inches.artworkHeightCm).toFixed(8)), 0.5);

  const missing = plannerHangingSizeCm(artwork('x', { width: null, height: 20 }));
  assert.equal(missing, null);
  assert.equal(isPlannerEligible(artwork('x', { width: null })), false);
  assert.equal(isPlannerEligible(artwork('draft', { status: 'draft' })), false);
});

test('row grid and salon hang arrange from physical hanging sizes', () => {
  const items = three.map((item) => {
    const size = plannerHangingSizeCm(item);
    return { id: item.id, w: size.widthCm, h: size.heightCm };
  });
  const row = layoutPlannerItems(items, 'row', 8);
  assert.equal(row.length, 3);
  assert.equal(row[1].x, row[0].x + row[0].w + 8);
  assert.equal(row[0].y, -items[0].h / 2);

  const grid = layoutPlannerItems(items, 'grid', 8);
  assert.equal(grid.length, 3);
  assert.ok(grid[0].x < grid[1].x);

  const salon = layoutPlannerItems(items, 'salon', 8);
  assert.equal(salon[0].id, 'a');
  assert.equal(salon[0].x, -items[0].w / 2);
  assert.ok(salon[1].x > 0);

  const wall = arrangePlannerWall(items, { layout: 'row', gap: 8, wallWidthCm: 380 });
  assert.equal(wall.length, 3);
  assert.ok(wall.every((item) => item.x >= -0.001 && item.y >= -0.001));
  assert.ok(wall.every((item) => item.x + item.w <= 380 + 0.001));
});

test('presets resolve real catalogue records and never invent ids', () => {
  const trio = resolvePlannerPreset(PLANNER_PRESETS[0], three);
  assert.equal(trio.layout, 'row');
  assert.equal(trio.found, 3);
  assert.equal(trio.limited, false);
  assert.deepEqual(trio.ids.sort(), ['a', 'b', 'c']);

  const forest = resolvePlannerPreset(PLANNER_PRESETS[1], three);
  assert.equal(forest.layout, 'salon');
  assert.equal(forest.requested, 5);
  assert.equal(forest.found, 3);
  assert.equal(forest.limited, true);
  assert.equal(forest.ids.every((id) => three.some((item) => item.id === id)), true);
});

test('wall width gap and colour stay within prototype ranges', () => {
  assert.equal(PLANNER_WALL_WIDTH.default, 380);
  assert.equal(PLANNER_GAP.default, 8);
  assert.deepEqual(PLANNER_WALL_COLOURS, ['#ece6dd', '#f6f4f0', '#c9b79c', '#2f3a36', '#3b2430', '#1f2633']);
  const copy = plannerArrangementCopy([], 380);
  assert.equal(copy, 'Add works to start your gallery wall.');
});

test('contain scale fits the wall in the available box without stretching', () => {
  const wideShort = plannerContainScale(900, 290, 380, 290);
  assert.equal(wideShort, 1);
  const tallNarrow = plannerContainScale(190, 800, 380, 290);
  assert.equal(tallNarrow, 0.5);
  assert.equal(plannerContainScale(0, 400, 380), 0);
  const scale = plannerContainScale(760, 580, 380, 290);
  assert.equal(380 * scale, 760);
  assert.ok(290 * scale <= 580);
});

test('drag keeps centimetre coordinates and stays on the wall', () => {
  const placement = { id: 'a', x: 100, y: 40, w: 46, h: 56, manual: false };
  const moved = movePlannerPlacement(placement, 20, 10, { wallWidthCm: 380 });
  assert.equal(moved.x, 120);
  assert.equal(moved.y, 50);
  assert.equal(moved.manual, true);
  assert.equal(moved.w, 46);

  const clamped = constrainPlannerPlacement({ id: 'a', x: -40, y: 400, w: 46, h: 56 }, { wallWidthCm: 380 });
  const region = plannerUsableRegion(380);
  assert.equal(clamped.x, 0);
  assert.ok(clamped.y + clamped.h <= PLANNER_WALL_HEIGHT_CM);
  assert.ok(clamped.y + clamped.h <= region.bottom + 0.01);
  assert.ok(clamped.y + clamped.h <= sofaClearanceTopCm() - PLANNER_SOFA_SAFETY_CM + 0.01);

  const scale = 2;
  assert.equal(pxToCm(40, scale), 20);
  const afterResizeViewport = constrainPlannerPlacement(moved, { wallWidthCm: 200 });
  assert.ok(afterResizeViewport.x + afterResizeViewport.w <= 200);
});

test('resize preserves aspect, clamps to the wall, and does not change catalogue dimensions', () => {
  const catalogue = artwork('a', { width: 40, height: 50 });
  const hanging = plannerHangingSizeCm(catalogue);
  const placement = { id: 'a', x: 10, y: 10, w: hanging.widthCm, h: hanging.heightCm, manual: false };
  const resized = resizePlannerPlacement(placement, hanging.widthCm * 2, {
    wallWidthCm: 800,
    aspect: hanging.hangingAspect,
  });
  assert.equal(Number((resized.w / resized.h).toFixed(6)), Number(hanging.hangingAspect.toFixed(6)));
  assert.equal(resized.manual, true);
  assert.equal(catalogue.width, 40);
  assert.equal(catalogue.height, 50);

  const tooSmall = resizePlannerPlacement(placement, 1, { wallWidthCm: 380, aspect: hanging.hangingAspect });
  assert.ok(tooSmall.w >= 15);
  const tooWide = resizePlannerPlacement({ ...placement, x: 350 }, 400, { wallWidthCm: 380, aspect: hanging.hangingAspect });
  assert.ok(tooWide.x + tooWide.w <= 380 + 0.01);
});

test('price total remove and stale ids stay honest', () => {
  assert.equal(plannerPriceTotalPaise(three), 8000000);
  const saved = {
    version: 1,
    ids: ['a', 'gone', 'b'],
    layout: 'row',
    wall: 400,
    gap: 10,
    wc: '#f6f4f0',
    placements: [{ id: 'a', x: 12, y: 20, w: 46, h: 56, manual: true }],
  };
  const hydrated = hydratePlannerState(saved, three);
  assert.deepEqual(hydrated.ids, ['a', 'b']);
  assert.deepEqual(hydrated.dropped, ['gone']);
  assert.equal(hydrated.placements.find((item) => item.id === 'a').manual, true);
  const remaining = relayoutPlanner(['b'], three, {
    layout: 'row',
    gap: 10,
    wall: 400,
    placements: hydrated.placements.filter((item) => item.id === 'b'),
  });
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].id, 'b');
});

test('persistence stores planner configuration and ignores corrupt payloads', () => {
  const memory = new Map();
  const storage = {
    getItem: (key) => memory.get(key) || null,
    setItem: (key, value) => memory.set(key, value),
  };
  const state = {
    ...createPlannerState(),
    ids: ['a'],
    layout: 'grid',
    wall: 420,
    gap: 12,
    wc: '#1f2633',
    placements: [{ id: 'a', x: 8, y: 9, w: 46, h: 56, manual: true }],
  };
  assert.equal(writePlannerState(storage, state), true);
  assert.ok(memory.get(PLANNER_STORAGE_KEY));
  const restored = readPlannerState(storage);
  assert.equal(restored.layout, 'grid');
  assert.equal(restored.wall, 420);
  assert.equal(restored.ids[0], 'a');
  memory.set(PLANNER_STORAGE_KEY, '{not-json');
  assert.deepEqual(readPlannerState(storage).ids, []);
});

test('add to bag uses existing cart adds and reports partial failure', async () => {
  const calls = [];
  const works = [
    artwork('ok', { isPurchasable: true }),
    artwork('sold', { isPurchasable: false, status: 'published' }),
    artwork('fail', { isPurchasable: true }),
  ];
  const results = await addPlannerArtworksToCart(works, async (id) => {
    calls.push(id);
    if (id === 'fail') {
      const error = new Error('Artwork is not available for purchase');
      error.status = 409;
      throw error;
    }
  });
  assert.deepEqual(calls, ['ok', 'fail']);
  assert.deepEqual(results.added, ['ok']);
  assert.equal(results.skipped.length, 1);
  assert.equal(results.failed.length, 1);
  const feedback = plannerCartFeedback(results);
  assert.equal(feedback.type, 'warning');

  const guest = await addPlannerArtworksToCart([artwork('ok')], async () => {
    const error = new Error('Unauthorized');
    error.status = 401;
    throw error;
  });
  assert.equal(guest.unauthorized, true);
  assert.equal(plannerCartFeedback(guest).message.includes('Sign in'), true);
});

function hangingItem(id, widthCm, heightCm) {
  return {
    id,
    w: widthCm + PLANNER_FRAME_ALLOWANCE_CM,
    h: heightCm + PLANNER_FRAME_ALLOWANCE_CM,
  };
}

const largeTrio = [
  hangingItem('riverside', 91.44, 60.96),
  hangingItem('lotus', 90, 120),
  hangingItem('innocence', 90, 120),
];

const portrait = hangingItem('portrait', 50, 80);
const landscape = hangingItem('landscape', 90, 40);
const square = hangingItem('square', 40, 40);

function assertAboveSofa(placements, wallWidthCm, wallHeightCm = PLANNER_WALL_HEIGHT_CM) {
  const region = plannerUsableRegion(wallWidthCm, wallHeightCm);
  assert.equal(placementsRespectUsableRegion(placements, wallWidthCm, wallHeightCm), true);
  assert.ok(placements.every((item) => item.y + item.h <= region.bottom + 0.05));
  assert.ok(placements.every((item) => item.y + item.h <= region.sofaTop - PLANNER_SOFA_SAFETY_CM + 0.05));
  assert.ok(placements.every((item) => item.x >= -0.05 && item.x + item.w <= wallWidthCm + 0.05));
}

test('usable wall region sits above the sofa with a consistent safety gap', () => {
  const region = plannerUsableRegion(380);
  assert.equal(region.sofaTop, PLANNER_WALL_HEIGHT_CM - 8 - PLANNER_SOFA_HEIGHT_CM);
  assert.equal(region.bottom, region.sofaTop - PLANNER_SOFA_SAFETY_CM);
  assert.equal(region.top, 6);
  assert.equal(region.height, region.bottom - region.top);
  assert.ok(PLANNER_SOFA_SAFETY_CM >= 10 && PLANNER_SOFA_SAFETY_CM <= 15);
  assert.ok(region.bottom < region.sofaTop);
});

test('row layout keeps the tallest frame above the sofa', () => {
  const wall = arrangePlannerWall(largeTrio, { layout: 'row', gap: 8, wallWidthCm: 380 });
  assert.equal(wall.length, 3);
  assertAboveSofa(wall, 380);
  const bottoms = wall.map((item) => item.y + item.h);
  const tallestBottom = Math.max(...bottoms);
  const region = plannerUsableRegion(380);
  assert.ok(tallestBottom <= region.bottom + 0.05);
  assert.ok(region.sofaTop - tallestBottom >= PLANNER_SOFA_SAFETY_CM - 0.05);
  const centeredXs = wall.map((item) => item.x + item.w / 2);
  const mid = (Math.min(...wall.map((item) => item.x)) + Math.max(...wall.map((item) => item.x + item.w))) / 2;
  assert.ok(Math.abs(mid - 190) < 1);
  assert.ok(centeredXs[0] < centeredXs[1]);
});

test('grid layout calculates rows inside the usable wall area', () => {
  const four = [...largeTrio, hangingItem('fourth', 90, 120)];
  const wall = arrangePlannerWall(four, { layout: 'grid', gap: 8, wallWidthCm: 380 });
  assert.equal(wall.length, 4);
  assertAboveSofa(wall, 380);
  const region = plannerUsableRegion(380);
  const height = Math.max(...wall.map((item) => item.y + item.h)) - Math.min(...wall.map((item) => item.y));
  assert.ok(height <= region.height + 0.05);
  const centersY = wall.map((item) => item.y + item.h / 2);
  const centerSpan = Math.max(...centersY) - Math.min(...centersY);
  assert.ok(centerSpan < 1, 'grid that cannot stack must collapse to one row above the sofa');
});

test('salon hang keeps every frame above the sofa', () => {
  const five = [
    hangingItem('main', 70, 90),
    hangingItem('a', 40, 50),
    hangingItem('b', 40, 55),
    hangingItem('c', 35, 45),
    hangingItem('d', 38, 48),
  ];
  const wall = arrangePlannerWall(five, { layout: 'salon', gap: 8, wallWidthCm: 380 });
  assert.equal(wall.length, 5);
  assertAboveSofa(wall, 380);
  assert.equal(plannerFramesOverlap(wall), false);
  const main = wall.find((item) => item.id === 'main');
  assert.ok(Math.abs((main.x + main.w / 2) - 190) < 8);
});

test('all four presets stay in the usable region above the sofa', () => {
  const catalogue = [
    artwork('tanjore-gold', { width: 50, height: 70, medium: 'Tanjore gold gilded' }),
    artwork('miniature-gold', { width: 30, height: 40, medium: 'gold miniature' }),
    artwork('tanjore-panel', { width: 45, height: 60, medium: 'tanjore' }),
    artwork('gond-forest', { width: 90, height: 120, medium: 'Gond forest' }),
    artwork('warli-village', { width: 60, height: 80, medium: 'Warli' }),
    artwork('madhubani-fish', { width: 70, height: 90, medium: 'Madhubani mithila' }),
    artwork('kalighat-cat', { width: 50, height: 70, medium: 'Kalighat' }),
    artwork('madhubani-2', { width: 55, height: 75, medium: 'Madhubani' }),
    artwork('lippan-a', { width: 40, height: 40, medium: 'Lippan mirror' }),
    artwork('lippan-b', { width: 42, height: 42, medium: 'mirror clay' }),
  ];
  for (const preset of PLANNER_PRESETS) {
    const resolved = resolvePlannerPreset(preset, catalogue);
    const items = resolved.ids.map((id) => {
      const work = catalogue.find((entry) => entry.id === id);
      const size = plannerHangingSizeCm(work);
      return { id, w: size.widthCm, h: size.heightCm };
    });
    const detailed = arrangePlannerWallDetailed(items, {
      layout: resolved.layout,
      gap: 8,
      wallWidthCm: 380,
    });
    assert.equal(detailed.placements.length, resolved.found);
    assertAboveSofa(detailed.placements, 380);
    assert.ok(detailed.fit.sofaClearanceCm >= PLANNER_SOFA_SAFETY_CM - 0.05);
    const copy = plannerArrangementCopy(detailed.placements, 380, PLANNER_WALL_HEIGHT_CM, detailed.fit);
    assert.equal(copy.includes('overlaps the sofa'), false);
  }
});

test('dragging toward the sofa and wall edges stays in centimetres inside the usable region', () => {
  const region = plannerUsableRegion(380);
  const placement = { id: 'lotus', x: 100, y: 40, w: 96, h: 126, manual: false };
  const towardSofa = movePlannerPlacement(placement, 0, 400, { wallWidthCm: 380 });
  assert.equal(towardSofa.manual, true);
  assert.equal(towardSofa.w, 96);
  assert.equal(towardSofa.h, 126);
  assert.ok(towardSofa.y + towardSofa.h <= region.bottom + 0.05);
  assert.ok(towardSofa.y + towardSofa.h <= region.sofaTop - PLANNER_SOFA_SAFETY_CM + 0.05);

  const left = movePlannerPlacement(placement, -500, 0, { wallWidthCm: 380 });
  assert.equal(left.x, 0);
  const right = movePlannerPlacement(placement, 500, 0, { wallWidthCm: 380 });
  assert.ok(right.x + right.w <= 380 + 0.05);
  const up = movePlannerPlacement(placement, 0, -500, { wallWidthCm: 380 });
  assert.ok(up.y >= region.top - 0.05);
});

test('resizing near the sofa preserves aspect and never enters the clearance', () => {
  const region = plannerUsableRegion(380);
  const hanging = plannerHangingSizeCm(artwork('a', { width: 40, height: 50 }));
  const nearSofa = {
    id: 'a',
    x: 20,
    y: region.bottom - hanging.heightCm - 4,
    w: hanging.widthCm,
    h: hanging.heightCm,
    manual: true,
  };
  const grown = resizePlannerPlacement(nearSofa, hanging.widthCm * 4, {
    wallWidthCm: 380,
    aspect: hanging.hangingAspect,
  });
  assert.equal(Number((grown.w / grown.h).toFixed(6)), Number(hanging.hangingAspect.toFixed(6)));
  assert.ok(grown.y + grown.h <= region.bottom + 0.05);
  assert.ok(grown.h <= region.bottom - nearSofa.y + 0.05);

  const huge = resizePlannerPlacement({
    id: 'b', x: 10, y: region.top, w: 96, h: 126, manual: true,
  }, 900, { wallWidthCm: 380, aspect: 96 / 126 });
  assert.ok(huge.w <= 380);
  assert.ok(huge.y + huge.h <= region.bottom + 0.05);
});

test('layouts stay above the sofa on narrow and wide walls and mixed aspect ratios', () => {
  const mixed = [portrait, landscape, square, hangingItem('tall', 40, 140)];
  for (const wallWidthCm of [200, 380, 800]) {
    for (const layout of ['row', 'grid', 'salon']) {
      const wall = arrangePlannerWall(mixed, { layout, gap: 8, wallWidthCm });
      assertAboveSofa(wall, wallWidthCm);
    }
  }
});

test('impossible hangs stay off the sofa and do not claim success', () => {
  const giants = [
    hangingItem('g1', 160, 180),
    hangingItem('g2', 160, 180),
    hangingItem('g3', 160, 180),
    hangingItem('g4', 160, 180),
    hangingItem('g5', 160, 180),
  ];
  const detailed = arrangePlannerWallDetailed(giants, {
    layout: 'salon',
    gap: 8,
    wallWidthCm: 200,
  });
  assertAboveSofa(detailed.placements, 200);
  assert.equal(detailed.fit.fits, false);
  const copy = plannerArrangementCopy(
    detailed.placements,
    200,
    PLANNER_WALL_HEIGHT_CM,
    detailed.fit,
  );
  assert.match(copy, /too tall|fewer or smaller|wider wall/i);
  assert.equal(copy.includes('sits well'), false);
  assert.equal(copy.includes('overlaps the sofa'), false);
});

test('planner UI uses pointer events, live catalogue, and production cart', () => {
  const component = read('components/gallery-wall-planner.js');
  const page = read('app/(gallery)/planner/page.js');
  const styles = read('app/globals.css');
  const homepage = read('lib/homepage-gallery-technology.js');

  assert.match(component, /'use client'/);
  assert.match(component, /onPointerDown/);
  assert.match(component, /pointermove/);
  assert.match(component, /setPointerCapture/);
  assert.match(component, /planner-resize/);
  assert.match(component, /ArrowLeft/);
  assert.match(component, /addCartItem/);
  assert.match(component, /requireSession/);
  assert.match(component, /localStorage/);
  assert.match(component, /plannerArrangementCopy/);
  assert.match(component, /arrangePlannerWallDetailed/);
  assert.match(component, /className="planner-info"/);
  assert.doesNotMatch(component, /tanjore-1|pichwai-1|#planner/);
  assert.match(page, /listArtworks/);
  assert.match(styles, /\.planner-layout/);
  assert.match(styles, /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  const wallCss = styles.slice(styles.indexOf('.planner-wall'), styles.indexOf('.planner-baseboard'));
  assert.match(wallCss, /width:\s*100%/);
  assert.doesNotMatch(styles, /\.planner-side[\s\S]{0,280}overflow:\s*auto/);
  assert.match(component, /plannerScale\(/);
  assert.match(styles, /\.planner-swatches button\.is-on/);
  assert.match(component, /planner-stage/);
  assert.match(component, /scale-based planning drawing/);
  assert.match(component, /does not reserve/);
  assert.match(homepage, /href: '\/planner'/);
  assert.match(styles, /overflow-x:\s*clip/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
  const feedback = plannerCartFeedback({ added: ['a'], skipped: [], failed: [], unauthorized: false });
  assert.doesNotMatch(feedback.message, /reserv/i);
});
