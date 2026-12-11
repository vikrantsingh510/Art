import { artworkStorefrontImageUrl, primaryArtworkImage } from './media.js';
import {
  MASTERPIECE_MAX_STEPS,
  isValidMasterpieceRegion,
  parseMasterpieceRegion,
} from './masterpiece-region.js';

export const INSIDE_A_MASTERPIECE_FEATURE_ID = 'inside-a-masterpiece';
export const MASTERPIECE_STORY_DEFAULT_LABEL = 'Inside a masterpiece';

export function masterpieceStoryHref(artworkId) {
  if (!artworkId) {
    return null;
  }
  return `/artwork/${artworkId}/inside`;
}

export function masterpieceStoryHomepageHref(artwork) {
  if (!artwork?.id || artwork.masterpieceStoryAvailable !== true) {
    return null;
  }
  if (!artworkStorefrontImageUrl(artwork, primaryArtworkImage(artwork))) {
    return null;
  }
  return masterpieceStoryHref(artwork.id);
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

export function masterpiecePublishErrors(story = {}) {
  const errors = [];
  if (!trimMasterpieceText(story.introHeading, 160)) {
    errors.push('An introduction heading is required.');
  }
  if (!trimMasterpieceText(story.introDescription, 4000)) {
    errors.push('An introduction description is required.');
  }
  const steps = Array.isArray(story.steps) ? story.steps : [];
  if (steps.length === 0) {
    errors.push('At least one story step is required.');
  }
  if (steps.length > MASTERPIECE_MAX_STEPS) {
    errors.push(`A story can have at most ${MASTERPIECE_MAX_STEPS} steps.`);
  }
  steps.forEach((step, index) => {
    if (!trimMasterpieceText(step?.heading, 160)) {
      errors.push(`Step ${index + 1} needs a heading.`);
    }
    if (!trimMasterpieceText(step?.description, 2000)) {
      errors.push(`Step ${index + 1} needs a description.`);
    }
    if (!isValidMasterpieceRegion(step?.region)) {
      errors.push(`Step ${index + 1} needs a valid region on the artwork.`);
    }
  });
  return errors;
}

export function isMasterpieceStoryComplete(story) {
  return masterpiecePublishErrors(story).length === 0;
}

export function newMasterpieceStep(partial = {}) {
  return {
    clientId: partial.clientId || `draft-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    id: partial.id || null,
    heading: partial.heading || '',
    description: partial.description || '',
    region: parseMasterpieceRegion(partial.region),
  };
}

export function stepsForApi(steps) {
  return (Array.isArray(steps) ? steps : []).map((step) => ({
    ...(step.id ? { id: step.id } : {}),
    heading: trimMasterpieceText(step.heading, 160),
    description: trimMasterpieceText(step.description, 2000),
    region: parseMasterpieceRegion(step.region),
  }));
}

export function storyFromAdminPayload(payload, artworkId) {
  const source = payload && typeof payload === 'object' ? payload : {};
  const steps = Array.isArray(source.steps)
    ? source.steps.map((step) => newMasterpieceStep(step))
    : [];
  return {
    artworkId: source.artworkId || artworkId || null,
    enabled: source.enabled === true,
    introLabel: source.introLabel || MASTERPIECE_STORY_DEFAULT_LABEL,
    introHeading: source.introHeading || '',
    introDescription: source.introDescription || '',
    steps,
    canPublish: source.canPublish === true,
    publishErrors: Array.isArray(source.publishErrors) ? source.publishErrors : masterpiecePublishErrors({
      introHeading: source.introHeading,
      introDescription: source.introDescription,
      steps,
    }),
  };
}

export function publicStoryFromEditorState(story) {
  const steps = (Array.isArray(story?.steps) ? story.steps : [])
    .filter((step) => isValidMasterpieceRegion(step.region)
      && trimMasterpieceText(step.heading, 160)
      && trimMasterpieceText(step.description, 2000))
    .map((step, index) => ({
      order: index + 1,
      heading: trimMasterpieceText(step.heading, 160),
      description: trimMasterpieceText(step.description, 2000),
      region: parseMasterpieceRegion(step.region),
    }));
  return {
    label: trimMasterpieceText(story?.introLabel, 80) || MASTERPIECE_STORY_DEFAULT_LABEL,
    heading: trimMasterpieceText(story?.introHeading, 160),
    description: trimMasterpieceText(story?.introDescription, 4000),
    steps,
  };
}

export function artworkAspectRatio(artwork) {
  const width = Number(artwork?.width);
  const height = Number(artwork?.height);
  if (width > 0 && height > 0) {
    return width / height;
  }
  return null;
}
