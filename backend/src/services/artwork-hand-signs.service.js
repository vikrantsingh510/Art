import { and, asc, eq, exists, inArray, sql } from 'drizzle-orm';
import { db } from '../config/database.js';
import { artworkHandSigns, artworks } from '../db/schema/index.js';
import {
  HAND_SIGN_MAX_POINTS,
  assertHandSignCoordinate,
  assertHandSignDetailPath,
  isHandSignKey,
  normalizeHandSignKey,
} from '../lib/artwork-hand-signs.js';
import { ApiError } from '../utils/ApiError.js';
import { isUndefinedTable } from '../utils/pg-error.js';
import { writeAuditLog } from './audit.service.js';

function uniquePointKey(used, title, index) {
  const fallback = `point-${index + 1}`;
  let key = normalizeHandSignKey(title, fallback);
  if (!isHandSignKey(key) || used.has(key)) {
    key = fallback;
  }
  let attempt = 2;
  while (used.has(key)) {
    key = `${fallback}-${attempt}`;
    attempt += 1;
  }
  used.add(key);
  return key;
}

export async function listArtworkHandSignRows(artworkId) {
  try {
    return await db.select()
      .from(artworkHandSigns)
      .where(eq(artworkHandSigns.artworkId, artworkId))
      .orderBy(asc(artworkHandSigns.sortOrder), asc(artworkHandSigns.createdAt));
  } catch (error) {
    if (isUndefinedTable(error)) {
      return [];
    }
    throw error;
  }
}

export async function handSignRowsByArtworkIds(artworkIds) {
  if (!artworkIds?.length) {
    return [];
  }
  try {
    return await db.select()
      .from(artworkHandSigns)
      .where(inArray(artworkHandSigns.artworkId, artworkIds));
  } catch (error) {
    if (isUndefinedTable(error)) {
      return [];
    }
    throw error;
  }
}

export function handSignsAvailableFilter() {
  return exists(
    db.select({ one: sql`1` })
      .from(artworkHandSigns)
      .where(and(
        eq(artworkHandSigns.artworkId, artworks.id),
        eq(artworkHandSigns.published, true),
      )),
  );
}

export async function replaceArtworkHandSigns(artworkId, payload, actorUserId) {
  const points = Array.isArray(payload?.points) ? payload.points : [];
  if (points.length > HAND_SIGN_MAX_POINTS) {
    throw new ApiError(400, `An artwork can have at most ${HAND_SIGN_MAX_POINTS} inspection points.`);
  }

  const [artwork] = await db.select({ id: artworks.id }).from(artworks).where(eq(artworks.id, artworkId)).limit(1);
  if (!artwork) {
    throw new ApiError(404, 'Artwork not found.');
  }

  const existing = await listArtworkHandSignRows(artworkId);
  const existingIds = new Set(existing.map((row) => row.id));
  const usedKeys = new Set();
  const rows = points.map((point, index) => {
    const x = assertHandSignCoordinate(point.x, 'x');
    const y = assertHandSignCoordinate(point.y, 'y');
    const detailStoragePath = assertHandSignDetailPath(artworkId, point.detailStoragePath);
    const key = uniquePointKey(usedKeys, point.key || point.title, index);
    const row = {
      artworkId,
      pointKey: key,
      x: x.toFixed(3),
      y: y.toFixed(3),
      title: String(point.title).trim(),
      body: String(point.body).trim(),
      detailStoragePath,
      published: point.published === true,
      sortOrder: Number.isInteger(point.sortOrder) ? point.sortOrder : index,
    };
    if (point.id && existingIds.has(point.id)) {
      row.id = point.id;
    }
    return row;
  });

  await db.transaction(async (tx) => {
    await tx.delete(artworkHandSigns).where(eq(artworkHandSigns.artworkId, artworkId));
    if (rows.length > 0) {
      await tx.insert(artworkHandSigns).values(rows);
    }
  });

  await writeAuditLog({
    actorUserId,
    action: 'artwork.hand-signs.replace',
    entityType: 'artwork',
    entityId: artworkId,
    metadata: {
      pointCount: rows.length,
      publishedCount: rows.filter((row) => row.published).length,
    },
  });

  return listArtworkHandSignRows(artworkId);
}

export default {
  listArtworkHandSignRows,
  handSignRowsByArtworkIds,
  handSignsAvailableFilter,
  replaceArtworkHandSigns,
};
