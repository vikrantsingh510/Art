import { z } from 'zod';
import { HAND_SIGN_KEY_PATTERN, HAND_SIGN_MAX_POINTS } from '../lib/artwork-hand-signs.js';

const optionalUuid = z.string().uuid().optional().nullable();
const optionalPath = z.string().trim().max(1000).optional().nullable();

export const artworkHandSignPointBody = z.object({
  id: optionalUuid,
  key: z.string().trim().min(1).max(64).regex(HAND_SIGN_KEY_PATTERN, {
    message: 'Inspection point key must be a lowercase slug.',
  }).optional(),
  x: z.coerce.number().min(0).max(100),
  y: z.coerce.number().min(0).max(100),
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(4000),
  detailStoragePath: optionalPath.refine(
    (value) => value == null || value === '' || !/^https?:\/\//i.test(value),
    { message: 'Inspection detail images must be stored as Storage object paths, not URLs.' },
  ),
  published: z.boolean().optional().default(false),
  sortOrder: z.number().int().min(0).max(99).optional(),
});

export const artworkHandSignsPutBody = z.object({
  points: z.array(artworkHandSignPointBody).max(HAND_SIGN_MAX_POINTS),
});

export default {
  artworkHandSignPointBody,
  artworkHandSignsPutBody,
};
