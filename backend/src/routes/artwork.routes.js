import { Router } from 'express';
import {
  addAdminArtworkImage,
  addAdminArtworkMedia,
  archiveAdminArtwork,
  createAdminArtwork,
  deleteAdminArtworkPermanently,
  getPublicArtwork,
  listAdminArtworks,
  listPublicArtworks,
  removeAdminArtworkImage,
  removeAdminArtworkRakingImage,
  reorderAdminArtworkImages,
  replaceAdminArtworkHandSigns,
  updateAdminArtwork,
  updateAdminArtworkRakingLightEnabled,
  upsertAdminArtworkRakingImage,
} from '../controllers/artwork.controller.js';
import {
  deleteAdminArtworkMasterpieceStoryStep,
  getAdminArtworkMasterpieceStory,
  getPublicArtworkMasterpieceStory,
  patchAdminArtworkMasterpieceStory,
  patchAdminArtworkMasterpieceStoryStep,
  postAdminArtworkMasterpieceStoryStep,
  putAdminArtworkMasterpieceStory,
  putAdminArtworkMasterpieceStoryOrder,
} from '../controllers/artwork-masterpiece-story.controller.js';
import {
  adminArtworkCertificate,
  adminIssueArtworkCertificate,
} from '../controllers/certificate.controller.js';
import { createPreview, listPreviews } from '../controllers/preview.controller.js';
import { optionalAuth, requireAuth } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import {
  artworkCreateBody,
  artworkImageBody,
  artworkImageParam,
  artworkImageReorderBody,
  artworkListQuery,
  artworkMediaBody,
  artworkRakingLightBody,
  artworkRakingLightEnabledBody,
  artworkRakingLightParam,
  artworkUpdateBody,
} from '../validators/artwork.validators.js';
import { artworkHandSignsPutBody } from '../validators/artwork-hand-signs.validators.js';
import {
  masterpieceStoryPatchBody,
  masterpieceStoryPutBody,
  masterpieceStoryReorderBody,
  masterpieceStoryStepBody,
  masterpieceStoryStepParam,
  masterpieceStoryStepPatchBody,
} from '../validators/artwork-masterpiece-story.validators.js';
import { artworkIdParam, uuidParam } from '../validators/common.js';
import { previewCreateBody } from '../validators/preview.validators.js';

const publicRouter = Router();
const adminRouter = Router();

publicRouter.get('/', validate({ query: artworkListQuery }), asyncHandler(listPublicArtworks));
publicRouter.get(
  '/:id/masterpiece-story',
  validate({ params: uuidParam }),
  asyncHandler(getPublicArtworkMasterpieceStory),
);
publicRouter.get('/:id', optionalAuth, validate({ params: uuidParam }), asyncHandler(getPublicArtwork));
publicRouter.get(
  '/:artworkId/previews',
  requireAuth,
  validate({ params: artworkIdParam }),
  asyncHandler(listPreviews),
);
publicRouter.post(
  '/:artworkId/previews',
  requireAuth,
  validate({ params: artworkIdParam, body: previewCreateBody }),
  asyncHandler(createPreview),
);

adminRouter.get('/', validate({ query: artworkListQuery }), asyncHandler(listAdminArtworks));
adminRouter.post('/', validate({ body: artworkCreateBody }), asyncHandler(createAdminArtwork));
adminRouter.patch('/:id', validate({ params: uuidParam, body: artworkUpdateBody }), asyncHandler(updateAdminArtwork));
adminRouter.delete('/:id/permanent', validate({ params: uuidParam }), asyncHandler(deleteAdminArtworkPermanently));
adminRouter.delete('/:id', validate({ params: uuidParam }), asyncHandler(archiveAdminArtwork));
adminRouter.post(
  '/:id/images',
  validate({ params: uuidParam, body: artworkImageBody }),
  asyncHandler(addAdminArtworkImage),
);
adminRouter.patch(
  '/:id/images/order',
  validate({ params: uuidParam, body: artworkImageReorderBody }),
  asyncHandler(reorderAdminArtworkImages),
);
adminRouter.delete(
  '/:id/images/:imageId',
  validate({ params: artworkImageParam }),
  asyncHandler(removeAdminArtworkImage),
);
adminRouter.patch(
  '/:id/raking-light',
  validate({ params: uuidParam, body: artworkRakingLightEnabledBody }),
  asyncHandler(updateAdminArtworkRakingLightEnabled),
);
adminRouter.put(
  '/:id/raking-light/:angle',
  validate({ params: artworkRakingLightParam, body: artworkRakingLightBody }),
  asyncHandler(upsertAdminArtworkRakingImage),
);
adminRouter.delete(
  '/:id/raking-light/:angle',
  validate({ params: artworkRakingLightParam }),
  asyncHandler(removeAdminArtworkRakingImage),
);
adminRouter.put(
  '/:id/hand-signs',
  validate({ params: uuidParam, body: artworkHandSignsPutBody }),
  asyncHandler(replaceAdminArtworkHandSigns),
);
adminRouter.get(
  '/:id/masterpiece-story',
  validate({ params: uuidParam }),
  asyncHandler(getAdminArtworkMasterpieceStory),
);
adminRouter.put(
  '/:id/masterpiece-story',
  validate({ params: uuidParam, body: masterpieceStoryPutBody }),
  asyncHandler(putAdminArtworkMasterpieceStory),
);
adminRouter.patch(
  '/:id/masterpiece-story',
  validate({ params: uuidParam, body: masterpieceStoryPatchBody }),
  asyncHandler(patchAdminArtworkMasterpieceStory),
);
adminRouter.post(
  '/:id/masterpiece-story/steps',
  validate({ params: uuidParam, body: masterpieceStoryStepBody }),
  asyncHandler(postAdminArtworkMasterpieceStoryStep),
);
adminRouter.put(
  '/:id/masterpiece-story/steps/order',
  validate({ params: uuidParam, body: masterpieceStoryReorderBody }),
  asyncHandler(putAdminArtworkMasterpieceStoryOrder),
);
adminRouter.patch(
  '/:id/masterpiece-story/steps/:stepId',
  validate({ params: masterpieceStoryStepParam, body: masterpieceStoryStepPatchBody }),
  asyncHandler(patchAdminArtworkMasterpieceStoryStep),
);
adminRouter.delete(
  '/:id/masterpiece-story/steps/:stepId',
  validate({ params: masterpieceStoryStepParam }),
  asyncHandler(deleteAdminArtworkMasterpieceStoryStep),
);
adminRouter.post(
  '/:id/media',
  validate({ params: uuidParam, body: artworkMediaBody }),
  asyncHandler(addAdminArtworkMedia),
);
adminRouter.get(
  '/:id/certificate',
  validate({ params: uuidParam }),
  asyncHandler(adminArtworkCertificate),
);
adminRouter.post(
  '/:id/certificate',
  validate({ params: uuidParam }),
  asyncHandler(adminIssueArtworkCertificate),
);

export { publicRouter as artworkPublicRouter, adminRouter as artworkAdminRouter };
export default publicRouter;
