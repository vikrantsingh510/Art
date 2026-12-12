import { ApiError } from '../utils/ApiError.js';
import { isArtworkOwnedPath, isUnsafeStoragePath } from './artwork-owned-paths.js';

const HTTP_PATH = /^https?:\/\//i;
export const HAND_SIGN_KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const HAND_SIGN_MAX_POINTS = 12;

export function clampHandSignPercent(value, fallback = 50) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(100, Math.max(0, number));
}

export function isHandSignKey(value) {
  return HAND_SIGN_KEY_PATTERN.test(String(value || ''));
}

export function normalizeHandSignKey(value, fallback) {
  const raw = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  if (isHandSignKey(raw)) {
    return raw;
  }
  return fallback;
}

export function assertHandSignCoordinate(value, field) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > 100) {
    throw new ApiError(400, `${field} must be a percentage between 0 and 100.`);
  }
  return Number(number.toFixed(3));
}

export function isHandSignDetailPath(artworkId, storagePath) {
  if (!storagePath) {
    return true;
  }
  if (HTTP_PATH.test(String(storagePath)) || isUnsafeStoragePath(storagePath)) {
    return false;
  }
  return isArtworkOwnedPath(artworkId, storagePath);
}

export function assertHandSignDetailPath(artworkId, storagePath) {
  if (storagePath == null || storagePath === '') {
    return null;
  }
  if (HTTP_PATH.test(String(storagePath))) {
    throw new ApiError(400, 'Inspection detail images must be stored as Storage object paths, not URLs.');
  }
  if (!isHandSignDetailPath(artworkId, storagePath)) {
    throw new ApiError(400, 'Inspection detail image must belong to this artwork’s Storage folder.');
  }
  return String(storagePath).replace(/^\/+/, '');
}

function mapPoint(row, { includeAdmin = false } = {}) {
  if (!row) {
    return null;
  }
  const point = {
    id: row.id,
    key: row.pointKey,
    x: clampHandSignPercent(row.x),
    y: clampHandSignPercent(row.y),
    title: row.title,
    body: row.body,
    detailStoragePath: row.detailStoragePath || null,
    sortOrder: Number(row.sortOrder) || 0,
  };
  if (includeAdmin) {
    point.published = row.published === true;
  }
  return point;
}

export function publicHandSigns(rows) {
  const points = (rows || [])
    .filter((row) => row?.published === true)
    .sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0))
    .map((row) => mapPoint(row))
    .filter(Boolean);
  if (points.length === 0) {
    return null;
  }
  return {
    available: true,
    points,
  };
}

export function adminHandSigns(rows) {
  const points = (rows || [])
    .sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0))
    .map((row) => mapPoint(row, { includeAdmin: true }))
    .filter(Boolean);
  return {
    available: points.some((point) => point.published === true),
    points,
  };
}

export function handSignsAvailableFilterRows(rows) {
  return (rows || []).some((row) => row?.published === true);
}

export default {
  HAND_SIGN_KEY_PATTERN,
  HAND_SIGN_MAX_POINTS,
  clampHandSignPercent,
  isHandSignKey,
  normalizeHandSignKey,
  assertHandSignCoordinate,
  isHandSignDetailPath,
  assertHandSignDetailPath,
  publicHandSigns,
  adminHandSigns,
  handSignsAvailableFilterRows,
};
