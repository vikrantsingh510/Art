export const MASTERPIECE_STORY_MAX_STEPS = 12;
export const MASTERPIECE_STORY_MIN_REGION = 0.04;
export const MASTERPIECE_STORY_DEFAULT_LABEL = 'Inside a masterpiece';
export const MASTERPIECE_STORY_HEADING_MAX = 160;
export const MASTERPIECE_STORY_DESCRIPTION_MAX = 2000;
export const MASTERPIECE_STORY_INTRO_DESCRIPTION_MAX = 4000;
export const MASTERPIECE_STORY_LABEL_MAX = 80;
export const MASTERPIECE_STORY_FULL_REGION = Object.freeze({
  x: 0,
  y: 0,
  width: 1,
  height: 1,
});

function asNumber(value) {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string' && value.trim()) {
    return Number(value);
  }
  return Number.NaN;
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
  if (next.width < MASTERPIECE_STORY_MIN_REGION || next.height < MASTERPIECE_STORY_MIN_REGION) {
    return `Region must be at least ${MASTERPIECE_STORY_MIN_REGION * 100}% of the artwork on each side.`;
  }
  if (next.width > 1 || next.height > 1) {
    return 'Region cannot exceed the artwork.';
  }
  if (next.x < 0 || next.y < 0 || next.x > 1 || next.y > 1) {
    return 'Region must stay inside the artwork.';
  }
  if (next.x + next.width > 1.000001 || next.y + next.height > 1.000001) {
    return 'Region must stay inside the artwork.';
  }
  return null;
}

export function assertMasterpieceRegion(region) {
  const error = masterpieceRegionError(region);
  if (error) {
    const err = new Error(error);
    err.code = 'MASTERPIECE_REGION_INVALID';
    throw err;
  }
  return parseMasterpieceRegion(region);
}

export function trimMasterpieceText(value, maxLength) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.slice(0, maxLength);
}

export function emptyMasterpieceStory(artworkId = null) {
  return {
    artworkId,
    enabled: false,
    introLabel: MASTERPIECE_STORY_DEFAULT_LABEL,
    introHeading: '',
    introDescription: '',
    steps: [],
    canPublish: false,
    publishErrors: [
      'An introduction heading is required.',
      'An introduction description is required.',
      'At least one story step is required.',
    ],
  };
}

export function masterpiecePublishErrors({ introHeading, introDescription, steps } = {}) {
  const errors = [];
  if (!trimMasterpieceText(introHeading, MASTERPIECE_STORY_HEADING_MAX)) {
    errors.push('An introduction heading is required.');
  }
  if (!trimMasterpieceText(introDescription, MASTERPIECE_STORY_INTRO_DESCRIPTION_MAX)) {
    errors.push('An introduction description is required.');
  }
  const list = Array.isArray(steps) ? steps : [];
  if (list.length === 0) {
    errors.push('At least one story step is required.');
  }
  if (list.length > MASTERPIECE_STORY_MAX_STEPS) {
    errors.push(`A story can have at most ${MASTERPIECE_STORY_MAX_STEPS} steps.`);
  }
  list.forEach((step, index) => {
    if (!trimMasterpieceText(step?.heading, MASTERPIECE_STORY_HEADING_MAX)) {
      errors.push(`Step ${index + 1} needs a heading.`);
    }
    if (!trimMasterpieceText(step?.description, MASTERPIECE_STORY_DESCRIPTION_MAX)) {
      errors.push(`Step ${index + 1} needs a description.`);
    }
    const regionError = masterpieceRegionError(step?.region);
    if (regionError) {
      errors.push(`Step ${index + 1}: ${regionError}`);
    }
  });
  return errors;
}

export function isMasterpieceStoryPublishable(story) {
  return masterpiecePublishErrors(story).length === 0;
}

export function isMasterpieceStoryPubliclyAvailable(story, { artworkPublished = false } = {}) {
  return artworkPublished === true
    && story?.enabled === true
    && isMasterpieceStoryPublishable(story);
}

export function mapMasterpieceStepRow(row) {
  const region = assertMasterpieceRegion({
    x: row.regionX,
    y: row.regionY,
    width: row.regionWidth,
    height: row.regionHeight,
  });
  return {
    id: row.id,
    heading: row.heading,
    description: row.description,
    region,
    displayOrder: Number(row.displayOrder) || 0,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function mapAdminMasterpieceStory(storyRow, stepRows = []) {
  if (!storyRow) {
    return emptyMasterpieceStory();
  }
  const steps = [...stepRows]
    .sort((a, b) => (Number(a.displayOrder) || 0) - (Number(b.displayOrder) || 0))
    .map(mapMasterpieceStepRow);
  const introHeading = storyRow.introHeading || '';
  const introDescription = storyRow.introDescription || '';
  const publishErrors = masterpiecePublishErrors({
    introHeading,
    introDescription,
    steps,
  });
  return {
    id: storyRow.id,
    artworkId: storyRow.artworkId,
    enabled: storyRow.enabled === true,
    introLabel: storyRow.introLabel || MASTERPIECE_STORY_DEFAULT_LABEL,
    introHeading,
    introDescription,
    steps,
    canPublish: publishErrors.length === 0,
    publishErrors,
    createdAt: storyRow.createdAt,
    updatedAt: storyRow.updatedAt,
  };
}

export function mapPublicMasterpieceStory(storyRow, stepRows = [], { artworkPublished = false } = {}) {
  const admin = mapAdminMasterpieceStory(storyRow, stepRows);
  if (!isMasterpieceStoryPubliclyAvailable(admin, { artworkPublished })) {
    return null;
  }
  return {
    label: admin.introLabel || MASTERPIECE_STORY_DEFAULT_LABEL,
    heading: admin.introHeading,
    description: admin.introDescription,
    steps: admin.steps.map((step, index) => ({
      order: index + 1,
      heading: step.heading,
      description: step.description,
      region: step.region,
    })),
  };
}

export function isCompleteMasterpieceStoryAvailable(storyFlag, stepCount) {
  return storyFlag === true && Number(stepCount) > 0;
}

export default {
  MASTERPIECE_STORY_MAX_STEPS,
  MASTERPIECE_STORY_MIN_REGION,
  MASTERPIECE_STORY_DEFAULT_LABEL,
  MASTERPIECE_STORY_FULL_REGION,
  parseMasterpieceRegion,
  masterpieceRegionError,
  assertMasterpieceRegion,
  masterpiecePublishErrors,
  isMasterpieceStoryPublishable,
  isMasterpieceStoryPubliclyAvailable,
  mapAdminMasterpieceStory,
  mapPublicMasterpieceStory,
  emptyMasterpieceStory,
};
