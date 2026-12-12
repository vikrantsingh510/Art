import { z } from 'zod';
import {
  ART_FINDER_MOOD_IDS,
  ART_FINDER_ROOM_IDS,
  uniqueMoodTags,
  uniqueRoomTags,
} from '../lib/art-finder.js';
import { ARTWORK_COLOUR_IDS, uniqueColourTags } from '../lib/artwork-classification.js';
import { GUIDED_LOOK_MAX_STEPS, GUIDED_LOOK_STEP_KEY_PATTERN } from '../lib/guided-look.js';
import { paginationQuery } from './common.js';

const artworkColourId = z.string().refine(
  (value) => ARTWORK_COLOUR_IDS.includes(value),
  { message: 'Colour tag must be one of vermilion, indigo, emerald, gold, earth, ivory, noir.' },
);
const colourTagsField = z.array(artworkColourId).transform((tags) => uniqueColourTags(tags));

const artworkStatus = z.enum(['draft', 'published', 'reserved', 'sold', 'archived']);

const guidedLookRegion = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  width: z.number().gt(0).max(1),
  height: z.number().gt(0).max(1),
}).superRefine((value, ctx) => {
  if (value.x + value.width > 1.0001) {
    ctx.addIssue({ code: 'custom', message: 'Guided Look region must stay inside the image.', path: ['x'] });
  }
  if (value.y + value.height > 1.0001) {
    ctx.addIssue({ code: 'custom', message: 'Guided Look region must stay inside the image.', path: ['y'] });
  }
});

const guidedLookStep = z.object({
  id: z.string().trim().max(40).regex(GUIDED_LOOK_STEP_KEY_PATTERN).optional(),
  sortOrder: z.number().int().min(0).max(99).optional(),
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(2000),
  narration: z.string().trim().max(2000).optional().nullable(),
  region: guidedLookRegion,
  zoom: z.number().min(1).max(8).optional().nullable(),
  published: z.boolean().optional(),
});

export const guidedLookConfig = z.object({
  enabled: z.boolean().optional(),
  available: z.boolean().optional(),
  steps: z.array(guidedLookStep).max(GUIDED_LOOK_MAX_STEPS).optional(),
}).nullable();

const moodTagsField = z.array(z.enum(ART_FINDER_MOOD_IDS)).max(ART_FINDER_MOOD_IDS.length)
  .transform((tags) => uniqueMoodTags(tags));
const suitableRoomsField = z.array(z.enum(ART_FINDER_ROOM_IDS)).max(ART_FINDER_ROOM_IDS.length)
  .transform((tags) => uniqueRoomTags(tags));

export const artworkCreateBody = z.object({
  title: z.string().trim().min(1).max(255),
  slug: z.string().trim().min(1).max(255).optional(),
  description: z.string().trim().max(20_000).optional().nullable(),
  story: z.string().trim().max(20_000).optional().nullable(),
  technique: z.string().trim().max(150).optional().nullable(),
  medium: z.string().trim().max(150).optional().nullable().transform((value) => (value === '' ? null : value)),
  material: z.string().trim().max(150).optional().nullable(),
  artistName: z.string().trim().min(1).max(150).optional(),
  artistId: z.string().uuid().nullable().optional(),
  yearCreated: z.number().int().min(1000).max(9999).optional().nullable(),
  width: z.string().or(z.number()).optional().nullable(),
  height: z.string().or(z.number()).optional().nullable(),
  depth: z.string().or(z.number()).optional().nullable(),
  dimensionUnit: z.string().trim().max(10).optional().nullable(),
  pricePaise: z.number().int().min(0),
  currency: z.string().length(3).default('INR'),
  inventoryQuantity: z.number().int().min(0).default(1),
  status: artworkStatus.default('draft'),
  isFeatured: z.boolean().default(false),
  guidedLook: guidedLookConfig.optional(),
  moodTags: moodTagsField.default([]),
  suitableRooms: suitableRoomsField.default([]),
  categoryIds: z.array(z.string().uuid()).default([]),
  collectionIds: z.array(z.string().uuid()).default([]),
  artformIds: z.array(z.string().uuid()).default([]).transform((ids) => [...new Set(ids)]),
  colourTags: colourTagsField.default([]),
});

export const artworkUpdateBody = artworkCreateBody.partial().extend({
  collectionIds: z.array(z.string().uuid()).optional(),
  artformIds: z.array(z.string().uuid()).optional(),
  colourTags: colourTagsField.optional(),
  moodTags: moodTagsField.optional(),
  suitableRooms: suitableRoomsField.optional(),
});

export const artworkListQuery = paginationQuery.extend({
  q: z.string().trim().max(200).optional(),
  status: artworkStatus.optional(),
  categoryId: z.string().uuid().optional(),
  collectionId: z.string().uuid().optional(),
  artistId: z.string().uuid().optional(),
  minPricePaise: z.coerce.number().int().min(0).optional(),
  maxPricePaise: z.coerce.number().int().min(0).optional(),
  featured: z.enum(['true', 'false']).optional(),
  rakingLight: z.enum(['available']).optional(),
  masterpieceStory: z.enum(['available']).optional(),
  handSigns: z.enum(['available']).optional(),
  guidedLook: z.enum(['available']).optional(),
  colourClassification: z.enum(['classified', 'unclassified']).optional(),
  colour: z.preprocess((value) => {
    if (value == null || value === '') {
      return undefined;
    }
    if (Array.isArray(value)) {
      const joined = value.filter(Boolean).join(',');
      return joined || undefined;
    }
    return value;
  }, z.string().trim().max(200).optional()),
  artform: z.preprocess((value) => {
    if (value == null || value === '') {
      return undefined;
    }
    if (Array.isArray(value)) {
      const joined = value.filter(Boolean).join(',');
      return joined || undefined;
    }
    return value;
  }, z.string().trim().max(400).optional()),
});

export const artworkImageBody = z.object({
  storagePath: z.string().trim().min(1).max(1000),
  altText: z.string().trim().max(500).optional().nullable(),
  displayOrder: z.number().int().min(0).optional(),
  isPrimary: z.boolean().default(false),
  mimeType: z.string().trim().max(100).optional().nullable(),
  fileSizeBytes: z.number().int().min(0).optional().nullable(),
});

export const artworkImageReorderBody = z.object({
  imageIds: z.array(z.string().uuid()).min(1).max(5),
  primaryImageId: z.string().uuid().optional().nullable(),
});

export const artworkImageParam = z.object({
  id: z.string().uuid(),
  imageId: z.string().uuid(),
});

export const artworkRakingLightAngles = z.enum(['left', 'center', 'right']);

export const artworkRakingLightBody = z.object({
  storagePath: z.string().trim().min(1).max(1000).refine(
    (value) => !/^https?:\/\//i.test(value),
    { message: 'Raking-light photographs must be stored as Storage object paths, not URLs.' },
  ),
  altText: z.string().trim().max(500).optional().nullable(),
  mimeType: z.string().trim().max(100).optional().nullable(),
  fileSizeBytes: z.number().int().min(0).optional().nullable(),
});

export const artworkRakingLightParam = z.object({
  id: z.string().uuid(),
  angle: artworkRakingLightAngles,
});

export const artworkRakingLightEnabledBody = z.object({
  enabled: z.boolean(),
});

export const artworkMediaBody = z.object({
  mediaType: z.enum(['video', 'certificate', 'document']),
  storageBucket: z.string().trim().min(1).max(100),
  storagePath: z.string().trim().min(1).max(1000),
  originalFilename: z.string().trim().max(255).optional().nullable(),
  mimeType: z.string().trim().max(100).optional().nullable(),
  fileSizeBytes: z.number().int().min(0).optional().nullable(),
  accessLevel: z.enum(['public', 'private']),
  displayOrder: z.number().int().min(0).default(0),
}).superRefine((value, ctx) => {
  if (['certificate', 'document'].includes(value.mediaType) && value.accessLevel !== 'private') {
    ctx.addIssue({
      code: 'custom',
      message: 'Certificates and documents must be private',
      path: ['accessLevel'],
    });
  }
});

export default {
  artworkCreateBody,
  artworkUpdateBody,
  guidedLookConfig,
  artworkListQuery,
  artworkImageBody,
  artworkImageReorderBody,
  artworkImageParam,
  artworkRakingLightBody,
  artworkRakingLightEnabledBody,
  artworkRakingLightParam,
  artworkMediaBody,
};
