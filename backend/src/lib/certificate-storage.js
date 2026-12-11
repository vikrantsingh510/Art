import { env } from '../config/env.js';
import { ARTWORK_IMAGE_BUCKET, ARTWORK_MEDIA_BUCKETS, isArtworkOwnedPath } from './artwork-owned-paths.js';
import { getTrustedStorageCredentials } from '../services/artwork-storage-cleanup.js';

export const CERTIFICATE_DOCUMENT_BUCKET = 'artwork-documents';

function encodeObjectPath(objectPath) {
  return String(objectPath)
    .split('/')
    .filter((part) => part.length > 0)
    .map((part) => encodeURIComponent(part))
    .join('/');
}

export function certificateDocumentPath(artworkId, certificateId) {
  return `${artworkId}/certificates/${certificateId}.pdf`;
}

export function publicCatalogueThumbnailPath(storagePath) {
  const clean = String(storagePath || '').replace(/^\/+/, '');
  if (!clean) {
    return null;
  }
  const original = clean.toLowerCase().endsWith('.display.webp')
    ? clean.replace(/\.display\.webp$/i, '')
    : clean;
  return `/media/display/${original.split('/').map(encodeURIComponent).join('/')}`;
}

function storageHeaders(credentials) {
  return {
    Authorization: `Bearer ${credentials.serviceRoleKey}`,
    apikey: credentials.serviceRoleKey,
  };
}

export async function downloadOriginalImageBytes({
  artworkId,
  storagePath,
  credentials = getTrustedStorageCredentials(),
  fetchImpl = globalThis.fetch,
} = {}) {
  if (!credentials) {
    throw new Error('trusted-storage-unavailable');
  }
  if (!isArtworkOwnedPath(artworkId, storagePath)) {
    throw new Error('unowned-image-path');
  }
  const response = await fetchImpl(
    `${credentials.supabaseUrl}/storage/v1/object/${ARTWORK_IMAGE_BUCKET}/${encodeObjectPath(storagePath)}`,
    { headers: storageHeaders(credentials) },
  );
  if (!response.ok) {
    throw new Error('original-image-download-failed');
  }
  return Buffer.from(await response.arrayBuffer());
}

export async function uploadCertificatePdf({
  artworkId,
  objectPath,
  pdfBuffer,
  credentials = getTrustedStorageCredentials(),
  fetchImpl = globalThis.fetch,
} = {}) {
  if (!credentials) {
    throw new Error('trusted-storage-unavailable');
  }
  if (!ARTWORK_MEDIA_BUCKETS.has(CERTIFICATE_DOCUMENT_BUCKET)) {
    throw new Error('invalid-document-bucket');
  }
  if (!isArtworkOwnedPath(artworkId, objectPath)) {
    throw new Error('unowned-document-path');
  }
  const response = await fetchImpl(
    `${credentials.supabaseUrl}/storage/v1/object/${CERTIFICATE_DOCUMENT_BUCKET}/${encodeObjectPath(objectPath)}`,
    {
      method: 'POST',
      headers: {
        ...storageHeaders(credentials),
        'Content-Type': 'application/pdf',
        'x-upsert': 'true',
      },
      body: pdfBuffer,
    },
  );
  if (!response.ok) {
    throw new Error('certificate-pdf-upload-failed');
  }
}

export async function downloadCertificatePdf({
  artworkId,
  objectPath,
  credentials = getTrustedStorageCredentials(),
  fetchImpl = globalThis.fetch,
} = {}) {
  if (!credentials) {
    throw new Error('trusted-storage-unavailable');
  }
  if (!isArtworkOwnedPath(artworkId, objectPath)) {
    throw new Error('unowned-document-path');
  }
  const response = await fetchImpl(
    `${credentials.supabaseUrl}/storage/v1/object/${CERTIFICATE_DOCUMENT_BUCKET}/${encodeObjectPath(objectPath)}`,
    { headers: storageHeaders(credentials) },
  );
  if (!response.ok) {
    throw new Error('certificate-pdf-download-failed');
  }
  return Buffer.from(await response.arrayBuffer());
}

export function storageConfigured() {
  return Boolean(getTrustedStorageCredentials({ supabaseUrl: env.SUPABASE_URL }));
}

export default {
  CERTIFICATE_DOCUMENT_BUCKET,
  certificateDocumentPath,
  publicCatalogueThumbnailPath,
  downloadOriginalImageBytes,
  uploadCertificatePdf,
  downloadCertificatePdf,
};
