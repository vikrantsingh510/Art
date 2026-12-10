import { publicStorageUrl } from './media.js';

const COVER_UNIQUE_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const EXT_MAP = {
  jpg: 'jpg',
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
  avif: 'avif',
};

export function artformCoverExtension(fileName) {
  const ext = String(fileName || 'cover.jpg')
    .split('.')
    .pop()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return EXT_MAP[ext] || 'jpg';
}

export function artformCoverStoragePath(
  artformId,
  fileName,
  uniqueId = globalThis.crypto.randomUUID(),
) {
  const ext = artformCoverExtension(fileName);
  const id = COVER_UNIQUE_ID.test(uniqueId) ? String(uniqueId).toLowerCase() : globalThis.crypto.randomUUID();
  return `artforms/${artformId}/cover-${id}.${ext}`;
}

export function isArtformCoverPath(artformId, storagePath) {
  const value = String(storagePath || '');
  const prefix = `artforms/${artformId}/cover`;
  return value === prefix
    || value.startsWith(`${prefix}.`)
    || value.startsWith(`${prefix}-`);
}

export function artformCoverCacheBust(updatedAt) {
  if (updatedAt == null || updatedAt === '') {
    return null;
  }
  const value = updatedAt instanceof Date ? updatedAt.toISOString() : String(updatedAt).trim();
  return value || null;
}

export function artformDedicatedCoverUrl(storagePath, updatedAt, { publicUrl = publicStorageUrl } = {}) {
  if (!storagePath || /^https?:\/\//i.test(storagePath)) {
    return null;
  }
  const base = publicUrl(storagePath);
  if (!base) {
    return null;
  }
  const version = artformCoverCacheBust(updatedAt);
  if (!version) {
    return base;
  }
  return `${base}${base.includes('?') ? '&' : '?'}v=${encodeURIComponent(version)}`;
}
