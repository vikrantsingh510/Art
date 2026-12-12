import { Router } from 'express';
import {
  adminGetCommission,
  adminListCommissions,
  adminPatchCommission,
  mineGetCommission,
  mineListCommissions,
  publicCommissionOptions,
  publicCreateCommission,
} from '../controllers/commission.controller.js';
import { commissionRateLimit } from '../middlewares/commission-rate-limit.middleware.js';
import { optionalAuth, requireAuth } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { uuidParam } from '../validators/common.js';
import {
  commissionAdminListQuery,
  commissionAdminPatchBody,
  commissionCreateBody,
  commissionReferenceParam,
} from '../validators/commission.validators.js';

export const commissionPublicRouter = Router();
export const commissionAdminRouter = Router();

commissionPublicRouter.get(
  '/options',
  asyncHandler(publicCommissionOptions),
);

commissionPublicRouter.post(
  '/',
  commissionRateLimit({ windowMs: 60_000, max: 8 }),
  optionalAuth,
  validate({ body: commissionCreateBody }),
  asyncHandler(publicCreateCommission),
);

commissionPublicRouter.get(
  '/mine',
  requireAuth,
  asyncHandler(mineListCommissions),
);

commissionPublicRouter.get(
  '/mine/:reference',
  requireAuth,
  validate({ params: commissionReferenceParam }),
  asyncHandler(mineGetCommission),
);

commissionAdminRouter.get(
  '/',
  validate({ query: commissionAdminListQuery }),
  asyncHandler(adminListCommissions),
);

commissionAdminRouter.get(
  '/:id',
  validate({ params: uuidParam }),
  asyncHandler(adminGetCommission),
);

commissionAdminRouter.patch(
  '/:id',
  validate({ params: uuidParam, body: commissionAdminPatchBody }),
  asyncHandler(adminPatchCommission),
);

export default commissionPublicRouter;
