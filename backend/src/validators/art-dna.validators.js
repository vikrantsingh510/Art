import { z } from 'zod';

const artworkId = z.string().uuid();

export const artDnaVoteIdsBody = z.object({
  likedIds: z.array(artworkId).max(48).default([]),
  passedIds: z.array(artworkId).max(48).default([]),
}).strict();
