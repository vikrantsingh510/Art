import { Router } from 'express';
import {
  mineGetArtDna,
  mineMergeArtDna,
  mineSaveArtDna,
  publicArtDnaDeck,
  publicArtDnaPreview,
} from '../controllers/art-dna.controller.js';
import { artDnaRateLimit } from '../middlewares/art-dna-rate-limit.middleware.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { artDnaVoteIdsBody } from '../validators/art-dna.validators.js';

export const artDnaPublicRouter = Router();

artDnaPublicRouter.get(
  '/deck',
  asyncHandler(publicArtDnaDeck),
);

artDnaPublicRouter.post(
  '/preview',
  artDnaRateLimit({ windowMs: 60_000, max: 30 }),
  validate({ body: artDnaVoteIdsBody }),
  asyncHandler(publicArtDnaPreview),
);

artDnaPublicRouter.get(
  '/me',
  requireAuth,
  asyncHandler(mineGetArtDna),
);

artDnaPublicRouter.put(
  '/me',
  requireAuth,
  validate({ body: artDnaVoteIdsBody }),
  asyncHandler(mineSaveArtDna),
);

artDnaPublicRouter.post(
  '/me/merge',
  requireAuth,
  validate({ body: artDnaVoteIdsBody }),
  asyncHandler(mineMergeArtDna),
);

export default artDnaPublicRouter;
