import { sendSuccess } from '../utils/ApiResponse.js';
import {
  getArtDnaDeck,
  getMyArtDna,
  mergeMyArtDna,
  previewArtDna,
  saveMyArtDna,
} from '../services/art-dna.service.js';

export async function publicArtDnaDeck(_req, res) {
  const data = await getArtDnaDeck();
  return sendSuccess(res, { data });
}

export async function publicArtDnaPreview(req, res) {
  const data = await previewArtDna(req.body);
  return sendSuccess(res, { data });
}

export async function mineGetArtDna(req, res) {
  const data = await getMyArtDna(req.user.id);
  return sendSuccess(res, { data });
}

export async function mineSaveArtDna(req, res) {
  const data = await saveMyArtDna(req.user.id, req.body, { ipAddress: req.ip });
  return sendSuccess(res, { data });
}

export async function mineMergeArtDna(req, res) {
  const data = await mergeMyArtDna(req.user.id, req.body, { ipAddress: req.ip });
  return sendSuccess(res, { data });
}
