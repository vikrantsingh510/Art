import { and, asc, count, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { db } from '../config/database.js';
import {
  artforms,
  artworkArtforms,
  artworkImages,
  artworks,
  categories,
  collectionArtworks,
  collections,
} from '../db/schema/index.js';
import {
  ARTFORM_EXHIBITION_IDS,
  assignArtformCoverImages,
  mapAdminArtform,
  mapPublicArtform,
} from '../lib/artwork-classification.js';
import { assertCoverStoragePathForArtform } from '../lib/artform-cover.js';
import { assertCoverStoragePathForCollection } from '../lib/collection-cover.js';
import { ApiError } from '../utils/ApiError.js';
import { isUniqueViolation } from '../utils/pg-error.js';
import { slugify, uniqueSlug } from '../utils/slug.js';
import { writeAuditLog } from './audit.service.js';

async function loadArtformCoverImages(artformIds) {
  if (!artformIds.length) {
    return new Map();
  }

  const candidates = await db
    .select({
      artformId: artworkArtforms.artformId,
      artworkId: artworks.id,
      storagePath: artworkImages.storagePath,
      altText: artworkImages.altText,
      isPrimary: artworkImages.isPrimary,
      displayOrder: artworkImages.displayOrder,
    })
    .from(artworkArtforms)
    .innerJoin(artworks, and(
      eq(artworks.id, artworkArtforms.artworkId),
      eq(artworks.status, 'published'),
    ))
    .innerJoin(artworkImages, eq(artworkImages.artworkId, artworks.id))
    .where(inArray(artworkArtforms.artformId, artformIds))
    .orderBy(
      desc(artworkImages.isPrimary),
      asc(artworkImages.displayOrder),
      desc(artworks.createdAt),
      asc(artworks.id),
    );

  return assignArtformCoverImages(artformIds, candidates);
}

function withArtworkCoverImage(item, covers) {
  return {
    ...item,
    coverImage: covers.get(item.id) || null,
  };
}

export async function listArtforms({ activeOnly = true, admin = false } = {}) {
  const query = db
    .select()
    .from(artforms)
    .orderBy(asc(artforms.sortOrder), asc(artforms.name));
  const rows = activeOnly
    ? await query.where(eq(artforms.isActive, true))
    : await query;
  const mapper = admin ? mapAdminArtform : mapPublicArtform;
  const mapped = rows.map(mapper).filter(Boolean);
  const covers = await loadArtformCoverImages(mapped.map((item) => item.id));
  return mapped.map((item) => withArtworkCoverImage(item, covers));
}

async function getArtformRow(artformId) {
  const [row] = await db.select().from(artforms).where(eq(artforms.id, artformId)).limit(1);
  if (!row) {
    throw new ApiError(404, 'Artform not found');
  }
  return row;
}

export async function getArtformById(artformId, { admin = false } = {}) {
  const row = await getArtformRow(artformId);
  const mapper = admin ? mapAdminArtform : mapPublicArtform;
  const covers = await loadArtformCoverImages([row.id]);
  return withArtworkCoverImage(mapper(row), covers);
}

export async function createArtform(payload, actorUserId) {
  if (payload.coverImagePath) {
    throw new ApiError(400, 'Upload a cover after the artform is created.');
  }
  const name = String(payload.name || '').trim();
  if (!name) {
    throw new ApiError(400, 'Artform name is required.');
  }
  const slug = slugify(name);
  const exhibition = payload.exhibition || null;
  if (exhibition && !ARTFORM_EXHIBITION_IDS.includes(exhibition)) {
    throw new ApiError(400, 'Choose The Gilded Edit, Songs of the Forest, Temple and Scroll, or no exhibition.');
  }

  const [clash] = await db
    .select({ id: artforms.id, name: artforms.name, slug: artforms.slug })
    .from(artforms)
    .where(or(
      eq(artforms.slug, slug),
      sql`lower(${artforms.name}) = ${name.toLowerCase()}`,
    ))
    .limit(1);
  if (clash) {
    throw new ApiError(409, 'An artform with this name or slug already exists.');
  }

  const [maxRow] = await db
    .select({
      maxOrder: sql`coalesce(max(${artforms.sortOrder}), 0)::int`.as('maxOrder'),
    })
    .from(artforms);

  try {
    const [created] = await db.insert(artforms).values({
      name,
      slug,
      exhibition,
      sortOrder: Number(maxRow?.maxOrder ?? 0) + 1,
      isActive: true,
    }).returning();

    await writeAuditLog({
      actorUserId,
      action: 'artform.create',
      entityType: 'artform',
      entityId: created.id,
    });

    return withArtworkCoverImage(mapPublicArtform(created), new Map());
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError(409, 'An artform with this name or slug already exists.');
    }
    throw error;
  }
}

export async function updateArtform(artformId, payload, actorUserId) {
  await getArtformRow(artformId);
  const updates = {};
  for (const [key, value] of Object.entries(payload || {})) {
    if (value !== undefined) {
      updates[key] = value;
    }
  }

  if (Object.prototype.hasOwnProperty.call(updates, 'coverImagePath')) {
    if (updates.coverImagePath) {
      assertCoverStoragePathForArtform(artformId, updates.coverImagePath);
    } else {
      updates.coverImagePath = null;
    }
  }

  if (updates.name) {
    const name = String(updates.name).trim();
    const [clash] = await db
      .select({ id: artforms.id })
      .from(artforms)
      .where(and(
        sql`lower(${artforms.name}) = ${name.toLowerCase()}`,
        sql`${artforms.id} <> ${artformId}`,
      ))
      .limit(1);
    if (clash) {
      throw new ApiError(409, 'An artform with this name or slug already exists.');
    }
    updates.name = name;
  }

  if (updates.exhibition && !ARTFORM_EXHIBITION_IDS.includes(updates.exhibition)) {
    throw new ApiError(400, 'Choose The Gilded Edit, Songs of the Forest, Temple and Scroll, or no exhibition.');
  }

  delete updates.slug;

  if (Object.keys(updates).length === 0) {
    return getArtformById(artformId, { admin: true });
  }

  const [updated] = await db.update(artforms).set(updates).where(eq(artforms.id, artformId)).returning();
  await writeAuditLog({
    actorUserId,
    action: 'artform.update',
    entityType: 'artform',
    entityId: artformId,
  });
  return getArtformById(updated.id, { admin: true });
}

export async function listCategories({ activeOnly = true } = {}) {
  const query = db.select().from(categories).orderBy(desc(categories.createdAt));
  if (activeOnly) {
    return query.where(eq(categories.isActive, true));
  }
  return query;
}

export async function createCategory(payload, actorUserId) {
  const [created] = await db.insert(categories).values({
    name: payload.name,
    slug: payload.slug || uniqueSlug(payload.name),
    description: payload.description ?? null,
    isActive: payload.isActive ?? true,
  }).returning();

  await writeAuditLog({
    actorUserId,
    action: 'category.create',
    entityType: 'category',
    entityId: created.id,
  });

  return created;
}

export async function updateCategory(categoryId, payload, actorUserId) {
  const [existing] = await db.select().from(categories).where(eq(categories.id, categoryId)).limit(1);
  if (!existing) {
    throw new ApiError(404, 'Category not found');
  }

  const [updated] = await db.update(categories).set(payload).where(eq(categories.id, categoryId)).returning();
  await writeAuditLog({
    actorUserId,
    action: 'category.update',
    entityType: 'category',
    entityId: categoryId,
  });
  return updated;
}

function mapCollection(row, extras = {}) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    coverImagePath: row.coverImagePath,
    isPublished: row.isPublished,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    ...extras,
  };
}

function resolveCollectionSlug(name, requestedSlug) {
  if (requestedSlug) {
    return slugify(requestedSlug);
  }
  return slugify(name);
}

async function getCollectionRow(collectionId) {
  const [row] = await db.select().from(collections).where(eq(collections.id, collectionId)).limit(1);
  if (!row) {
    throw new ApiError(404, 'Collection not found');
  }
  return row;
}

async function countCollectionArtworks(collectionIds) {
  if (collectionIds.length === 0) {
    return new Map();
  }
  const rows = await db
    .select({
      collectionId: collectionArtworks.collectionId,
      artworkCount: count(),
    })
    .from(collectionArtworks)
    .where(inArray(collectionArtworks.collectionId, collectionIds))
    .groupBy(collectionArtworks.collectionId);
  return new Map(rows.map((row) => [row.collectionId, Number(row.artworkCount || 0)]));
}

async function loadCollectionMembers(collectionId) {
  const members = await db
    .select({
      displayOrder: collectionArtworks.displayOrder,
      artwork: artworks,
    })
    .from(collectionArtworks)
    .innerJoin(artworks, eq(artworks.id, collectionArtworks.artworkId))
    .where(eq(collectionArtworks.collectionId, collectionId))
    .orderBy(asc(collectionArtworks.displayOrder), asc(artworks.id));

  const artworkIds = members.map((member) => member.artwork.id);
  const images = artworkIds.length > 0
    ? await db.select().from(artworkImages).where(inArray(artworkImages.artworkId, artworkIds))
    : [];
  const imagesByArtwork = new Map();
  for (const image of images) {
    const current = imagesByArtwork.get(image.artworkId) || [];
    current.push(image);
    imagesByArtwork.set(image.artworkId, current);
  }

  return members.map((member) => {
    const artworkImagesForLot = [...(imagesByArtwork.get(member.artwork.id) || [])]
      .sort((a, b) => Number(a.displayOrder || 0) - Number(b.displayOrder || 0));
    const primary = artworkImagesForLot.find((image) => image.isPrimary) || artworkImagesForLot[0] || null;
    return {
      id: member.artwork.id,
      title: member.artwork.title,
      artistName: member.artwork.artistName,
      status: member.artwork.status,
      displayOrder: member.displayOrder,
      storagePath: primary?.storagePath || null,
    };
  });
}

export async function listCollections({ publishedOnly = true, includeCounts = false } = {}) {
  const query = db.select().from(collections).orderBy(desc(collections.updatedAt), desc(collections.createdAt));
  const rows = publishedOnly
    ? await query.where(eq(collections.isPublished, true))
    : await query;
  if (!includeCounts) {
    return rows.map((row) => mapCollection(row));
  }
  const counts = await countCollectionArtworks(rows.map((row) => row.id));
  return rows.map((row) => mapCollection(row, {
    artworkCount: counts.get(row.id) || 0,
  }));
}

export async function getCollectionById(collectionId, { publishedOnly = true, includeMembers = false } = {}) {
  const row = await getCollectionRow(collectionId);
  if (publishedOnly && !row.isPublished) {
    throw new ApiError(404, 'Collection not found');
  }

  const members = await loadCollectionMembers(collectionId);
  const visibleMembers = publishedOnly
    ? members.filter((member) => member.status === 'published')
    : members;

  return mapCollection(row, {
    artworkCount: publishedOnly ? visibleMembers.length : members.length,
    artworkIds: visibleMembers.map((member) => member.id),
    ...(includeMembers ? { artworks: visibleMembers } : {}),
  });
}

export async function createCollection(payload, actorUserId) {
  if (payload.coverImagePath) {
    throw new ApiError(400, 'Upload a cover after the collection is created.');
  }

  const values = {
    name: payload.name,
    slug: resolveCollectionSlug(payload.name, payload.slug),
    description: payload.description ?? null,
    coverImagePath: null,
    isPublished: payload.isPublished ?? false,
  };

  let created;
  try {
    [created] = await db.insert(collections).values(values).returning();
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError(409, 'A collection with this slug already exists.');
    }
    throw error;
  }

  await writeAuditLog({
    actorUserId,
    action: 'collection.create',
    entityType: 'collection',
    entityId: created.id,
    metadata: { slug: created.slug, isPublished: created.isPublished },
  });

  return getCollectionById(created.id, { publishedOnly: false, includeMembers: true });
}

export async function updateCollection(collectionId, payload, actorUserId) {
  const existing = await getCollectionRow(collectionId);
  const updates = { ...payload };

  if (updates.slug) {
    updates.slug = slugify(updates.slug);
  }

  if (Object.prototype.hasOwnProperty.call(updates, 'coverImagePath') && updates.coverImagePath) {
    assertCoverStoragePathForCollection(collectionId, updates.coverImagePath);
  }

  let updated;
  try {
    [updated] = await db.update(collections).set(updates).where(eq(collections.id, collectionId)).returning();
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError(409, 'A collection with this slug already exists.');
    }
    throw error;
  }

  await writeAuditLog({
    actorUserId,
    action: Object.prototype.hasOwnProperty.call(payload, 'isPublished')
      && payload.isPublished !== existing.isPublished
      ? (payload.isPublished ? 'collection.publish' : 'collection.unpublish')
      : 'collection.update',
    entityType: 'collection',
    entityId: collectionId,
    metadata: {
      slug: updated.slug,
      previousSlug: existing.slug,
      isPublished: updated.isPublished,
    },
  });

  return getCollectionById(collectionId, { publishedOnly: false, includeMembers: true });
}

export async function addArtworkToCollection(collectionId, payload, actorUserId) {
  await getCollectionRow(collectionId);
  const [artwork] = await db.select({ id: artworks.id }).from(artworks).where(eq(artworks.id, payload.artworkId)).limit(1);
  if (!artwork) {
    throw new ApiError(400, 'Artwork not found.');
  }

  const [created] = await db.insert(collectionArtworks).values({
    collectionId,
    artworkId: payload.artworkId,
    displayOrder: payload.displayOrder ?? 0,
  }).onConflictDoNothing().returning();

  await writeAuditLog({
    actorUserId,
    action: 'collection.artwork.add',
    entityType: 'collection',
    entityId: collectionId,
    metadata: { artworkId: payload.artworkId },
  });

  return created || { collectionId, artworkId: payload.artworkId, displayOrder: payload.displayOrder ?? 0 };
}

export async function replaceCollectionArtworks(collectionId, artworkIds, actorUserId) {
  await getCollectionRow(collectionId);

  const uniqueIds = [...new Set(artworkIds)];
  if (uniqueIds.length !== artworkIds.length) {
    throw new ApiError(400, 'Artwork associations cannot contain duplicate ids.');
  }

  if (uniqueIds.length > 0) {
    const rows = await db
      .select({ id: artworks.id })
      .from(artworks)
      .where(inArray(artworks.id, uniqueIds));
    if (rows.length !== uniqueIds.length) {
      throw new ApiError(400, 'One or more artworks were not found.');
    }
  }

  await db.transaction(async (tx) => {
    await tx.delete(collectionArtworks).where(eq(collectionArtworks.collectionId, collectionId));
    if (uniqueIds.length > 0) {
      await tx.insert(collectionArtworks).values(
        uniqueIds.map((artworkId, index) => ({
          collectionId,
          artworkId,
          displayOrder: index,
        })),
      );
    }
  });

  await writeAuditLog({
    actorUserId,
    action: 'collection.artworks.replace',
    entityType: 'collection',
    entityId: collectionId,
    metadata: { artworkIds: uniqueIds },
  });

  return getCollectionById(collectionId, { publishedOnly: false, includeMembers: true });
}

export default {
  listCategories,
  createCategory,
  updateCategory,
  listCollections,
  getCollectionById,
  createCollection,
  updateCollection,
  addArtworkToCollection,
  replaceCollectionArtworks,
};
