import { sendSuccess } from '../utils/ApiResponse.js';
import {
  createCommissionRequest,
  getAdminCommissionRequest,
  getCommissionOptions,
  getMineCommissionRequest,
  listAdminCommissionRequests,
  listMineCommissionRequests,
  patchAdminCommissionRequest,
} from '../services/commission.service.js';

export async function publicCommissionOptions(_req, res) {
  const data = await getCommissionOptions();
  return sendSuccess(res, { data });
}

export async function publicCreateCommission(req, res) {
  const data = await createCommissionRequest(req.body, {
    ipAddress: req.ip,
    actor: req.user ? { userId: req.user.id, email: req.user.email } : null,
  });
  return sendSuccess(res, { statusCode: 201, data });
}

export async function mineListCommissions(req, res) {
  const data = await listMineCommissionRequests(req.user.id);
  return sendSuccess(res, { data });
}

export async function mineGetCommission(req, res) {
  const data = await getMineCommissionRequest(req.user.id, req.params.reference);
  return sendSuccess(res, { data });
}

export async function adminListCommissions(req, res) {
  const data = await listAdminCommissionRequests(req.query);
  return sendSuccess(res, { data });
}

export async function adminGetCommission(req, res) {
  const data = await getAdminCommissionRequest(req.params.id);
  return sendSuccess(res, { data });
}

export async function adminPatchCommission(req, res) {
  const data = await patchAdminCommissionRequest(req.params.id, req.body, {
    actorUserId: req.user.id,
    ipAddress: req.ip,
  });
  return sendSuccess(res, { data });
}
