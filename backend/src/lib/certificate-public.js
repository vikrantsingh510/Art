import { publicCatalogueThumbnailPath } from './certificate-storage.js';

export function mapPublicCertificate(certificate, { thumbnailStoragePath = null, verifiedAt = new Date() } = {}) {
  const payload = certificate?.fingerprintPayload || {};
  const verificationStatus = certificate?.status === 'revoked' ? 'REVOKED' : 'VALID';
  const common = {
    verificationStatus,
    certificateNumber: certificate.publicNumber,
    issuedAt: certificate.issuedAt,
    verifiedAt: verifiedAt instanceof Date ? verifiedAt.toISOString() : verifiedAt,
  };

  if (verificationStatus === 'REVOKED') {
    return {
      ...common,
      revokedAt: certificate.revokedAt,
    };
  }

  return {
    ...common,
    artworkTitle: payload.title || null,
    artistName: payload.artistName || null,
    medium: payload.medium || null,
    dimensions: payload.dimensions || null,
    thumbnailUrl: thumbnailStoragePath ? publicCatalogueThumbnailPath(thumbnailStoragePath) : null,
  };
}

export function mapAdminCertificate(certificate, { eligibility = null, imageIntegrity = null } = {}) {
  const payload = certificate?.fingerprintPayload || {};
  return {
    id: certificate.id,
    publicNumber: certificate.publicNumber,
    artworkId: certificate.artworkId,
    status: certificate.status,
    issuedAt: certificate.issuedAt,
    revokedAt: certificate.revokedAt || null,
    revocationReason: certificate.revocationReason || null,
    documentStatus: certificate.documentStatus,
    documentReady: certificate.documentStatus === 'ready',
    fingerprintSha256: certificate.fingerprintSha256,
    fingerprintSummary: payload,
    imageSha256: certificate.imageSha256,
    reissuedFromCertificateId: certificate.reissuedFromCertificateId || null,
    eligibility,
    imageIntegrity,
  };
}

export function mapAdminCertificateEvent(event) {
  return {
    id: event.id,
    eventType: event.eventType,
    createdAt: event.createdAt,
    metadata: event.metadata || null,
  };
}

export default {
  mapPublicCertificate,
  mapAdminCertificate,
  mapAdminCertificateEvent,
};
