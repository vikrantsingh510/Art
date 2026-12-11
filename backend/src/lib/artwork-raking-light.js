import { ApiError } from '../utils/ApiError.js';
import { isUnsafeStoragePath } from './artwork-owned-paths.js';

export const RAKING_LIGHT_ANGLES = ['left', 'center', 'right'];
export const RAKING_LIGHT_FOLDER = 'raking';

const HTTP_PATH = /^https?:\/\//i;

export function isRakingLightAngle(value) {
  return RAKING_LIGHT_ANGLES.includes(String(value || ''));
}

export function rakingLightFolderPrefix(artworkId) {
  return `${artworkId}/${RAKING_LIGHT_FOLDER}/`;
}

export function isCatalogueRakingLightPath(storagePath) {
  const clean = String(storagePath || '').replace(/^\/+/, '').toLowerCase();
  return clean.includes(`/${RAKING_LIGHT_FOLDER}/`);
}

export function isRakingLightStoragePath(artworkId, angle, storagePath) {
  if (!artworkId || !isRakingLightAngle(angle) || HTTP_PATH.test(String(storagePath || ''))) {
    return false;
  }
  const clean = String(storagePath || '').replace(/^\/+/, '');
  if (!clean || isUnsafeStoragePath(storagePath) || clean.toLowerCase().endsWith('.display.webp')) {
    return false;
  }
  const prefix = `${rakingLightFolderPrefix(artworkId)}${angle}-`;
  return clean.startsWith(prefix) && clean.length > prefix.length;
}

export function assertRakingLightStoragePath(artworkId, angle, storagePath) {
  if (HTTP_PATH.test(String(storagePath || ''))) {
    throw new ApiError(400, 'Raking-light photographs must be stored as Storage object paths, not URLs.');
  }
  if (!isRakingLightStoragePath(artworkId, angle, storagePath)) {
    throw new ApiError(
      400,
      'Raking-light image path must be stored under this artwork’s raking folder for that lighting angle.',
    );
  }
}

export function rakingImagesByAngle(rows) {
  const byAngle = {
    left: null,
    center: null,
    right: null,
  };
  for (const row of rows || []) {
    if (!isRakingLightAngle(row?.lightingAngle)) {
      continue;
    }
    byAngle[row.lightingAngle] = row;
  }
  return byAngle;
}

export function mapRakingLightImage(row) {
  if (!row?.storagePath || HTTP_PATH.test(String(row.storagePath))) {
    return null;
  }
  return {
    id: row.id,
    lightingAngle: row.lightingAngle,
    storagePath: row.storagePath,
    altText: row.altText ?? null,
  };
}

export function isCompleteRakingLightSet(rows) {
  const byAngle = rakingImagesByAngle(rows);
  return RAKING_LIGHT_ANGLES.every((angle) => {
    const mapped = mapRakingLightImage(byAngle[angle]);
    return Boolean(mapped?.storagePath);
  });
}

export function wouldCompleteRakingLightSet(rows, angle) {
  if (!isRakingLightAngle(angle)) {
    return false;
  }
  const angles = new Set(
    (rows || [])
      .map((row) => row?.lightingAngle)
      .filter((value) => isRakingLightAngle(value)),
  );
  angles.add(angle);
  return RAKING_LIGHT_ANGLES.every((item) => angles.has(item));
}

export function isRakingLightEnabled(value) {
  return value === true;
}

export function publicRakingLight(rows, { enabled = false } = {}) {
  if (!isRakingLightEnabled(enabled) || !isCompleteRakingLightSet(rows)) {
    return null;
  }
  const byAngle = rakingImagesByAngle(rows);
  return {
    available: true,
    enabled: true,
    images: {
      left: mapRakingLightImage(byAngle.left),
      center: mapRakingLightImage(byAngle.center),
      right: mapRakingLightImage(byAngle.right),
    },
  };
}

export function adminRakingLight(rows, { enabled = false } = {}) {
  const byAngle = rakingImagesByAngle(rows);
  return {
    enabled: isRakingLightEnabled(enabled),
    available: isCompleteRakingLightSet(rows),
    images: {
      left: mapRakingLightImage(byAngle.left),
      center: mapRakingLightImage(byAngle.center),
      right: mapRakingLightImage(byAngle.right),
    },
  };
}

export default {
  RAKING_LIGHT_ANGLES,
  RAKING_LIGHT_FOLDER,
  isRakingLightAngle,
  rakingLightFolderPrefix,
  isCatalogueRakingLightPath,
  isRakingLightStoragePath,
  assertRakingLightStoragePath,
  rakingImagesByAngle,
  mapRakingLightImage,
  isCompleteRakingLightSet,
  wouldCompleteRakingLightSet,
  isRakingLightEnabled,
  publicRakingLight,
  adminRakingLight,
};
