import { z } from 'zod';
import {
  MASTERPIECE_STORY_DESCRIPTION_MAX,
  MASTERPIECE_STORY_HEADING_MAX,
  MASTERPIECE_STORY_INTRO_DESCRIPTION_MAX,
  MASTERPIECE_STORY_LABEL_MAX,
  MASTERPIECE_STORY_MAX_STEPS,
  MASTERPIECE_STORY_MIN_REGION,
} from '../lib/artwork-masterpiece-story.js';

const regionBody = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  width: z.number().gt(0).max(1),
  height: z.number().gt(0).max(1),
}).superRefine((value, ctx) => {
  if (value.width < MASTERPIECE_STORY_MIN_REGION || value.height < MASTERPIECE_STORY_MIN_REGION) {
    ctx.addIssue({
      code: 'custom',
      message: `Region must be at least ${MASTERPIECE_STORY_MIN_REGION * 100}% of the artwork on each side.`,
      path: ['width'],
    });
  }
  if (value.x + value.width > 1.000001) {
    ctx.addIssue({
      code: 'custom',
      message: 'Region must stay inside the artwork.',
      path: ['x'],
    });
  }
  if (value.y + value.height > 1.000001) {
    ctx.addIssue({
      code: 'custom',
      message: 'Region must stay inside the artwork.',
      path: ['y'],
    });
  }
});

const stepFields = {
  heading: z.string().trim().min(1).max(MASTERPIECE_STORY_HEADING_MAX),
  description: z.string().trim().min(1).max(MASTERPIECE_STORY_DESCRIPTION_MAX),
  region: regionBody,
};

export const masterpieceStoryStepBody = z.object(stepFields);

export const masterpieceStoryStepPatchBody = z.object({
  heading: z.string().trim().min(1).max(MASTERPIECE_STORY_HEADING_MAX).optional(),
  description: z.string().trim().min(1).max(MASTERPIECE_STORY_DESCRIPTION_MAX).optional(),
  region: regionBody.optional(),
}).refine((value) => value.heading || value.description || value.region, {
  message: 'Provide a heading, description, or region to update.',
});

export const masterpieceStoryPutBody = z.object({
  enabled: z.boolean().optional().default(false),
  introLabel: z.string().trim().max(MASTERPIECE_STORY_LABEL_MAX).nullable().optional(),
  introHeading: z.string().trim().max(MASTERPIECE_STORY_HEADING_MAX).optional().default(''),
  introDescription: z.string().trim().max(MASTERPIECE_STORY_INTRO_DESCRIPTION_MAX).optional().default(''),
  steps: z.array(z.object({
    id: z.string().uuid().optional(),
    ...stepFields,
  })).max(MASTERPIECE_STORY_MAX_STEPS).optional().default([]),
});

export const masterpieceStoryPatchBody = z.object({
  enabled: z.boolean().optional(),
  introLabel: z.string().trim().max(MASTERPIECE_STORY_LABEL_MAX).nullable().optional(),
  introHeading: z.string().trim().max(MASTERPIECE_STORY_HEADING_MAX).optional(),
  introDescription: z.string().trim().max(MASTERPIECE_STORY_INTRO_DESCRIPTION_MAX).optional(),
}).refine((value) => Object.keys(value).length > 0, {
  message: 'Provide at least one field to update.',
});

export const masterpieceStoryReorderBody = z.object({
  stepIds: z.array(z.string().uuid()).min(1).max(MASTERPIECE_STORY_MAX_STEPS),
});

export const masterpieceStoryStepParam = z.object({
  id: z.string().uuid(),
  stepId: z.string().uuid(),
});

export default {
  masterpieceStoryPutBody,
  masterpieceStoryPatchBody,
  masterpieceStoryStepBody,
  masterpieceStoryStepPatchBody,
  masterpieceStoryReorderBody,
  masterpieceStoryStepParam,
};
