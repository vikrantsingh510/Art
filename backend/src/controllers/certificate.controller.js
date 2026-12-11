import { sendSuccess } from '../utils/ApiResponse.js';
import {
  getArtworkCertificateState,
  getCertificateDetails,
  issueCertificate,
  listCertificateEvents,
  reissueCertificate,
  retryCertificateDocument,
  revokeCertificate,
  streamCertificateDocument,
  verifyCertificateByNumber,
} from '../services/certificate.service.js';

function actorIp(req) {
  return req.ip || null;
}

export async function adminArtworkCertificate(req, res) {
  const data = await getArtworkCertificateState(req.params.id);
  return sendSuccess(res, { data });
}

export async function adminIssueArtworkCertificate(req, res) {
  const data = await issueCertificate(req.params.id, req.user.id, { ipAddress: actorIp(req) });
  return sendSuccess(res, { statusCode: 201, data });
}

export async function adminCertificateDetails(req, res) {
  const data = await getCertificateDetails(req.params.id);
  return sendSuccess(res, { data });
}

export async function adminCertificateEvents(req, res) {
  const data = await listCertificateEvents(req.params.id);
  return sendSuccess(res, { data });
}

export async function adminRevokeCertificate(req, res) {
  const data = await revokeCertificate(req.params.id, req.user.id, {
    reason: req.body.reason,
    ipAddress: actorIp(req),
  });
  return sendSuccess(res, { data });
}

export async function adminReissueCertificate(req, res) {
  const data = await reissueCertificate(req.params.id, req.user.id, { ipAddress: actorIp(req) });
  return sendSuccess(res, { statusCode: 201, data });
}

export async function adminRetryCertificateDocument(req, res) {
  const data = await retryCertificateDocument(req.params.id, req.user.id);
  return sendSuccess(res, { data });
}

export async function adminDownloadCertificateDocument(req, res) {
  const { buffer, fileName } = await streamCertificateDocument(req.params.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  return res.status(200).send(buffer);
}

export async function publicVerifyCertificate(req, res) {
  const data = await verifyCertificateByNumber(req.params.publicNumber);
  return sendSuccess(res, { data });
}

export default {
  adminArtworkCertificate,
  adminIssueArtworkCertificate,
  adminCertificateDetails,
  adminCertificateEvents,
  adminRevokeCertificate,
  adminReissueCertificate,
  adminRetryCertificateDocument,
  adminDownloadCertificateDocument,
  publicVerifyCertificate,
};
