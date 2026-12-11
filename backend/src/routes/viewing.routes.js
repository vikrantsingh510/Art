import { Router } from 'express';
import {
  adminApproveBooking,
  adminCancelBooking,
  adminCompleteBooking,
  adminCreateException,
  adminDeleteException,
  adminGetBooking,
  adminGoogleConnect,
  adminListAvailability,
  adminListBookings,
  adminRejectBooking,
  adminReplaceHours,
  adminRescheduleBooking,
  googleCallback,
  mineCancelBooking,
  mineGetBooking,
  mineListBookings,
  mineRescheduleBooking,
  publicAvailability,
  publicCancelBooking,
  publicCreateBooking,
  publicGetBooking,
  publicRescheduleBooking,
} from '../controllers/viewing.controller.js';
import { viewingRateLimit } from '../middlewares/viewing-rate-limit.middleware.js';
import { optionalAuth, requireAuth } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { asyncHandler } from '../utils/async-handler.js';
import { uuidParam } from '../validators/common.js';
import {
  viewingAdminListQuery,
  viewingBookingCreateBody,
  viewingExceptionBody,
  viewingGoogleCallbackQuery,
  viewingAvailabilityPutBody,
  viewingManageQuery,
  viewingModeQuery,
  viewingReferenceParam,
  viewingMineRescheduleBody,
  viewingPublicCancelBody,
  viewingPublicRescheduleBody,
  viewingRejectBody,
  viewingRescheduleBody,
} from '../validators/viewing.validators.js';

export const viewingPublicRouter = Router();
export const viewingAdminRouter = Router();

viewingPublicRouter.get(
  '/google/callback',
  validate({ query: viewingGoogleCallbackQuery }),
  asyncHandler(googleCallback),
);

viewingPublicRouter.get(
  '/availability',
  viewingRateLimit({ windowMs: 60_000, max: 40 }),
  validate({ query: viewingModeQuery }),
  asyncHandler(publicAvailability),
);

viewingPublicRouter.post(
  '/bookings',
  viewingRateLimit({ windowMs: 60_000, max: 8 }),
  optionalAuth,
  validate({ body: viewingBookingCreateBody }),
  asyncHandler(publicCreateBooking),
);

viewingPublicRouter.get(
  '/mine',
  requireAuth,
  asyncHandler(mineListBookings),
);
viewingPublicRouter.get(
  '/mine/:reference',
  requireAuth,
  validate({ params: viewingReferenceParam }),
  asyncHandler(mineGetBooking),
);
viewingPublicRouter.post(
  '/mine/:reference/cancel',
  requireAuth,
  validate({ params: viewingReferenceParam }),
  asyncHandler(mineCancelBooking),
);
viewingPublicRouter.post(
  '/mine/:reference/reschedule',
  requireAuth,
  validate({ params: viewingReferenceParam, body: viewingMineRescheduleBody }),
  asyncHandler(mineRescheduleBooking),
);

viewingPublicRouter.get(
  '/bookings/:reference',
  viewingRateLimit({ windowMs: 60_000, max: 20 }),
  validate({ params: viewingReferenceParam, query: viewingManageQuery }),
  asyncHandler(publicGetBooking),
);

viewingPublicRouter.post(
  '/bookings/:reference/cancel',
  viewingRateLimit({ windowMs: 60_000, max: 10 }),
  validate({ params: viewingReferenceParam, body: viewingPublicCancelBody }),
  asyncHandler(publicCancelBooking),
);

viewingPublicRouter.post(
  '/bookings/:reference/reschedule',
  viewingRateLimit({ windowMs: 60_000, max: 10 }),
  validate({ params: viewingReferenceParam, body: viewingPublicRescheduleBody }),
  asyncHandler(publicRescheduleBooking),
);

viewingAdminRouter.get(
  '/bookings',
  validate({ query: viewingAdminListQuery }),
  asyncHandler(adminListBookings),
);
viewingAdminRouter.get(
  '/bookings/:id',
  validate({ params: uuidParam }),
  asyncHandler(adminGetBooking),
);
viewingAdminRouter.post(
  '/bookings/:id/approve',
  validate({ params: uuidParam }),
  asyncHandler(adminApproveBooking),
);
viewingAdminRouter.post(
  '/bookings/:id/reject',
  validate({ params: uuidParam, body: viewingRejectBody }),
  asyncHandler(adminRejectBooking),
);
viewingAdminRouter.post(
  '/bookings/:id/cancel',
  validate({ params: uuidParam, body: viewingRejectBody }),
  asyncHandler(adminCancelBooking),
);
viewingAdminRouter.post(
  '/bookings/:id/reschedule',
  validate({ params: uuidParam, body: viewingRescheduleBody }),
  asyncHandler(adminRescheduleBooking),
);
viewingAdminRouter.post(
  '/bookings/:id/complete',
  validate({ params: uuidParam }),
  asyncHandler(adminCompleteBooking),
);
viewingAdminRouter.get(
  '/availability',
  asyncHandler(adminListAvailability),
);
viewingAdminRouter.put(
  '/availability',
  validate({ body: viewingAvailabilityPutBody }),
  asyncHandler(adminReplaceHours),
);
viewingAdminRouter.post(
  '/availability/exceptions',
  validate({ body: viewingExceptionBody }),
  asyncHandler(adminCreateException),
);
viewingAdminRouter.delete(
  '/availability/exceptions/:id',
  validate({ params: uuidParam }),
  asyncHandler(adminDeleteException),
);
viewingAdminRouter.get(
  '/calendar/connect',
  asyncHandler(adminGoogleConnect),
);

export default viewingPublicRouter;
