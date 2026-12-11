import { Router } from 'express';
import {
  adminCertificateDetails,
  adminCertificateEvents,
  adminDownloadCertificateDocument,
  adminReissueCertificate,
  adminRetryCertificateDocument,
  adminRevokeCertificate,
  publicVerifyCertificate,
} from '../controllers/certificate.controller.js';
import { enforceCertificateVerifyThrottle } from '../middlewares/certificate-verify-throttle.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { uuidParam } from '../validators/common.js';
import {
  certificatePublicNumberParam,
  certificateRevokeBody,
} from '../validators/certificate.validators.js';

const publicRouter = Router();
const adminRouter = Router();

publicRouter.get(
  '/:publicNumber',
  enforceCertificateVerifyThrottle,
  validate({ params: certificatePublicNumberParam }),
  asyncHandler(publicVerifyCertificate),
);

adminRouter.get(
  '/:id',
  validate({ params: uuidParam }),
  asyncHandler(adminCertificateDetails),
);
adminRouter.get(
  '/:id/events',
  validate({ params: uuidParam }),
  asyncHandler(adminCertificateEvents),
);
adminRouter.post(
  '/:id/revoke',
  validate({ params: uuidParam, body: certificateRevokeBody }),
  asyncHandler(adminRevokeCertificate),
);
adminRouter.post(
  '/:id/reissue',
  validate({ params: uuidParam }),
  asyncHandler(adminReissueCertificate),
);
adminRouter.post(
  '/:id/document',
  validate({ params: uuidParam }),
  asyncHandler(adminRetryCertificateDocument),
);
adminRouter.get(
  '/:id/document',
  validate({ params: uuidParam }),
  asyncHandler(adminDownloadCertificateDocument),
);

export { publicRouter as certificatePublicRouter, adminRouter as certificateAdminRouter };
export default publicRouter;
