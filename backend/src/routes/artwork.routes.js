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
  reorderAdminArtworkImages,
  updateAdminArtwork,
} from '../controllers/artwork.controller.js';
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
  artworkUpdateBody,
} from '../validators/artwork.validators.js';
import { artworkIdParam, uuidParam } from '../validators/common.js';
import { previewCreateBody } from '../validators/preview.validators.js';

const publicRouter = Router();
const adminRouter = Router();

publicRouter.get('/', validate({ query: artworkListQuery }), asyncHandler(listPublicArtworks));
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
