import { desc, eq } from 'drizzle-orm';
import { env } from '../config/env.js';
import { db } from '../config/database.js';
import {
  artworkImages,
  artworks,
  certificateEvents,
  certificates,
} from '../db/schema/index.js';
import { evaluateCertificateEligibility, selectPrimaryOriginalImage } from '../lib/certificate-eligibility.js';
import {
  buildCertificateFingerprintPayload,
  fingerprintCertificatePayload,
  sha256Hex,
} from '../lib/certificate-fingerprint.js';
import { generateCertificatePublicNumber } from '../lib/certificate-number.js';
import { buildCertificatePdf } from '../lib/certificate-pdf.js';
import {
  mapAdminCertificate,
  mapAdminCertificateEvent,
  mapPublicCertificate,
} from '../lib/certificate-public.js';
import { qrModulesForPayload } from '../lib/qr-code.js';
import {
  CERTIFICATE_DOCUMENT_BUCKET,
  certificateDocumentPath,
  downloadCertificatePdf,
  downloadOriginalImageBytes,
  uploadCertificatePdf,
} from '../lib/certificate-storage.js';
import { certificateVerificationUrl } from '../lib/certificate-verify-url.js';
import { ApiError } from '../utils/ApiError.js';
import { isUniqueViolation } from '../utils/pg-error.js';
import { writeAuditLog } from './audit.service.js';

const NUMBER_ATTEMPTS = 8;

let dependencies = {
  db,
  downloadOriginalImageBytes,
  uploadCertificatePdf,
  downloadCertificatePdf,
  qrModulesForPayload,
  buildCertificatePdf,
  verificationOriginUrl: certificateVerificationUrl,
};

export function setCertificateDependencies(overrides = {}) {
  dependencies = { ...dependencies, ...overrides };
}

export function resetCertificateDependencies() {
  dependencies = {
    db,
    downloadOriginalImageBytes,
    uploadCertificatePdf,
    downloadCertificatePdf,
    qrModulesForPayload,
    buildCertificatePdf,
    verificationOriginUrl: certificateVerificationUrl,
  };
}

async function loadArtwork(artworkId, executor = dependencies.db) {
  const [artwork] = await executor.select().from(artworks).where(eq(artworks.id, artworkId)).limit(1);
  if (!artwork) {
    throw new ApiError(404, 'Artwork not found');
  }
  const images = await executor.select().from(artworkImages).where(eq(artworkImages.artworkId, artworkId));
  return { ...artwork, images };
}

async function loadActiveCertificate(artworkId, executor = dependencies.db) {
  const [row] = await executor
    .select()
    .from(certificates)
    .where(eq(certificates.artworkId, artworkId))
    .orderBy(desc(certificates.issuedAt));
  if (!row) {
    return { active: null, latest: null };
  }
  const active = row.status === 'issued' ? row : null;
  return { active, latest: row };
}

async function loadCertificateById(certificateId, executor = dependencies.db) {
  const [row] = await executor.select().from(certificates).where(eq(certificates.id, certificateId)).limit(1);
  if (!row) {
    throw new ApiError(404, 'Certificate not found');
  }
  return row;
}

async function insertEvent(executor, values) {
  await executor.insert(certificateEvents).values(values);
}

async function uniquePublicNumber(executor) {
  for (let attempt = 0; attempt < NUMBER_ATTEMPTS; attempt += 1) {
    const publicNumber = generateCertificatePublicNumber();
    const [existing] = await executor
      .select({ id: certificates.id })
      .from(certificates)
      .where(eq(certificates.publicNumber, publicNumber))
      .limit(1);
    if (!existing) {
      return publicNumber;
    }
  }
  throw new ApiError(503, 'Certificate numbering is temporarily unavailable.');
}

async function currentImageIntegrity(artwork, certificate) {
  const primary = selectPrimaryOriginalImage(artwork);
  if (!primary) {
    return {
      status: 'missing',
      matchesIssuance: false,
      warning: 'The original primary image is no longer available. The stored fingerprint was not changed.',
    };
  }
  try {
    const bytes = await dependencies.downloadOriginalImageBytes({
      artworkId: artwork.id,
      storagePath: primary.storagePath,
    });
    const currentSha = sha256Hex(bytes);
    if (currentSha !== certificate.imageSha256) {
      return {
        status: 'mismatch',
        matchesIssuance: false,
        warning: 'The current original image does not match the issuance image hash. The stored fingerprint was not changed.',
      };
    }
    return { status: 'match', matchesIssuance: true, warning: null };
  } catch {
    return {
      status: 'unavailable',
      matchesIssuance: false,
      warning: 'The original image could not be hashed for an integrity check. The stored fingerprint was not changed.',
    };
  }
}

async function persistCertificateDocument(certificate, payload, actorUserId) {
  const verifyUrl = dependencies.verificationOriginUrl(certificate.publicNumber, env.FRONTEND_URL);
  if (!verifyUrl) {
    throw new Error('verification-origin-unconfigured');
  }
  const qrModules = await dependencies.qrModulesForPayload(verifyUrl);
  const pdfBuffer = dependencies.buildCertificatePdf({
    payload,
    verifyUrl,
    qrModules,
    issuerName: 'Art Nzuri',
  });
  if (!Buffer.isBuffer(pdfBuffer) || pdfBuffer.subarray(0, 5).toString() !== '%PDF-') {
    throw new Error('invalid-pdf');
  }
  const objectPath = certificateDocumentPath(certificate.artworkId, certificate.id);
  await dependencies.uploadCertificatePdf({
    artworkId: certificate.artworkId,
    objectPath,
    pdfBuffer,
  });
  const [updated] = await dependencies.db
    .update(certificates)
    .set({
      documentStatus: 'ready',
      documentBucket: CERTIFICATE_DOCUMENT_BUCKET,
      documentStoragePath: objectPath,
      documentError: null,
      updatedAt: new Date(),
    })
    .where(eq(certificates.id, certificate.id))
    .returning();
  await insertEvent(dependencies.db, {
    certificateId: certificate.id,
    eventType: certificate.documentStatus === 'pending' ? 'document_generated' : 'document_retried',
    actorUserId,
    metadata: { documentStatus: 'ready' },
  });
  return updated;
}

async function recoverDocumentFailure(certificate, error, actorUserId) {
  const message = error?.message === 'verification-origin-unconfigured'
    ? 'FRONTEND_URL is not a usable public verification origin.'
    : 'The certificate was recorded, but the PDF could not be stored. Retry document generation.';
  const [updated] = await dependencies.db
    .update(certificates)
    .set({
      documentStatus: 'failed',
      documentError: message,
      updatedAt: new Date(),
    })
    .where(eq(certificates.id, certificate.id))
    .returning();
  await insertEvent(dependencies.db, {
    certificateId: certificate.id,
    eventType: 'document_failed',
    actorUserId,
    metadata: { recoverable: true },
  });
  return updated;
}

export async function getArtworkCertificateState(artworkId) {
  const artwork = await loadArtwork(artworkId);
  const { active, latest } = await loadActiveCertificate(artworkId);
  const eligibility = evaluateCertificateEligibility(artwork, { activeCertificate: active });
  let imageIntegrity = null;
  if (latest) {
    imageIntegrity = await currentImageIntegrity(artwork, latest);
  }
  return {
    artworkId,
    artworkStatus: artwork.status,
    eligibility,
    activeCertificate: active ? mapAdminCertificate(active, { eligibility, imageIntegrity }) : null,
    latestCertificate: latest ? mapAdminCertificate(latest, { eligibility, imageIntegrity }) : null,
  };
}

export async function issueCertificate(artworkId, actorUserId, { reissuedFromCertificateId = null, ipAddress = null } = {}) {
  let created;
  let payload;

  try {
    created = await dependencies.db.transaction(async (tx) => {
      await tx.select({ id: artworks.id }).from(artworks).where(eq(artworks.id, artworkId)).for('update');
      const artwork = await loadArtwork(artworkId, tx);
      const { active } = await loadActiveCertificate(artworkId, tx);
      const eligibility = evaluateCertificateEligibility(artwork, { activeCertificate: active });
      if (!eligibility.eligible) {
        throw new ApiError(active ? 409 : 400, eligibility.reason);
      }

      const imageBytes = await dependencies.downloadOriginalImageBytes({
        artworkId,
        storagePath: eligibility.primaryImage.storagePath,
      });
      const imageSha256 = sha256Hex(imageBytes);
      const issuedAt = new Date();
      const publicNumber = await uniquePublicNumber(tx);
      payload = buildCertificateFingerprintPayload({
        artwork,
        certificateNumber: publicNumber,
        imageSha256,
        issuedAt,
      });
      const fingerprint = fingerprintCertificatePayload(payload);
      const [row] = await tx.insert(certificates).values({
        publicNumber,
        artworkId,
        status: 'issued',
        fingerprintSha256: fingerprint.sha256,
        fingerprintPayload: payload,
        imageSha256,
        issuedAt,
        issuedByUserId: actorUserId,
        reissuedFromCertificateId,
        documentStatus: 'pending',
      }).returning();
      await insertEvent(tx, {
        certificateId: row.id,
        eventType: reissuedFromCertificateId ? 'reissued' : 'issued',
        actorUserId,
        metadata: { publicNumber },
      });
      await writeAuditLog({
        actorUserId,
        action: reissuedFromCertificateId ? 'certificate.reissue' : 'certificate.issue',
        entityType: 'certificate',
        entityId: row.id,
        metadata: { artworkId, publicNumber },
        ipAddress,
        executor: tx,
      });
      return row;
    });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (isUniqueViolation(error)) {
      throw new ApiError(409, 'This artwork already has an active certificate.');
    }
    if (String(error?.message || '').includes('trusted-storage-unavailable')
      || String(error?.message || '').includes('original-image-download-failed')) {
      throw new ApiError(503, 'The original artwork image could not be read for issuance.');
    }
    throw error;
  }

  try {
    created = await persistCertificateDocument(created, payload, actorUserId);
  } catch (error) {
    created = await recoverDocumentFailure(created, error, actorUserId);
  }

  const artwork = await loadArtwork(artworkId);
  const eligibility = evaluateCertificateEligibility(artwork, { activeCertificate: created.status === 'issued' ? created : null });
  return mapAdminCertificate(created, {
    eligibility,
    imageIntegrity: { status: 'match', matchesIssuance: true, warning: null },
  });
}

export async function revokeCertificate(certificateId, actorUserId, { reason, ipAddress = null } = {}) {
  const trimmedReason = String(reason || '').trim();
  if (trimmedReason.length < 8) {
    throw new ApiError(400, 'A revocation reason is required.');
  }

  try {
    const revoked = await dependencies.db.transaction(async (tx) => {
      const certificate = await loadCertificateById(certificateId, tx);
      if (certificate.status === 'revoked') {
        throw new ApiError(409, 'This certificate is already revoked.');
      }
      const revokedAt = new Date();
      const [row] = await tx.update(certificates).set({
        status: 'revoked',
        revokedAt,
        revokedByUserId: actorUserId,
        revocationReason: trimmedReason,
        updatedAt: revokedAt,
      }).where(eq(certificates.id, certificateId)).returning();
      await insertEvent(tx, {
        certificateId,
        eventType: 'revoked',
        actorUserId,
        metadata: { reasonLength: trimmedReason.length },
      });
      await writeAuditLog({
        actorUserId,
        action: 'certificate.revoke',
        entityType: 'certificate',
        entityId: certificateId,
        metadata: { artworkId: certificate.artworkId },
        ipAddress,
        executor: tx,
      });
      return row;
    });
    const artwork = await loadArtwork(revoked.artworkId);
    const eligibility = evaluateCertificateEligibility(artwork, { activeCertificate: null });
    return mapAdminCertificate(revoked, { eligibility });
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw error;
  }
}

export async function reissueCertificate(certificateId, actorUserId, { ipAddress = null } = {}) {
  const previous = await loadCertificateById(certificateId);
  if (previous.status !== 'revoked') {
    throw new ApiError(409, 'Revoke the active certificate before reissuing.');
  }
  return issueCertificate(previous.artworkId, actorUserId, {
    reissuedFromCertificateId: previous.id,
    ipAddress,
  });
}

export async function retryCertificateDocument(certificateId, actorUserId) {
  const certificate = await loadCertificateById(certificateId);
  if (certificate.documentStatus === 'ready' && certificate.documentStoragePath) {
    return mapAdminCertificate(certificate);
  }
  try {
    const updated = await persistCertificateDocument(
      certificate,
      certificate.fingerprintPayload,
      actorUserId,
    );
    return mapAdminCertificate(updated);
  } catch (error) {
    const failed = await recoverDocumentFailure(certificate, error, actorUserId);
    throw new ApiError(503, failed.documentError || 'Certificate document generation failed.');
  }
}

export async function getCertificateDetails(certificateId) {
  const certificate = await loadCertificateById(certificateId);
  const artwork = await loadArtwork(certificate.artworkId);
  const { active } = await loadActiveCertificate(certificate.artworkId);
  const eligibility = evaluateCertificateEligibility(artwork, { activeCertificate: active });
  const imageIntegrity = await currentImageIntegrity(artwork, certificate);
  return mapAdminCertificate(certificate, { eligibility, imageIntegrity });
}

export async function listCertificateEvents(certificateId) {
  await loadCertificateById(certificateId);
  const rows = await dependencies.db
    .select()
    .from(certificateEvents)
    .where(eq(certificateEvents.certificateId, certificateId))
    .orderBy(desc(certificateEvents.createdAt));
  return rows.map((row) => mapAdminCertificateEvent({
    ...row,
    metadata: row.metadata && typeof row.metadata === 'object'
      ? Object.fromEntries(
        Object.entries(row.metadata).filter(([key]) => !['reason', 'revocationReason', 'email', 'path', 'storagePath', 'bucket'].includes(key)),
      )
      : null,
  }));
}

export async function streamCertificateDocument(certificateId) {
  const certificate = await loadCertificateById(certificateId);
  if (certificate.documentStatus !== 'ready' || !certificate.documentStoragePath) {
    throw new ApiError(409, 'The certificate PDF is not ready. Retry document generation.');
  }
  try {
    const pdfBuffer = await dependencies.downloadCertificatePdf({
      artworkId: certificate.artworkId,
      objectPath: certificate.documentStoragePath,
    });
    return {
      buffer: pdfBuffer,
      fileName: `art-nzuri-certificate-${certificate.publicNumber}.pdf`,
    };
  } catch {
    throw new ApiError(503, 'The certificate document could not be retrieved.');
  }
}

export async function verifyCertificateByNumber(publicNumber, { verifiedAt = new Date() } = {}) {
  const [certificate] = await dependencies.db
    .select()
    .from(certificates)
    .where(eq(certificates.publicNumber, publicNumber))
    .limit(1);
  if (!certificate) {
    throw new ApiError(404, 'Certificate not found.');
  }
  const [artworkRow] = await dependencies.db
    .select({ id: artworks.id, status: artworks.status })
    .from(artworks)
    .where(eq(artworks.id, certificate.artworkId))
    .limit(1);
  const listingIsPublic = artworkRow?.status === 'published';
  const images = listingIsPublic
    ? await dependencies.db
      .select()
      .from(artworkImages)
      .where(eq(artworkImages.artworkId, certificate.artworkId))
    : [];
  const artwork = { id: certificate.artworkId, images };
  const primary = selectPrimaryOriginalImage(artwork);
  return mapPublicCertificate(certificate, {
    thumbnailStoragePath: listingIsPublic ? (primary?.storagePath || null) : null,
    verifiedAt,
  });
}

export default {
  getArtworkCertificateState,
  issueCertificate,
  revokeCertificate,
  reissueCertificate,
  retryCertificateDocument,
  getCertificateDetails,
  listCertificateEvents,
  streamCertificateDocument,
  verifyCertificateByNumber,
  setCertificateDependencies,
  resetCertificateDependencies,
};
