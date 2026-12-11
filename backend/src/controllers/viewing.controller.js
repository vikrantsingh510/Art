import { sendSuccess } from '../utils/ApiResponse.js';
import {
  approveAdminBooking,
  cancelAdminBooking,
  cancelMineBooking,
  cancelPublicBooking,
  completeAdminBooking,
  createAdminException,
  createPublicBooking,
  deleteAdminException,
  getAdminBooking,
  getMineBooking,
  getPublicAvailability,
  getPublicBooking,
  listMineBookings,
  googleConnectUrl,
  googleOAuthCallback,
  listAdminAvailability,
  listAdminBookings,
  rejectAdminBooking,
  replaceAdminHours,
  rescheduleAdminBooking,
  rescheduleMineBooking,
  reschedulePublicBooking,
} from '../services/viewing.service.js';
import { env } from '../config/env.js';

function actor(req) {
  return {
    actorUserId: req.user?.id,
    ipAddress: req.ip,
  };
}

export async function publicAvailability(req, res) {
  const data = await getPublicAvailability(req.query);
  return sendSuccess(res, { data });
}

export async function publicCreateBooking(req, res) {
  const data = await createPublicBooking(req.body, {
    ipAddress: req.ip,
    actor: req.user ? { userId: req.user.id, email: req.user.email } : null,
  });
  return sendSuccess(res, { statusCode: 201, data });
}

export async function publicGetBooking(req, res) {
  const token = req.query.token;
  const data = await getPublicBooking(req.params.reference, token);
  return sendSuccess(res, { data });
}

export async function publicCancelBooking(req, res) {
  const token = req.body.token || req.query.token;
  const data = await cancelPublicBooking(req.params.reference, token, {
    reason: req.body.reason,
    ipAddress: req.ip,
  });
  return sendSuccess(res, { data });
}

export async function publicRescheduleBooking(req, res) {
  const token = req.body.token || req.query.token;
  const data = await reschedulePublicBooking(req.params.reference, token, {
    startsAt: req.body.startsAt,
    ipAddress: req.ip,
  });
  return sendSuccess(res, { data });
}

export async function mineListBookings(req, res) {
  const data = await listMineBookings(req.user);
  return sendSuccess(res, { data });
}

export async function mineGetBooking(req, res) {
  const data = await getMineBooking(req.user, req.params.reference);
  return sendSuccess(res, { data });
}

export async function mineCancelBooking(req, res) {
  const data = await cancelMineBooking(req.user, req.params.reference, {
    reason: req.body.reason,
    ipAddress: req.ip,
  });
  return sendSuccess(res, { data });
}

export async function mineRescheduleBooking(req, res) {
  const data = await rescheduleMineBooking(req.user, req.params.reference, {
    startsAt: req.body.startsAt,
    ipAddress: req.ip,
  });
  return sendSuccess(res, { data });
}

export async function googleCallback(req, res) {
  await googleOAuthCallback(req.query);
  const origin = String(env.FRONTEND_URL || '').replace(/\/$/, '');
  return res.redirect(`${origin}/admin/viewings/availability?connected=salon`);
}

export async function adminListBookings(req, res) {
  const data = await listAdminBookings(req.query);
  return sendSuccess(res, { data });
}

export async function adminGetBooking(req, res) {
  const data = await getAdminBooking(req.params.id);
  return sendSuccess(res, { data });
}

export async function adminApproveBooking(req, res) {
  const data = await approveAdminBooking(req.params.id, actor(req));
  return sendSuccess(res, { data });
}

export async function adminRejectBooking(req, res) {
  const data = await rejectAdminBooking(req.params.id, { ...actor(req), reason: req.body.reason });
  return sendSuccess(res, { data });
}

export async function adminCancelBooking(req, res) {
  const data = await cancelAdminBooking(req.params.id, { ...actor(req), reason: req.body.reason });
  return sendSuccess(res, { data });
}

export async function adminRescheduleBooking(req, res) {
  const data = await rescheduleAdminBooking(req.params.id, {
    ...actor(req),
    startsAt: req.body.startsAt,
  });
  return sendSuccess(res, { data });
}

export async function adminCompleteBooking(req, res) {
  const data = await completeAdminBooking(req.params.id, actor(req));
  return sendSuccess(res, { data });
}

export async function adminListAvailability(req, res) {
  const data = await listAdminAvailability();
  return sendSuccess(res, { data });
}

export async function adminReplaceHours(req, res) {
  const data = await replaceAdminHours(req.body.mode, req.body.hours, actor(req));
  return sendSuccess(res, { data });
}

export async function adminCreateException(req, res) {
  const data = await createAdminException(req.body, actor(req));
  return sendSuccess(res, { statusCode: 201, data });
}

export async function adminDeleteException(req, res) {
  const data = await deleteAdminException(req.params.id, actor(req));
  return sendSuccess(res, { data });
}

export async function adminGoogleConnect(req, res) {
  const data = await googleConnectUrl(req.user.id);
  return sendSuccess(res, { data });
}
