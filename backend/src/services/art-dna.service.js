import { and, eq, inArray } from 'drizzle-orm';
import { db } from '../config/database.js';
import { artDnaVotes, artworks, artworkImages } from '../db/schema/index.js';
import {
  ART_DNA_DECK_LIMIT,
  ART_DNA_RECOMMENDATION_LIMIT,
  buildArtDnaProfile,
  hasPublicDnaImage,
  isArtDnaAvailable,
  isEmptyArtDnaGuest,
  mapPublicDnaArtwork,
  mergeArtDnaVotes,
  rankArtDnaRecommendations,
  selectArtDnaDeck,
  uniqueArtworkIds,
} from '../lib/art-dna.js';
import { ApiError } from '../utils/ApiError.js';
import { isUndefinedTable, isUniqueViolation } from '../utils/pg-error.js';
import { getArtworksByIds } from './artwork.service.js';
import { writeAuditLog } from './audit.service.js';

function schemaMissing(error) {
  return isUndefinedTable(error);
}

async function loadPublishedCatalogue() {
  const rows = await db.select({
    id: artworks.id,
    createdAt: artworks.createdAt,
    isFeatured: artworks.isFeatured,
  }).from(artworks).where(eq(artworks.status, 'published'));
  if (rows.length === 0) {
    return [];
  }
  const ids = rows.map((row) => row.id);
  const imageRows = await db.select({
    artworkId: artworkImages.artworkId,
  }).from(artworkImages).where(inArray(artworkImages.artworkId, ids));
  const withImage = new Set(imageRows.map((row) => row.artworkId));
  const eligibleIds = ids.filter((id) => withImage.has(id));
  if (eligibleIds.length === 0) {
    return [];
  }
  const map = await getArtworksByIds(eligibleIds, { publicOnly: true });
  return eligibleIds.map((id) => map.get(id)).filter((artwork) => hasPublicDnaImage(artwork));
}

async function loadEligibleByIds(ids) {
  const requested = uniqueArtworkIds(ids);
  if (requested.length === 0) {
    return [];
  }
  const map = await getArtworksByIds(requested, { publicOnly: true });
  return requested
    .map((id) => map.get(id))
    .filter((artwork) => hasPublicDnaImage(artwork));
}

function assertRequestedEligible(requested, eligible) {
  if (eligible.length !== requested.length) {
    throw new ApiError(400, 'One or more artworks are not available for Art DNA.');
  }
}

function votesFromRows(rows) {
  const likedIds = [];
  const passedIds = [];
  for (const row of rows) {
    if (row.vote === 'love') {
      likedIds.push(row.artworkId);
    } else if (row.vote === 'pass') {
      passedIds.push(row.artworkId);
    }
  }
  return {
    likedIds: uniqueArtworkIds(likedIds),
    passedIds: uniqueArtworkIds(passedIds).filter((id) => !likedIds.includes(id)),
  };
}

async function loadVoteRows(userId, executor = db) {
  return executor.select().from(artDnaVotes).where(eq(artDnaVotes.userId, userId));
}

function toPublicResult({ liked, catalogue, likedIds, passedIds }) {
  const profile = buildArtDnaProfile(liked, catalogue);
  const recommendations = rankArtDnaRecommendations(catalogue, {
    likedIds,
    profile,
    limit: ART_DNA_RECOMMENDATION_LIMIT,
  }).map(mapPublicDnaArtwork).filter(Boolean);
  return {
    likedIds,
    passedIds,
    profile,
    recommendations,
    likedArtworks: liked.map(mapPublicDnaArtwork).filter(Boolean),
  };
}

export async function getArtDnaDeck() {
  try {
    const catalogue = await loadPublishedCatalogue();
    const items = selectArtDnaDeck(catalogue, { limit: ART_DNA_DECK_LIMIT })
      .map(mapPublicDnaArtwork)
      .filter(Boolean);
    return {
      available: isArtDnaAvailable({ items, totalEligible: catalogue.length }),
      totalEligible: catalogue.length,
      items,
    };
  } catch (error) {
    if (schemaMissing(error)) {
      return { available: false, totalEligible: 0, items: [] };
    }
    throw error;
  }
}

export async function previewArtDna({ likedIds, passedIds }) {
  const requestedLikes = uniqueArtworkIds(likedIds);
  const requestedPasses = uniqueArtworkIds(passedIds).filter((id) => !requestedLikes.includes(id));
  const catalogue = await loadPublishedCatalogue();
  const liked = (await loadEligibleByIds(requestedLikes));
  const validLikeIds = liked.map((item) => item.id);
  const validPassIds = requestedPasses.filter((id) => catalogue.some((item) => item.id === id));
  return toPublicResult({
    liked,
    catalogue,
    likedIds: validLikeIds,
    passedIds: validPassIds,
  });
}

async function replaceVotes(userId, { likedIds, passedIds }, executor) {
  await executor.delete(artDnaVotes).where(eq(artDnaVotes.userId, userId));
  const rows = [
    ...likedIds.map((artworkId) => ({ userId, artworkId, vote: 'love' })),
    ...passedIds.map((artworkId) => ({ userId, artworkId, vote: 'pass' })),
  ];
  if (rows.length > 0) {
    await executor.insert(artDnaVotes).values(rows);
  }
}

export async function getMyArtDna(userId) {
  if (!userId) {
    throw new ApiError(401, 'Authentication required');
  }
  const rows = await loadVoteRows(userId);
  const votes = votesFromRows(rows);
  const catalogue = await loadPublishedCatalogue();
  const eligibleIds = new Set(catalogue.map((item) => item.id));
  const likedIds = votes.likedIds.filter((id) => eligibleIds.has(id));
  const passedIds = votes.passedIds.filter((id) => eligibleIds.has(id));
  const liked = catalogue.filter((item) => likedIds.includes(item.id));
  return toPublicResult({ liked, catalogue, likedIds, passedIds });
}

export async function saveMyArtDna(userId, body, { ipAddress } = {}) {
  if (!userId) {
    throw new ApiError(401, 'Authentication required');
  }
  const likedIds = uniqueArtworkIds(body.likedIds);
  const passedIds = uniqueArtworkIds(body.passedIds).filter((id) => !likedIds.includes(id));
  const requested = uniqueArtworkIds([...likedIds, ...passedIds]);
  const eligible = await loadEligibleByIds(requested);
  assertRequestedEligible(requested, eligible);

  await db.transaction(async (tx) => {
    await replaceVotes(userId, { likedIds, passedIds }, tx);
    await writeAuditLog({
      actorUserId: userId,
      action: 'art_dna.saved',
      entityType: 'art_dna',
      entityId: userId,
      metadata: { likedCount: likedIds.length, passedCount: passedIds.length },
      ipAddress,
      executor: tx,
    });
  });
  return getMyArtDna(userId);
}

export async function mergeMyArtDna(userId, guest, { ipAddress } = {}) {
  if (!userId) {
    throw new ApiError(401, 'Authentication required');
  }
  if (isEmptyArtDnaGuest(guest)) {
    return getMyArtDna(userId);
  }

  const rows = await loadVoteRows(userId);
  const account = votesFromRows(rows);
  const merged = mergeArtDnaVotes(account, guest);
  const catalogue = await loadPublishedCatalogue();
  const eligibleIds = new Set(catalogue.map((item) => item.id));
  const likedIds = merged.likedIds.filter((id) => eligibleIds.has(id));
  const passedIds = merged.passedIds.filter((id) => eligibleIds.has(id));

  await db.transaction(async (tx) => {
    const existing = await tx.select().from(artDnaVotes).where(eq(artDnaVotes.userId, userId));
    const byArtwork = new Map(existing.map((row) => [row.artworkId, row]));

    for (const artworkId of likedIds) {
      const current = byArtwork.get(artworkId);
      if (!current) {
        try {
          await tx.insert(artDnaVotes).values({ userId, artworkId, vote: 'love' });
        } catch (error) {
          if (!isUniqueViolation(error)) {
            throw error;
          }
          await tx.update(artDnaVotes)
            .set({ vote: 'love', updatedAt: new Date() })
            .where(and(eq(artDnaVotes.userId, userId), eq(artDnaVotes.artworkId, artworkId)));
        }
      } else if (current.vote !== 'love') {
        await tx.update(artDnaVotes)
          .set({ vote: 'love', updatedAt: new Date() })
          .where(and(eq(artDnaVotes.userId, userId), eq(artDnaVotes.artworkId, artworkId)));
      }
    }
    for (const artworkId of passedIds) {
      if (byArtwork.has(artworkId) || likedIds.includes(artworkId)) {
        continue;
      }
      try {
        await tx.insert(artDnaVotes).values({ userId, artworkId, vote: 'pass' });
      } catch (error) {
        if (!isUniqueViolation(error)) {
          throw error;
        }
      }
    }

    await writeAuditLog({
      actorUserId: userId,
      action: 'art_dna.merged',
      entityType: 'art_dna',
      entityId: userId,
      metadata: { likedCount: likedIds.length, passedCount: passedIds.length },
      ipAddress,
      executor: tx,
    });
  });

  return getMyArtDna(userId);
}
