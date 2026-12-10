import { sizeGuideArtworkCm } from './ar-assets/storefront.js';
import { formatDimensions } from './format.js';
import { formatInrFromPaise } from './money.js';

export const PLANNER_ROUTE = '/planner';
export const PLANNER_STORAGE_KEY = 'nz_gallery_planner';
export const PLANNER_STORAGE_VERSION = 1;

export const PLANNER_WALL_HEIGHT_CM = 290;
export const PLANNER_SOFA_WIDTH_CM = 220;
export const PLANNER_SOFA_HEIGHT_CM = 85;
export const PLANNER_BASEBOARD_CM = 8;
export const PLANNER_PERSON_HEIGHT_CM = 170;
export const PLANNER_FRAME_ALLOWANCE_CM = 6;
export const PLANNER_MIN_HANGING_CM = 15;
export const PLANNER_DEFAULT_CENTER_CM = 150;
export const PLANNER_SOFA_CLEARANCE_CM = 110;

export const PLANNER_WALL_WIDTH = { min: 200, max: 800, step: 10, default: 380 };
export const PLANNER_GAP = { min: 3, max: 25, step: 1, default: 8 };

export const PLANNER_LAYOUTS = [
  { id: 'row', label: 'Row' },
  { id: 'grid', label: 'Grid' },
  { id: 'salon', label: 'Salon hang' },
];

export const PLANNER_WALL_COLOURS = [
  '#ece6dd',
  '#f6f4f0',
  '#c9b79c',
  '#2f3a36',
  '#3b2430',
  '#1f2633',
];

export const PLANNER_DARK_WALLS = new Set(['#2f3a36', '#3b2430', '#1f2633']);

export const PLANNER_PRESETS = [
  {
    id: 'gilded-trio',
    label: 'Gilded trio',
    layout: 'row',
    count: 3,
    categoryHints: ['tanjore', 'miniature', 'gold', 'gilded'],
  },
  {
    id: 'forest-salon',
    label: 'Forest salon',
    layout: 'salon',
    count: 5,
    categoryHints: ['gond', 'warli', 'madhubani', 'kalighat', 'forest'],
  },
  {
    id: 'mithila-grid',
    label: 'Mithila grid',
    layout: 'grid',
    count: 4,
    categoryHints: ['madhubani', 'mithila', 'kalighat'],
  },
  {
    id: 'mirror-pair',
    label: 'Mirror pair',
    layout: 'row',
    count: 2,
    categoryHints: ['lippan', 'mirror'],
  },
];

export function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, number));
}

export function snapNumber(value, { min, max, step, default: fallback }) {
  const clamped = clampNumber(value, min, max, fallback);
  const snapped = min + Math.round((clamped - min) / step) * step;
  return clampNumber(snapped, min, max, fallback);
}

export function isPlannerLayout(value) {
  return PLANNER_LAYOUTS.some((item) => item.id === value);
}

export function isPlannerWallColour(value) {
  return PLANNER_WALL_COLOURS.includes(String(value || '').toLowerCase())
    || PLANNER_WALL_COLOURS.includes(String(value || ''));
}

export function plannerHangingSizeCm(artwork) {
  const physical = sizeGuideArtworkCm(artwork);
  if (!physical) {
    return null;
  }
  return {
    artworkWidthCm: physical.widthCm,
    artworkHeightCm: physical.heightCm,
    widthCm: physical.widthCm + PLANNER_FRAME_ALLOWANCE_CM,
    heightCm: physical.heightCm + PLANNER_FRAME_ALLOWANCE_CM,
    aspect: physical.widthCm / physical.heightCm,
    hangingAspect:
      (physical.widthCm + PLANNER_FRAME_ALLOWANCE_CM)
      / (physical.heightCm + PLANNER_FRAME_ALLOWANCE_CM),
  };
}

export function isPlannerEligible(artwork) {
  return Boolean(
    artwork?.id
    && artwork.status === 'published'
    && plannerHangingSizeCm(artwork),
  );
}

export function artworkSearchText(artwork) {
  const categories = Array.isArray(artwork?.categories)
    ? artwork.categories.map((item) => item?.name || item?.slug || '').join(' ')
    : '';
  return [
    artwork?.title,
    artwork?.medium,
    artwork?.technique,
    artwork?.material,
    artwork?.description,
    categories,
  ].join(' ').toLowerCase();
}

export function artworkMatchesHints(artwork, hints = []) {
  const haystack = artworkSearchText(artwork);
  return hints.some((hint) => haystack.includes(String(hint).toLowerCase()));
}

export function plannerEligibleArtworks(artworks) {
  return (Array.isArray(artworks) ? artworks : []).filter(isPlannerEligible);
}

export function resolvePlannerPreset(preset, artworks) {
  const eligible = plannerEligibleArtworks(artworks);
  const hinted = eligible.filter((artwork) => artworkMatchesHints(artwork, preset.categoryHints));
  const seen = new Set();
  const pool = [];
  for (const artwork of [...hinted, ...eligible]) {
    if (seen.has(artwork.id)) {
      continue;
    }
    seen.add(artwork.id);
    pool.push(artwork);
  }
  const selected = pool.slice(0, preset.count);
  return {
    id: preset.id,
    label: preset.label,
    layout: preset.layout,
    ids: selected.map((artwork) => artwork.id),
    requested: preset.count,
    found: selected.length,
    limited: selected.length < preset.count,
  };
}

function layoutRow(items, gap) {
  const total = items.reduce((sum, item) => sum + item.w, 0) + gap * Math.max(0, items.length - 1);
  let x = -total / 2;
  return items.map((item) => {
    const placed = { ...item, x, y: -item.h / 2 };
    x += item.w + gap;
    return placed;
  });
}

function layoutGrid(items, gap) {
  const columns = Math.ceil(Math.sqrt(items.length));
  const rows = Math.ceil(items.length / columns);
  const cellW = Math.max(...items.map((item) => item.w));
  const cellH = Math.max(...items.map((item) => item.h));
  const totalW = columns * cellW + (columns - 1) * gap;
  const totalH = rows * cellH + (rows - 1) * gap;
  return items.map((item, index) => {
    const cx = -totalW / 2 + (index % columns) * (cellW + gap) + cellW / 2;
    const cy = -totalH / 2 + Math.floor(index / columns) * (cellH + gap) + cellH / 2;
    return { ...item, x: cx - item.w / 2, y: cy - item.h / 2 };
  });
}

function layoutSalon(items, gap) {
  const [main, ...rest] = items;
  const out = [{ ...main, x: -main.w / 2, y: -main.h / 2 }];
  let left = -main.w / 2;
  let right = main.w / 2;
  let columnIndex = 0;
  for (let index = 0; index < rest.length; index += 2) {
    const column = rest.slice(index, index + 2);
    const columnW = Math.max(...column.map((item) => item.w));
    const columnH = column.reduce((sum, item) => sum + item.h, 0) + gap * (column.length - 1);
    const placeRight = columnIndex % 2 === 0;
    const x0 = placeRight ? right + gap : left - gap - columnW;
    let y = -columnH / 2;
    column.forEach((item) => {
      out.push({ ...item, x: x0 + (columnW - item.w) / 2, y });
      y += item.h + gap;
    });
    if (placeRight) {
      right = x0 + columnW;
    } else {
      left = x0;
    }
    columnIndex += 1;
  }
  return out;
}

export function layoutPlannerItems(items, layout, gap) {
  if (!items.length) {
    return [];
  }
  if (layout === 'grid') {
    return layoutGrid(items, gap);
  }
  if (layout === 'salon') {
    return layoutSalon(items, gap);
  }
  return layoutRow(items, gap);
}

export function plannerVerticalCenterCm(placed, wallHeightCm = PLANNER_WALL_HEIGHT_CM) {
  if (!placed.length) {
    return PLANNER_DEFAULT_CENTER_CM;
  }
  const minY = Math.min(...placed.map((item) => item.y));
  const maxY = Math.max(...placed.map((item) => item.y + item.h));
  let center = PLANNER_DEFAULT_CENTER_CM;
  if (center - maxY < PLANNER_SOFA_CLEARANCE_CM) {
    center = PLANNER_SOFA_CLEARANCE_CM + maxY;
  }
  if (center - minY > wallHeightCm - 6) {
    center = wallHeightCm - 6 + minY;
  }
  return center;
}

export function toWallPlacements(centered, wallWidthCm, wallHeightCm = PLANNER_WALL_HEIGHT_CM) {
  const center = plannerVerticalCenterCm(centered, wallHeightCm);
  return centered.map((item) => ({
    id: item.id,
    x: wallWidthCm / 2 + item.x,
    y: wallHeightCm - center + item.y,
    w: item.w,
    h: item.h,
    manual: false,
  }));
}

export function arrangePlannerWall(items, { layout, gap, wallWidthCm, wallHeightCm = PLANNER_WALL_HEIGHT_CM }) {
  return toWallPlacements(layoutPlannerItems(items, layout, gap), wallWidthCm, wallHeightCm);
}

export function sofaClearanceTopCm(wallHeightCm = PLANNER_WALL_HEIGHT_CM) {
  return wallHeightCm - PLANNER_BASEBOARD_CM - PLANNER_SOFA_HEIGHT_CM;
}

export function constrainPlannerPlacement(placement, {
  wallWidthCm,
  wallHeightCm = PLANNER_WALL_HEIGHT_CM,
  keepAboveSofa = true,
} = {}) {
  const width = Math.max(PLANNER_MIN_HANGING_CM, Number(placement.w) || PLANNER_MIN_HANGING_CM);
  const height = Math.max(PLANNER_MIN_HANGING_CM, Number(placement.h) || PLANNER_MIN_HANGING_CM);
  const maxW = Math.max(PLANNER_MIN_HANGING_CM, wallWidthCm);
  const sofaTop = sofaClearanceTopCm(wallHeightCm);
  const maxH = Math.max(
    PLANNER_MIN_HANGING_CM,
    keepAboveSofa ? sofaTop : wallHeightCm,
  );
  const w = Math.min(width, maxW);
  const h = Math.min(height, maxH);
  const maxX = Math.max(0, wallWidthCm - w);
  const maxY = Math.max(0, (keepAboveSofa ? sofaTop : wallHeightCm) - h);
  return {
    id: placement.id,
    x: clampNumber(placement.x, 0, maxX, 0),
    y: clampNumber(placement.y, 0, maxY, 0),
    w,
    h,
    manual: Boolean(placement.manual),
  };
}

export function movePlannerPlacement(placement, dx, dy, bounds) {
  return constrainPlannerPlacement({
    ...placement,
    x: placement.x + dx,
    y: placement.y + dy,
    manual: true,
  }, bounds);
}

export function resizePlannerPlacement(placement, nextWidth, {
  wallWidthCm,
  wallHeightCm = PLANNER_WALL_HEIGHT_CM,
  aspect,
} = {}) {
  const ratio = aspect || (placement.w / placement.h);
  const safeRatio = ratio > 0 ? ratio : 1;
  let width = Number(nextWidth);
  if (!Number.isFinite(width)) {
    width = placement.w;
  }
  let height = width / safeRatio;
  const sofaTop = sofaClearanceTopCm(wallHeightCm);
  const maxW = Math.max(PLANNER_MIN_HANGING_CM, wallWidthCm - Math.max(0, placement.x));
  const maxH = Math.max(PLANNER_MIN_HANGING_CM, sofaTop - Math.max(0, placement.y));
  if (width > maxW) {
    width = maxW;
    height = width / safeRatio;
  }
  if (height > maxH) {
    height = maxH;
    width = height * safeRatio;
  }
  if (width < PLANNER_MIN_HANGING_CM) {
    width = PLANNER_MIN_HANGING_CM;
    height = width / safeRatio;
  }
  if (height < PLANNER_MIN_HANGING_CM) {
    height = PLANNER_MIN_HANGING_CM;
    width = height * safeRatio;
  }
  return constrainPlannerPlacement({
    ...placement,
    w: width,
    h: height,
    manual: true,
  }, { wallWidthCm, wallHeightCm });
}

export function plannerScale(wallWidthPx, wallWidthCm) {
  if (!(wallWidthPx > 0) || !(wallWidthCm > 0)) {
    return 0;
  }
  return wallWidthPx / wallWidthCm;
}

export function plannerContainScale(
  availWidthPx,
  availHeightPx,
  wallWidthCm,
  wallHeightCm = PLANNER_WALL_HEIGHT_CM,
) {
  if (!(availWidthPx > 0) || !(availHeightPx > 0) || !(wallWidthCm > 0) || !(wallHeightCm > 0)) {
    return 0;
  }
  return Math.min(availWidthPx / wallWidthCm, availHeightPx / wallHeightCm);
}

export function cmToPx(cm, scale) {
  return cm * scale;
}

export function pxToCm(px, scale) {
  if (!(scale > 0)) {
    return 0;
  }
  return px / scale;
}

export function arrangementBounds(placements) {
  if (!placements.length) {
    return null;
  }
  const minX = Math.min(...placements.map((item) => item.x));
  const maxX = Math.max(...placements.map((item) => item.x + item.w));
  const minY = Math.min(...placements.map((item) => item.y));
  const maxY = Math.max(...placements.map((item) => item.y + item.h));
  return {
    widthCm: maxX - minX,
    heightCm: maxY - minY,
    minX,
    maxX,
    minY,
    maxY,
  };
}

export function plannerArrangementCopy(placements, wallWidthCm, wallHeightCm = PLANNER_WALL_HEIGHT_CM) {
  if (!placements.length) {
    return 'Add works to start your gallery wall.';
  }
  const bounds = arrangementBounds(placements);
  const centerFromFloor = wallHeightCm - (bounds.minY + bounds.maxY) / 2;
  const bottomFromFloor = wallHeightCm - bounds.maxY;
  let copy = `Arrangement ${(bounds.widthCm / 100).toFixed(2)} m wide × ${(bounds.heightCm / 100).toFixed(2)} m high, centred ${Math.round(centerFromFloor)} cm above the floor. `;
  if (bottomFromFloor < 100) {
    copy += 'The works come down close to the sofa: try fewer or smaller pieces, or a row. ';
  }
  if (bounds.widthCm > wallWidthCm * 0.85) {
    copy += 'This is wide for the wall: try a grid, fewer works or a wider wall.';
  } else if (bounds.widthCm < 150) {
    copy += 'Tip: above a 2.2 m sofa, a wall of about 1.5 m wide feels balanced — add a work or two.';
  } else {
    copy += 'Above a 2.2 m sofa, this sits well at about two-thirds of its width.';
  }
  return copy;
}

export function plannerPriceTotalPaise(artworks) {
  return (Array.isArray(artworks) ? artworks : []).reduce((sum, artwork) => {
    const price = Number(artwork?.pricePaise);
    return sum + (Number.isFinite(price) ? price : 0);
  }, 0);
}

export function plannerOptionLabel(artwork) {
  const size = formatDimensions(artwork) || 'Size not catalogued';
  const artist = artwork.artistName ? ` · ${artwork.artistName}` : '';
  return `${artwork.title}${artist} — ${size} · ${formatInrFromPaise(artwork.pricePaise)}`;
}

export function createPlannerState() {
  return {
    ids: [],
    layout: 'salon',
    wall: PLANNER_WALL_WIDTH.default,
    gap: PLANNER_GAP.default,
    wc: PLANNER_WALL_COLOURS[0],
    placements: [],
  };
}

export function serializePlannerState(state) {
  return {
    version: PLANNER_STORAGE_VERSION,
    ids: Array.isArray(state.ids) ? state.ids.filter(Boolean) : [],
    layout: isPlannerLayout(state.layout) ? state.layout : 'salon',
    wall: snapNumber(state.wall, PLANNER_WALL_WIDTH),
    gap: snapNumber(state.gap, PLANNER_GAP),
    wc: isPlannerWallColour(state.wc) ? state.wc : PLANNER_WALL_COLOURS[0],
    placements: (state.placements || []).map((item) => ({
      id: item.id,
      x: Number(item.x),
      y: Number(item.y),
      w: Number(item.w),
      h: Number(item.h),
      manual: Boolean(item.manual),
    })),
  };
}

export function readPlannerState(storage) {
  try {
    const raw = storage?.getItem?.(PLANNER_STORAGE_KEY);
    if (!raw) {
      return createPlannerState();
    }
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== PLANNER_STORAGE_VERSION) {
      return createPlannerState();
    }
    return serializePlannerState(parsed);
  } catch {
    return createPlannerState();
  }
}

export function writePlannerState(storage, state) {
  try {
    storage?.setItem?.(PLANNER_STORAGE_KEY, JSON.stringify(serializePlannerState(state)));
    return true;
  } catch {
    return false;
  }
}

export function hydratePlannerState(saved, artworks, {
  wallHeightCm = PLANNER_WALL_HEIGHT_CM,
} = {}) {
  const eligible = plannerEligibleArtworks(artworks);
  const byId = new Map(eligible.map((artwork) => [artwork.id, artwork]));
  const ids = (saved?.ids || []).filter((id) => byId.has(id));
  const wall = snapNumber(saved?.wall, PLANNER_WALL_WIDTH);
  const gap = snapNumber(saved?.gap, PLANNER_GAP);
  const layout = isPlannerLayout(saved?.layout) ? saved.layout : 'salon';
  const wc = isPlannerWallColour(saved?.wc) ? saved.wc : PLANNER_WALL_COLOURS[0];
  const savedPlacements = new Map((saved?.placements || []).map((item) => [item.id, item]));
  const hangingItems = ids.map((id) => {
    const size = plannerHangingSizeCm(byId.get(id));
    return { id, w: size.widthCm, h: size.heightCm };
  });
  const arranged = arrangePlannerWall(hangingItems, { layout, gap, wallWidthCm: wall, wallHeightCm });
  const placements = arranged.map((item) => {
    const override = savedPlacements.get(item.id);
    if (!override || !override.manual) {
      return item;
    }
    return constrainPlannerPlacement({
      id: item.id,
      x: override.x,
      y: override.y,
      w: override.w || item.w,
      h: override.h || item.h,
      manual: true,
    }, { wallWidthCm: wall, wallHeightCm });
  });
  return {
    ids,
    layout,
    wall,
    gap,
    wc,
    placements,
    dropped: (saved?.ids || []).filter((id) => !byId.has(id)),
  };
}

export function buildPlannerItems(ids, artworks) {
  const byId = new Map(plannerEligibleArtworks(artworks).map((artwork) => [artwork.id, artwork]));
  return ids.map((id) => {
    const artwork = byId.get(id);
    if (!artwork) {
      return null;
    }
    const size = plannerHangingSizeCm(artwork);
    return { id, artwork, w: size.widthCm, h: size.heightCm, aspect: size.hangingAspect };
  }).filter(Boolean);
}

export function relayoutPlanner(ids, artworks, { layout, gap, wall, placements = [] }) {
  const items = buildPlannerItems(ids, artworks);
  const nextLayout = arrangePlannerWall(items, {
    layout,
    gap,
    wallWidthCm: wall,
  });
  const previous = new Map((placements || []).map((item) => [item.id, item]));
  return nextLayout.map((item) => {
    const current = previous.get(item.id);
    if (current?.manual) {
      return constrainPlannerPlacement({ ...current, id: item.id }, { wallWidthCm: wall });
    }
    return item;
  });
}

export async function addPlannerArtworksToCart(artworks, addItem) {
  const results = { added: [], skipped: [], failed: [], unauthorized: false };
  for (const artwork of artworks) {
    if (!artwork?.isPurchasable) {
      results.skipped.push({
        id: artwork?.id,
        title: artwork?.title,
        reason: 'unavailable',
      });
      continue;
    }
    try {
      await addItem(artwork.id);
      results.added.push(artwork.id);
    } catch (error) {
      if (error?.status === 401) {
        results.unauthorized = true;
        results.failed.push({ id: artwork.id, title: artwork.title, message: error.message });
        return results;
      }
      results.failed.push({
        id: artwork.id,
        title: artwork.title,
        message: error?.message || 'Could not add this work to the bag.',
      });
    }
  }
  return results;
}

export function plannerCartFeedback(results) {
  if (results.unauthorized) {
    return { type: 'info', message: 'Sign in to add these works to your bag.' };
  }
  const added = results.added.length;
  const skipped = results.skipped.length;
  const failed = results.failed.length;
  if (added && !failed && !skipped) {
    return { type: 'success', message: added === 1 ? 'Added to your collector bag.' : `Added ${added} works to your collector bag.` };
  }
  if (added && (failed || skipped)) {
    return {
      type: 'warning',
      message: `Added ${added}. ${skipped ? `${skipped} unavailable. ` : ''}${failed ? `${failed} could not be added.` : ''}`.trim(),
    };
  }
  if (skipped && !failed) {
    return { type: 'error', message: 'None of the selected works are currently available for acquisition.' };
  }
  if (failed) {
    return { type: 'error', message: results.failed[0]?.message || 'The bag could not be updated.' };
  }
  return { type: 'info', message: 'Select a work before adding to the bag.' };
}
