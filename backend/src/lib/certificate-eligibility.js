import { isArtworkOwnedPath, isUnsafeStoragePath } from './artwork-owned-paths.js';
import { sortArtworkImages } from './artwork-images.js';

export const CERTIFICATE_ISSUE_STATUSES = Object.freeze(['published', 'sold']);

export function isDisplayDerivativePath(storagePath) {
  return String(storagePath || '').toLowerCase().endsWith('.display.webp');
}

export function selectPrimaryOriginalImage(artwork) {
  const images = sortArtworkImages(artwork?.images || []);
  const primary = images.find((image) => image.isPrimary) || null;
  if (!primary) {
    return null;
  }
  const storagePath = String(primary.storagePath || '').replace(/^\/+/, '');
  if (!storagePath || isUnsafeStoragePath(storagePath) || isDisplayDerivativePath(storagePath)) {
    return null;
  }
  if (artwork?.id && !isArtworkOwnedPath(artwork.id, storagePath)) {
    return null;
  }
  return {
    ...primary,
    storagePath,
  };
}

export function evaluateCertificateEligibility(artwork, { activeCertificate = null } = {}) {
  if (!artwork?.id) {
    return { eligible: false, reason: 'Artwork was not found.' };
  }
  if (activeCertificate) {
    return { eligible: false, reason: 'This artwork already has an active certificate.' };
  }
  if (!CERTIFICATE_ISSUE_STATUSES.includes(artwork.status)) {
    return {
      eligible: false,
      reason: artwork.status === 'archived'
        ? 'Archived artworks cannot receive a new certificate.'
        : 'Only published or sold artworks can receive a certificate.',
    };
  }
  const primaryImage = selectPrimaryOriginalImage(artwork);
  if (!primaryImage) {
    return { eligible: false, reason: 'A valid primary original image is required before issuance.' };
  }
  return {
    eligible: true,
    reason: null,
    primaryImage,
  };
}

export default {
  CERTIFICATE_ISSUE_STATUSES,
  isDisplayDerivativePath,
  selectPrimaryOriginalImage,
  evaluateCertificateEligibility,
};
