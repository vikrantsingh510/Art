import { and, asc, desc, eq, exists, gte, ilike, inArray, lte, notExists, or, sql } from 'drizzle-orm';
import { db } from '../config/database.js';
import {
  artists,
  artforms,
  artworkArtforms,
  artworkCategories,
  artworkColourTags,
  artworkImages,
  artworkMedia,
  artworkPreviews,
  artworkRakingImages,
  artworks,
  collectionArtworks,
  inventoryReservations,
  orderItems,
  orders,
} from '../db/schema/index.js';
import {
  uniqueMoodTags,
  uniqueRoomTags,
} from '../lib/art-finder.js';
import {
  mapPublicArtform,
  parseArtformQuerySlugs,
  parseColourQueryIds,
  uniqueArtformIds,
  uniqueColourTags,
} from '../lib/artwork-classification.js';
import {
  adminGuidedLook,
  guidedLookAvailableFilter,
  publicGuidedLook,
  serializeGuidedLookConfig,
} from '../lib/guided-look.js';
import { mapArtistSummary, resolveArtworkArtistAssociation } from '../lib/artist-association.js';
import {
  assertCanPublish,
  assertCatalogueImageStoragePath,
  assertImageCapacity,
  assertImageFileAgainstConstraints,
  assertPrimaryBelongsToArtwork,
  assertReorderPayload,
  nextDisplayOrder,
  replacementPrimaryId,
  sortArtworkImages,
} from '../lib/artwork-images.js';
import { ARTWORK_DELETE_BLOCKED_MESSAGE } from '../lib/artwork-owned-paths.js';
import {
  adminHandSigns,
  publicHandSigns,
} from '../lib/artwork-hand-signs.js';
import {
  adminRakingLight,
  assertRakingLightStoragePath,
  publicRakingLight,
} from '../lib/artwork-raking-light.js';
import { ApiError } from '../utils/ApiError.js';
import { isForeignKeyViolation } from '../utils/pg-error.js';
import { uniqueSlug } from '../utils/slug.js';
import {
  handSignRowsByArtworkIds,
  handSignsAvailableFilter,
  replaceArtworkHandSigns as persistArtworkHandSigns,
} from './artwork-hand-signs.service.js';
import {
  masterpieceAvailabilityByArtworkIds,
  masterpieceStoryAvailableFilter,
} from './artwork-masterpiece-story.service.js';
import { writeAuditLog } from './audit.service.js';
import { cleanupArtworkStorage } from './artwork-storage-cleanup.js';
import { getActiveReservedQuantities, withAvailability } from './inventory.service.js';
import { getArtworkImagesUploadConstraints } from './storage-constraints.service.js';

const PUBLIC_STATUSES = ['published'];
const PURCHASED_ORDER_STATUSES = ['confirmed', 'processing', 'shipped', 'delivered'];

function mapArtworkRow(row) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description,
    story: row.story,
    technique: row.technique,
    medium: row.medium,
    material: row.material,
    artistName: row.artistName,
    artistId: row.artistId,
    yearCreated: row.yearCreated,
    width: row.width,
    height: row.height,
    depth: row.depth,
    dimensionUnit: row.dimensionUnit,
    pricePaise: row.pricePaise,
    currency: row.currency,
    inventoryQuantity: row.inventoryQuantity,
    status: row.status,
    isFeatured: row.isFeatured,
    rakingLightEnabled: row.rakingLightEnabled === true,
    guidedLook: row.guidedLook ?? null,
    moodTags: uniqueMoodTags(row.moodTags),
    suitableRooms: uniqueRoomTags(row.suitableRooms),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function attachRelations(artworkRows, { includePrivateMedia = false, publicOnly = true } = {}) {
  if (artworkRows.length === 0) {
    return [];
  }

  const artworkIds = artworkRows.map((row) => row.id);
  const [reservedMap, images, media, rakingImages, handSignRows, masterpieceAvailability, categoryRows, collectionRows, artformRows, colourRows] = await Promise.all([
    getActiveReservedQuantities(artworkIds),
    db.select().from(artworkImages).where(inArray(artworkImages.artworkId, artworkIds)),
    db.select().from(artworkMedia).where(inArray(artworkMedia.artworkId, artworkIds)),
    db.select().from(artworkRakingImages).where(inArray(artworkRakingImages.artworkId, artworkIds)),
    handSignRowsByArtworkIds(artworkIds),
    masterpieceAvailabilityByArtworkIds(artworkIds),
    db.select().from(artworkCategories).where(inArray(artworkCategories.artworkId, artworkIds)),
    db.select().from(collectionArtworks).where(inArray(collectionArtworks.artworkId, artworkIds)),
    db.select({
      artworkId: artworkArtforms.artworkId,
      id: artforms.id,
      slug: artforms.slug,
      name: artforms.name,
      exhibition: artforms.exhibition,
      sortOrder: artforms.sortOrder,
    }).from(artworkArtforms)
      .innerJoin(artforms, eq(artworkArtforms.artformId, artforms.id))
      .where(inArray(artworkArtforms.artworkId, artworkIds))
      .orderBy(asc(artforms.sortOrder), asc(artforms.name)),
    db.select().from(artworkColourTags).where(inArray(artworkColourTags.artworkId, artworkIds)),
  ]);

  const artistIds = [...new Set(artworkRows.map((row) => row.artistId).filter(Boolean))];
  const artistRows = artistIds.length > 0
    ? await db.select().from(artists).where(inArray(artists.id, artistIds))
    : [];
  const artistsById = new Map(artistRows.map((row) => [row.id, row]));
  return artworkRows.map((row) => {
    const artwork = withAvailability(mapArtworkRow(row), reservedMap.get(row.id) || 0);
    artwork.artist = mapArtistSummary(artistsById.get(row.artistId), {
      publicOnly: !includePrivateMedia,
    });
    if (!artwork.artist) {
      artwork.artistId = includePrivateMedia ? row.artistId : null;
    }
    artwork.images = sortArtworkImages(
      images.filter((image) => image.artworkId === row.id),
    );
    const rakingForArtwork = rakingImages.filter((image) => image.artworkId === row.id);
    artwork.rakingLight = publicOnly
      ? publicRakingLight(rakingForArtwork, { enabled: artwork.rakingLightEnabled })
      : adminRakingLight(rakingForArtwork, {
        enabled: artwork.rakingLightEnabled,
      });
    const signsForArtwork = handSignRows.filter((sign) => sign.artworkId === artwork.id);
    artwork.handSigns = publicOnly
      ? publicHandSigns(signsForArtwork)
      : adminHandSigns(signsForArtwork);
    artwork.media = media
      .filter((item) => item.artworkId === row.id)
      .filter((item) => includePrivateMedia || item.accessLevel === 'public')
      .sort((a, b) => a.displayOrder - b.displayOrder);
    artwork.categoryIds = categoryRows
      .filter((item) => item.artworkId === row.id)
      .map((item) => item.categoryId);
    artwork.collectionIds = collectionRows
      .filter((item) => item.artworkId === row.id)
      .map((item) => item.collectionId);
    const linkedArtforms = artformRows
      .filter((item) => item.artworkId === row.id)
      .map((item) => mapPublicArtform(item))
      .filter(Boolean);
    artwork.artforms = linkedArtforms;
    artwork.artformIds = linkedArtforms.map((item) => item.id);
    artwork.colourTags = uniqueColourTags(
      colourRows
        .filter((item) => item.artworkId === row.id)
        .map((item) => item.colour),
    );
    artwork.masterpieceStoryAvailable = masterpieceAvailability.get(row.id) === true
      && (publicOnly ? artwork.status === 'published' : true);
    artwork.guidedLook = publicOnly
      ? publicGuidedLook(artwork.guidedLook)
      : adminGuidedLook(artwork.guidedLook);
    if (publicOnly) {
      delete artwork.rakingLightEnabled;
    }
    return artwork;
  });
}

async function assertArtformsExist(artformIds) {
  if (artformIds.length === 0) {
    return;
  }
  const found = await db.select({ id: artforms.id }).from(artforms).where(inArray(artforms.id, artformIds));
  if (found.length !== artformIds.length) {
    throw new ApiError(400, 'One or more artforms are invalid.');
  }
}

async function replaceArtworkLinks(artworkId, { categoryIds, collectionIds, artformIds, colourTags } = {}) {
  if (artformIds) {
    const unique = uniqueArtformIds(artformIds);
    await assertArtformsExist(unique);
    await db.transaction(async (tx) => {
      await tx.delete(artworkArtforms).where(eq(artworkArtforms.artworkId, artworkId));
      if (unique.length > 0) {
        await tx.insert(artworkArtforms).values(
          unique.map((artformId) => ({ artworkId, artformId })),
        );
      }
    });
  }

  if (colourTags !== undefined) {
    const unique = uniqueColourTags(colourTags);
    await db.transaction(async (tx) => {
      await tx.delete(artworkColourTags).where(eq(artworkColourTags.artworkId, artworkId));
      if (unique.length > 0) {
        await tx.insert(artworkColourTags).values(
          unique.map((colour) => ({ artworkId, colour })),
        );
      }
    });
  }

  if (categoryIds) {
    await db.delete(artworkCategories).where(eq(artworkCategories.artworkId, artworkId));
    if (categoryIds.length > 0) {
      await db.insert(artworkCategories).values(
        categoryIds.map((categoryId) => ({ artworkId, categoryId })),
      );
    }
  }

  if (collectionIds) {
    await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(collectionArtworks)
        .where(eq(collectionArtworks.artworkId, artworkId));
      const existingByCollection = new Map(existingRows.map((row) => [row.collectionId, row]));
      const nextIds = [...new Set(collectionIds)];

      await tx.delete(collectionArtworks).where(eq(collectionArtworks.artworkId, artworkId));
      if (nextIds.length === 0) {
        return;
      }

      const values = [];
      for (const collectionId of nextIds) {
        const existing = existingByCollection.get(collectionId);
        let displayOrder = existing?.displayOrder;
        if (displayOrder == null) {
          const [maxRow] = await tx
            .select({
              maxOrder: sql`coalesce(max(${collectionArtworks.displayOrder}), -1)::int`.as('maxOrder'),
            })
            .from(collectionArtworks)
            .where(eq(collectionArtworks.collectionId, collectionId));
          displayOrder = Number(maxRow?.maxOrder ?? -1) + 1;
        }
        values.push({ artworkId, collectionId, displayOrder });
      }
      await tx.insert(collectionArtworks).values(values);
    });
  }
}

export async function listArtworks(query, { publicOnly = true } = {}) {
  const filters = [];

  if (publicOnly) {
    filters.push(inArray(artworks.status, PUBLIC_STATUSES));
  } else if (query.status) {
    filters.push(eq(artworks.status, query.status));
  }

  if (query.q) {
    const pattern = `%${query.q}%`;
    filters.push(or(
      ilike(artworks.title, pattern),
      ilike(artworks.artistName, pattern),
      ilike(artworks.description, pattern),
    ));
  }

  if (query.minPricePaise !== undefined) {
    filters.push(gte(artworks.pricePaise, query.minPricePaise));
  }

  if (query.maxPricePaise !== undefined) {
    filters.push(lte(artworks.pricePaise, query.maxPricePaise));
  }

  if (query.featured === 'true') {
    filters.push(eq(artworks.isFeatured, true));
  }

  let source = query.collectionId
    ? db.select({ artwork: artworks, displayOrder: collectionArtworks.displayOrder }).from(artworks)
    : db.select({ artwork: artworks }).from(artworks);

  if (query.categoryId) {
    source = source.innerJoin(
      artworkCategories,
      eq(artworkCategories.artworkId, artworks.id),
    );
    filters.push(eq(artworkCategories.categoryId, query.categoryId));
  }

  if (query.collectionId) {
    source = source.innerJoin(
      collectionArtworks,
      eq(collectionArtworks.artworkId, artworks.id),
    );
    filters.push(eq(collectionArtworks.collectionId, query.collectionId));
  }

  if (query.artistId) {
    filters.push(eq(artworks.artistId, query.artistId));
  }

  const artformSlugs = parseArtformQuerySlugs(query.artform);
  if (artformSlugs.length > 0) {
    filters.push(exists(
      db.select({ one: sql`1` })
        .from(artworkArtforms)
        .innerJoin(artforms, eq(artforms.id, artworkArtforms.artformId))
        .where(and(
          eq(artworkArtforms.artworkId, artworks.id),
          inArray(artforms.slug, artformSlugs),
          eq(artforms.isActive, true),
        )),
    ));
  }

  const colourIds = parseColourQueryIds(query.colour);
  const colourRequested = Array.isArray(query.colour)
    ? query.colour.some((item) => String(item || '').trim())
    : String(query.colour || '').trim().length > 0;
  if (colourIds.length > 0) {
    filters.push(exists(
      db.select({ one: sql`1` })
        .from(artworkColourTags)
        .where(and(
          eq(artworkColourTags.artworkId, artworks.id),
          inArray(artworkColourTags.colour, colourIds),
        )),
    ));
  } else if (colourRequested) {
    filters.push(sql`false`);
  }

  if (query.rakingLight === 'available') {
    filters.push(eq(artworks.rakingLightEnabled, true));
    for (const angle of ['left', 'center', 'right']) {
      filters.push(exists(
        db.select({ one: sql`1` })
          .from(artworkRakingImages)
          .where(and(
            eq(artworkRakingImages.artworkId, artworks.id),
            eq(artworkRakingImages.lightingAngle, angle),
          )),
      ));
    }
  }

  if (query.masterpieceStory === 'available') {
    filters.push(masterpieceStoryAvailableFilter());
  }

  if (query.handSigns === 'available') {
    filters.push(handSignsAvailableFilter());
  }

  if (query.guidedLook === 'available') {
    filters.push(guidedLookAvailableFilter());
  }

  if (!publicOnly && query.colourClassification === 'classified') {
    filters.push(exists(
      db.select({ one: sql`1` })
        .from(artworkColourTags)
        .where(eq(artworkColourTags.artworkId, artworks.id)),
    ));
  } else if (!publicOnly && query.colourClassification === 'unclassified') {
    filters.push(notExists(
      db.select({ one: sql`1` })
        .from(artworkColourTags)
        .where(eq(artworkColourTags.artworkId, artworks.id)),
    ));
  }

  const whereClause = filters.length > 0 ? and(...filters) : undefined;
  const page = query.page || 1;
  const limit = query.limit || 20;
  const offset = (page - 1) * limit;

  let countQuery = db
    .select({ count: sql`count(distinct ${artworks.id})::int`.as('count') })
    .from(artworks);

  if (query.categoryId) {
    countQuery = countQuery.innerJoin(
      artworkCategories,
      eq(artworkCategories.artworkId, artworks.id),
    );
  }

  if (query.collectionId) {
    countQuery = countQuery.innerJoin(
      collectionArtworks,
      eq(collectionArtworks.artworkId, artworks.id),
    );
  }

  const [countRow] = await countQuery.where(whereClause);

  const rows = await source
    .where(whereClause)
    .orderBy(
      ...(query.collectionId
        ? [asc(collectionArtworks.displayOrder), asc(artworks.id)]
        : [desc(artworks.createdAt)]),
    )
    .limit(limit)
    .offset(offset);

  const uniqueArtworks = [];
  const seen = new Set();
  for (const row of rows) {
    const artwork = row.artwork || row;
    if (!seen.has(artwork.id)) {
      seen.add(artwork.id);
      uniqueArtworks.push(artwork);
    }
  }

  const items = await attachRelations(uniqueArtworks, {
    includePrivateMedia: !publicOnly,
    publicOnly,
  });

  return {
    items,
    page,
    limit,
    total: Number(countRow?.count || 0),
  };
}

export async function getArtworksByIds(artworkIds, { publicOnly = true, includePrivateMedia = false } = {}) {
  const uniqueIds = [...new Set((artworkIds || []).filter(Boolean))];
  if (uniqueIds.length === 0) {
    return new Map();
  }

  const rows = await db.select().from(artworks).where(inArray(artworks.id, uniqueIds));
  const visible = publicOnly
    ? rows.filter((row) => PUBLIC_STATUSES.includes(row.status))
    : rows;
  const hydrated = await attachRelations(visible, {
    includePrivateMedia: includePrivateMedia || !publicOnly,
    publicOnly,
  });
  return new Map(hydrated.map((artwork) => [artwork.id, artwork]));
}

export async function getArtworkById(artworkId, { publicOnly = true, includePrivateMedia = false } = {}) {
  const [row] = await db.select().from(artworks).where(eq(artworks.id, artworkId)).limit(1);
  if (!row || (publicOnly && !PUBLIC_STATUSES.includes(row.status))) {
    throw new ApiError(404, 'Artwork not found');
  }

  const [item] = await attachRelations([row], {
    includePrivateMedia: includePrivateMedia || !publicOnly,
    publicOnly,
  });
  return item;
}

export async function userHasPurchasedArtwork(userId, artworkId) {
  const [row] = await db
    .select({ id: orderItems.id })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(
      eq(orderItems.artworkId, artworkId),
      eq(orders.userId, userId),
      inArray(orders.status, PURCHASED_ORDER_STATUSES),
    ))
    .limit(1);

  return Boolean(row);
}

async function listArtworkImageRows(artworkId) {
  return db.select().from(artworkImages).where(eq(artworkImages.artworkId, artworkId));
}

async function listArtworkRakingImageRows(artworkId) {
  return db.select().from(artworkRakingImages).where(eq(artworkRakingImages.artworkId, artworkId));
}


async function compactArtworkImageOrder(artworkId, images) {
  const ordered = sortArtworkImages(images);
  await Promise.all(ordered.map((image, index) => (
    db.update(artworkImages)
      .set({ displayOrder: index })
      .where(eq(artworkImages.id, image.id))
  )));
}

async function setArtworkPrimaryImage(artworkId, primaryImageId) {
  if (!primaryImageId) {
    return;
  }
  await db.update(artworkImages)
    .set({ isPrimary: false })
    .where(eq(artworkImages.artworkId, artworkId));
  await db.update(artworkImages)
    .set({ isPrimary: true })
    .where(and(
      eq(artworkImages.artworkId, artworkId),
      eq(artworkImages.id, primaryImageId),
    ));
}

async function assertArtworkCanBePublished(artworkId, status) {
  if (status !== 'published') {
    return;
  }
  const images = await listArtworkImageRows(artworkId);
  assertCanPublish(status, images.length);
}

export async function createArtwork(payload, actorUserId) {
  assertCanPublish(payload.status || 'draft', 0);
  const artformIds = uniqueArtformIds(payload.artformIds || []);
  const colourTags = uniqueColourTags(payload.colourTags || []);
  await assertArtformsExist(artformIds);
  const association = await resolveArtworkArtistAssociation(payload);
  const artistName = association.artistName || payload.artistName;
  if (!artistName) {
    throw new ApiError(400, 'An artist name or a published artist is required.');
  }
  const slug = payload.slug || uniqueSlug(payload.title);
  const [created] = await db.insert(artworks).values({
    title: payload.title,
    slug,
    description: payload.description ?? null,
    story: payload.story ?? null,
    technique: payload.technique ?? null,
    medium: payload.medium ?? null,
    material: payload.material ?? null,
    artistName,
    artistId: association.artistId ?? null,
    yearCreated: payload.yearCreated ?? null,
    width: payload.width ?? null,
    height: payload.height ?? null,
    depth: payload.depth ?? null,
    dimensionUnit: payload.dimensionUnit ?? null,
    pricePaise: payload.pricePaise,
    currency: payload.currency || 'INR',
    inventoryQuantity: payload.inventoryQuantity ?? 1,
    status: payload.status || 'draft',
    isFeatured: payload.isFeatured ?? false,
    guidedLook: serializeGuidedLookConfig(payload.guidedLook),
    moodTags: uniqueMoodTags(payload.moodTags),
    suitableRooms: uniqueRoomTags(payload.suitableRooms),
  }).returning();

  await replaceArtworkLinks(created.id, {
    categoryIds: payload.categoryIds || [],
    collectionIds: payload.collectionIds || [],
    artformIds,
    colourTags,
  });
  await writeAuditLog({
    actorUserId,
    action: 'artwork.create',
    entityType: 'artwork',
    entityId: created.id,
  });

  return getArtworkById(created.id, { publicOnly: false, includePrivateMedia: true });
}

export async function updateArtwork(artworkId, payload, actorUserId) {
  const [existing] = await db.select().from(artworks).where(eq(artworks.id, artworkId)).limit(1);
  if (!existing) {
    throw new ApiError(404, 'Artwork not found');
  }

  const updates = { ...payload };
  delete updates.categoryIds;
  delete updates.collectionIds;
  delete updates.artformIds;
  delete updates.colourTags;
  if (Object.prototype.hasOwnProperty.call(updates, 'guidedLook')) {
    updates.guidedLook = serializeGuidedLookConfig(updates.guidedLook);
  }
  if (Object.prototype.hasOwnProperty.call(updates, 'moodTags')) {
    updates.moodTags = uniqueMoodTags(updates.moodTags);
  }
  if (Object.prototype.hasOwnProperty.call(updates, 'suitableRooms')) {
    updates.suitableRooms = uniqueRoomTags(updates.suitableRooms);
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'artistId')) {
    const association = await resolveArtworkArtistAssociation(payload, {
      existingArtistId: existing.artistId,
    });
    updates.artistId = association.artistId;
    if (association.artistName) {
      updates.artistName = association.artistName;
    }
  }
  const nextStatus = updates.status ?? existing.status;
  await assertArtworkCanBePublished(artworkId, nextStatus);

  if (Object.keys(updates).length > 0) {
    await db.update(artworks).set(updates).where(eq(artworks.id, artworkId));
  }

  if (
    payload.categoryIds
    || payload.collectionIds
    || payload.artformIds
    || Object.prototype.hasOwnProperty.call(payload, 'colourTags')
  ) {
    await replaceArtworkLinks(artworkId, {
      categoryIds: payload.categoryIds ?? undefined,
      collectionIds: payload.collectionIds ?? undefined,
      artformIds: payload.artformIds ?? undefined,
      colourTags: Object.prototype.hasOwnProperty.call(payload, 'colourTags')
        ? payload.colourTags
        : undefined,
    });
  }

  await writeAuditLog({
    actorUserId,
    action: 'artwork.update',
    entityType: 'artwork',
    entityId: artworkId,
  });

  return getArtworkById(artworkId, { publicOnly: false, includePrivateMedia: true });
}

export async function archiveArtwork(artworkId, actorUserId) {
  return updateArtwork(artworkId, { status: 'archived' }, actorUserId);
}

async function countReferences(executor, table, artworkId) {
  const [row] = await executor
    .select({ value: sql`count(*)::int`.as('value') })
    .from(table)
    .where(eq(table.artworkId, artworkId));
  return Number(row?.value || 0);
}

export async function deleteArtworkPermanently(artworkId, actorUserId, {
  runTransaction = (callback) => db.transaction(callback),
  cleanupStorage = cleanupArtworkStorage,
  writeAudit = writeAuditLog,
} = {}) {
  let storageRefs = { images: [], media: [], previews: [] };

  const deleted = await runTransaction(async (tx) => {
    const [artwork] = await tx
      .select()
      .from(artworks)
      .where(eq(artworks.id, artworkId))
      .limit(1)
      .for('update');

    if (!artwork) {
      throw new ApiError(404, 'Artwork not found');
    }

    const [orderCount, reservationCount] = await Promise.all([
      countReferences(tx, orderItems, artworkId),
      countReferences(tx, inventoryReservations, artworkId),
    ]);

    if (orderCount > 0 || reservationCount > 0) {
      throw new ApiError(409, ARTWORK_DELETE_BLOCKED_MESSAGE);
    }

    const [images, media, previews, rakingImages] = await Promise.all([
      tx.select().from(artworkImages).where(eq(artworkImages.artworkId, artworkId)),
      tx.select().from(artworkMedia).where(eq(artworkMedia.artworkId, artworkId)),
      tx.select().from(artworkPreviews).where(eq(artworkPreviews.artworkId, artworkId)),
      tx.select().from(artworkRakingImages).where(eq(artworkRakingImages.artworkId, artworkId)),
    ]);
    storageRefs = { images: [...images, ...rakingImages], media, previews };

    try {
      await tx.delete(artworks).where(eq(artworks.id, artworkId));
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ApiError(409, ARTWORK_DELETE_BLOCKED_MESSAGE);
      }
      throw error;
    }

    await writeAudit({
      actorUserId,
      action: 'artwork.delete',
      entityType: 'artwork',
      entityId: artworkId,
      metadata: {
        title: artwork.title,
        slug: artwork.slug,
        status: artwork.status,
      },
      executor: tx,
    });

    return { id: artworkId, deleted: true };
  });

  let storageWarnings = [];
  try {
    const cleanup = await cleanupStorage({
      artworkId,
      images: storageRefs.images,
      media: storageRefs.media,
      previews: storageRefs.previews,
    });
    storageWarnings = Array.isArray(cleanup?.warnings) ? cleanup.warnings : [];
  } catch {
    storageWarnings = ['Storage cleanup skipped.'];
  }

  if (storageWarnings.length > 0) {
    return { ...deleted, storageWarnings };
  }
  return deleted;
}

export async function addArtworkImage(artworkId, payload, actorUserId) {
  assertCatalogueImageStoragePath(artworkId, payload.storagePath);
  const constraints = await getArtworkImagesUploadConstraints();
  assertImageFileAgainstConstraints(payload, constraints);

  await getArtworkById(artworkId, { publicOnly: false, includePrivateMedia: true });
  const existing = await listArtworkImageRows(artworkId);
  assertImageCapacity(existing.length, 1);

  const isPrimary = existing.length === 0 ? true : Boolean(payload.isPrimary);
  if (isPrimary) {
    await db.update(artworkImages)
      .set({ isPrimary: false })
      .where(eq(artworkImages.artworkId, artworkId));
  }

  const [created] = await db.insert(artworkImages).values({
    artworkId,
    storagePath: payload.storagePath,
    altText: payload.altText ?? null,
    displayOrder: payload.displayOrder ?? nextDisplayOrder(existing),
    isPrimary,
  }).returning();

  await writeAuditLog({
    actorUserId,
    action: 'artwork.image.add',
    entityType: 'artwork',
    entityId: artworkId,
    metadata: { imageId: created.id },
  });

  return created;
}

export async function removeArtworkImage(artworkId, imageId, actorUserId) {
  await getArtworkById(artworkId, { publicOnly: false, includePrivateMedia: true });
  const existing = await listArtworkImageRows(artworkId);
  const target = existing.find((image) => image.id === imageId);
  if (!target) {
    throw new ApiError(404, 'Artwork image not found');
  }

  const nextPrimaryId = replacementPrimaryId(existing, imageId);
  await db.delete(artworkImages).where(and(
    eq(artworkImages.id, imageId),
    eq(artworkImages.artworkId, artworkId),
  ));

  const remaining = existing.filter((image) => image.id !== imageId);
  if (nextPrimaryId) {
    await setArtworkPrimaryImage(artworkId, nextPrimaryId);
  }
  await compactArtworkImageOrder(artworkId, remaining.map((image) => (
    image.id === nextPrimaryId ? { ...image, isPrimary: true } : image
  )));

  await writeAuditLog({
    actorUserId,
    action: 'artwork.image.remove',
    entityType: 'artwork',
    entityId: artworkId,
    metadata: { imageId, storagePath: target.storagePath },
  });

  return {
    removedId: imageId,
    storagePath: target.storagePath,
    images: sortArtworkImages(await listArtworkImageRows(artworkId)),
  };
}

export async function reorderArtworkImages(artworkId, payload, actorUserId) {
  await getArtworkById(artworkId, { publicOnly: false, includePrivateMedia: true });
  const existing = await listArtworkImageRows(artworkId);
  const existingIds = existing.map((image) => image.id);
  assertReorderPayload(existingIds, payload.imageIds);
  assertPrimaryBelongsToArtwork(existingIds, payload.primaryImageId);

  await db.transaction(async (tx) => {
    await Promise.all(payload.imageIds.map((imageId, index) => (
      tx.update(artworkImages)
        .set({ displayOrder: index })
        .where(and(
          eq(artworkImages.id, imageId),
          eq(artworkImages.artworkId, artworkId),
        ))
    )));

    if (payload.primaryImageId) {
      await tx.update(artworkImages)
        .set({ isPrimary: false })
        .where(eq(artworkImages.artworkId, artworkId));
      await tx.update(artworkImages)
        .set({ isPrimary: true })
        .where(and(
          eq(artworkImages.artworkId, artworkId),
          eq(artworkImages.id, payload.primaryImageId),
        ));
    }
  });

  await writeAuditLog({
    actorUserId,
    action: 'artwork.image.reorder',
    entityType: 'artwork',
    entityId: artworkId,
    metadata: {
      imageIds: payload.imageIds,
      primaryImageId: payload.primaryImageId || null,
    },
  });

  return sortArtworkImages(await listArtworkImageRows(artworkId));
}

export async function updateArtworkRakingLightEnabled(artworkId, enabled, actorUserId) {
  await getArtworkById(artworkId, { publicOnly: false, includePrivateMedia: true });
  await db.update(artworks)
    .set({ rakingLightEnabled: enabled === true })
    .where(eq(artworks.id, artworkId));

  await writeAuditLog({
    actorUserId,
    action: 'artwork.raking-light.enabled',
    entityType: 'artwork',
    entityId: artworkId,
    metadata: { enabled: enabled === true },
  });

  return getArtworkById(artworkId, { publicOnly: false, includePrivateMedia: true });
}

export async function upsertArtworkRakingImage(artworkId, angle, payload, actorUserId) {
  assertRakingLightStoragePath(artworkId, angle, payload.storagePath);
  const constraints = await getArtworkImagesUploadConstraints();
  assertImageFileAgainstConstraints(payload, constraints);
  await getArtworkById(artworkId, { publicOnly: false, includePrivateMedia: true });

  const existing = await listArtworkRakingImageRows(artworkId);
  const current = existing.find((row) => row.lightingAngle === angle) || null;
  let saved;
  if (current) {
    const [updated] = await db.update(artworkRakingImages)
      .set({
        storagePath: payload.storagePath,
        altText: payload.altText ?? current.altText,
        updatedAt: new Date(),
      })
      .where(eq(artworkRakingImages.id, current.id))
      .returning();
    saved = updated;
  } else {
    const [created] = await db.insert(artworkRakingImages).values({
      artworkId,
      lightingAngle: angle,
      storagePath: payload.storagePath,
      altText: payload.altText ?? null,
    }).returning();
    saved = created;
  }

  await writeAuditLog({
    actorUserId,
    action: current ? 'artwork.raking-light.replace' : 'artwork.raking-light.add',
    entityType: 'artwork',
    entityId: artworkId,
    metadata: {
      imageId: saved.id,
      lightingAngle: angle,
      previousStoragePath: current?.storagePath || null,
    },
  });

  return {
    image: saved,
    previousStoragePath: current && current.storagePath !== saved.storagePath
      ? current.storagePath
      : null,
    rakingLight: (await getArtworkById(artworkId, { publicOnly: false, includePrivateMedia: true })).rakingLight,
  };
}

export async function removeArtworkRakingImage(artworkId, angle, actorUserId) {
  await getArtworkById(artworkId, { publicOnly: false, includePrivateMedia: true });
  const existing = await listArtworkRakingImageRows(artworkId);
  const target = existing.find((row) => row.lightingAngle === angle);
  if (!target) {
    throw new ApiError(404, 'Raking-light photograph not found');
  }

  await db.delete(artworkRakingImages).where(eq(artworkRakingImages.id, target.id));

  await writeAuditLog({
    actorUserId,
    action: 'artwork.raking-light.remove',
    entityType: 'artwork',
    entityId: artworkId,
    metadata: { imageId: target.id, lightingAngle: angle, storagePath: target.storagePath },
  });

  return {
    removedId: target.id,
    lightingAngle: angle,
    storagePath: target.storagePath,
    rakingLight: (await getArtworkById(artworkId, { publicOnly: false, includePrivateMedia: true })).rakingLight,
  };
}

export async function addArtworkMedia(artworkId, payload, actorUserId) {
  await getArtworkById(artworkId, { publicOnly: false, includePrivateMedia: true });

  const [created] = await db.insert(artworkMedia).values({
    artworkId,
    mediaType: payload.mediaType,
    storageBucket: payload.storageBucket,
    storagePath: payload.storagePath,
    originalFilename: payload.originalFilename ?? null,
    mimeType: payload.mimeType ?? null,
    fileSizeBytes: payload.fileSizeBytes ?? null,
    accessLevel: payload.accessLevel,
    displayOrder: payload.displayOrder ?? 0,
  }).returning();

  await writeAuditLog({
    actorUserId,
    action: 'artwork.media.add',
    entityType: 'artwork',
    entityId: artworkId,
    metadata: { mediaId: created.id, mediaType: created.mediaType },
  });

  return created;
}

export async function replaceArtworkHandSigns(artworkId, payload, actorUserId) {
  await persistArtworkHandSigns(artworkId, payload, actorUserId);
  return getArtworkById(artworkId, { publicOnly: false, includePrivateMedia: true });
}

export default {
  listArtworks,
  getArtworksByIds,
  getArtworkById,
  userHasPurchasedArtwork,
  createArtwork,
  updateArtwork,
  archiveArtwork,
  deleteArtworkPermanently,
  addArtworkImage,
  removeArtworkImage,
  reorderArtworkImages,
  updateArtworkRakingLightEnabled,
  upsertArtworkRakingImage,
  removeArtworkRakingImage,
  replaceArtworkHandSigns,
  addArtworkMedia,
};
