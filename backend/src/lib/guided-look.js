import { sql } from 'drizzle-orm';
import { artworks } from '../db/schema/artworks.schema.js';

export const GUIDED_LOOK_MAX_STEPS = 12;
export const GUIDED_LOOK_STEP_KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const GUIDED_LOOK_FULL_REGION = { x: 0, y: 0, width: 1, height: 1 };

export function clampGuidedLookNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, number));
}

export function clampGuidedLookRegion(region) {
  if (!region || typeof region !== 'object') {
    return { ...GUIDED_LOOK_FULL_REGION };
  }
  let width = clampGuidedLookNumber(region.width, 0.05, 1, 1);
  let height = clampGuidedLookNumber(region.height, 0.05, 1, 1);
  let x = clampGuidedLookNumber(region.x, 0, 1, 0);
  let y = clampGuidedLookNumber(region.y, 0, 1, 0);
  if (x + width > 1) {
    x = Math.max(0, 1 - width);
    width = Math.min(width, 1 - x);
  }
  if (y + height > 1) {
    y = Math.max(0, 1 - height);
    height = Math.min(height, 1 - y);
  }
  if (!(width > 0) || !(height > 0)) {
    return { ...GUIDED_LOOK_FULL_REGION };
  }
  return { x, y, width, height };
}

export function normalizeGuidedLookStepId(value, fallback) {
  const raw = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  if (GUIDED_LOOK_STEP_KEY_PATTERN.test(raw)) {
    return raw;
  }
  return fallback;
}

function mapStep(step, index) {
  const title = String(step?.title || '').trim();
  const description = String(step?.description || '').trim();
  if (!title || !description) {
    return null;
  }
  const narration = String(step?.narration || '').trim();
  return {
    id: normalizeGuidedLookStepId(step?.id, `stop-${index + 1}`),
    sortOrder: Number.isInteger(step?.sortOrder) ? step.sortOrder : index,
    title,
    description,
    narration: narration || null,
    region: clampGuidedLookRegion(step?.region),
    published: step?.published === true,
  };
}

export function parseGuidedLookConfig(raw) {
  if (!raw || typeof raw !== 'object') {
    return { steps: [] };
  }
  const list = Array.isArray(raw.steps) ? raw.steps : [];
  const seen = new Set();
  const steps = [];
  list.forEach((step, index) => {
    const mapped = mapStep(step, index);
    if (!mapped) {
      return;
    }
    let id = mapped.id;
    let suffix = 2;
    while (seen.has(id)) {
      id = normalizeGuidedLookStepId(`${mapped.id}-${suffix}`, `stop-${index + 1}-${suffix}`);
      suffix += 1;
    }
    seen.add(id);
    steps.push({ ...mapped, id });
  });
  steps.sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
  return { steps: steps.slice(0, GUIDED_LOOK_MAX_STEPS) };
}

export function serializeGuidedLookConfig(raw) {
  const parsed = parseGuidedLookConfig(raw);
  if (!parsed.steps.length) {
    return null;
  }
  return {
    steps: parsed.steps.map((step, index) => ({
      id: step.id,
      sortOrder: index,
      title: step.title,
      description: step.description,
      narration: step.narration,
      region: step.region,
      published: step.published === true,
    })),
  };
}

export function publicGuidedLook(raw) {
  const steps = parseGuidedLookConfig(raw).steps
    .filter((step) => step.published === true)
    .map((step, index) => ({
      id: step.id,
      sortOrder: index,
      title: step.title,
      description: step.description,
      narration: step.narration,
      region: step.region,
    }));
  if (!steps.length) {
    return null;
  }
  return {
    available: true,
    steps,
  };
}

export function adminGuidedLook(raw) {
  const steps = parseGuidedLookConfig(raw).steps;
  return {
    available: steps.some((step) => step.published === true),
    steps,
  };
}

export function guidedLookAvailableFilter() {
  return sql`(
    ${artworks.guidedLook} is not null
    and jsonb_typeof(${artworks.guidedLook}->'steps') = 'array'
    and exists (
      select 1
      from jsonb_array_elements(${artworks.guidedLook}->'steps') as gl_step
      where coalesce((gl_step->>'published')::boolean, false) is true
        and length(trim(both from coalesce(gl_step->>'title', ''))) > 0
        and length(trim(both from coalesce(gl_step->>'description', ''))) > 0
    )
  )`;
}

export default {
  GUIDED_LOOK_MAX_STEPS,
  GUIDED_LOOK_STEP_KEY_PATTERN,
  GUIDED_LOOK_FULL_REGION,
  clampGuidedLookNumber,
  clampGuidedLookRegion,
  normalizeGuidedLookStepId,
  parseGuidedLookConfig,
  serializeGuidedLookConfig,
  publicGuidedLook,
  adminGuidedLook,
  guidedLookAvailableFilter,
};
