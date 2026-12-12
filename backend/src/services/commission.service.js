import { and, desc, eq, gte, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from '../config/database.js';
import {
  artforms,
  artists,
  artworkArtforms,
  artworkImages,
  artworks,
  commissionRequests,
} from '../db/schema/index.js';
import { sortArtworkImages } from '../lib/artwork-images.js';
import {
  COMMISSION_COLOUR_IDS,
  COMMISSION_DUPLICATE_WINDOW_MS,
  COMMISSION_ROOMS,
  COMMISSION_SIZES,
  composeCommissionBrief,
  generateCommissionReference,
  isCommissionAvailable,
  normalizeCommissionColours,
  toAdminCommission,
  toCustomerCommission,
  toPublicCommission,
} from '../lib/commission.js';
import { ApiError } from '../utils/ApiError.js';
import { isUndefinedTable, isUniqueViolation } from '../utils/pg-error.js';
import { writeAuditLog } from './audit.service.js';
import { enqueueNotification } from './notification.service.js';
import { getAdminSiteSettings } from './settings.service.js';

const WORKS_PER_ARTIST = 6;

function schemaMissing(error) {
  return isUndefinedTable(error);
}

async function adminNotifyEmail() {
  const configured = String(process.env.COMMISSION_ADMIN_EMAIL || process.env.VIEWING_ADMIN_EMAIL || '').trim();
  if (configured) {
    return configured;
  }
  try {
    const settings = await getAdminSiteSettings();
    return settings.contactEmail || null;
  } catch {
    return null;
  }
}

async function enqueueCommissionMail({
  eventType,
  recipientEmail,
  request,
  extra = {},
  executor,
}) {
  if (!recipientEmail) {
    return { skipped: true, reason: 'missing_recipient' };
  }
  return enqueueNotification({
    eventType,
    recipientEmail,
    payload: {
      fullName: extra.fullName || request.customerName,
      email: recipientEmail,
      reference: request.reference,
      artistName: extra.artistName,
      artformName: extra.artformName,
    },
    idempotencyKey: `${eventType}:${request.id}:${extra.suffix || 'default'}`,
    executor,
  });
}

function workPreview(artwork, images) {
  const sorted = sortArtworkImages(images);
  return {
    id: artwork.id,
    title: artwork.title,
    medium: artwork.medium || null,
    images: sorted.map((image) => ({
      id: image.id,
      storagePath: image.storagePath,
      altText: image.altText,
      isPrimary: image.isPrimary,
      displayOrder: image.displayOrder,
    })),
  };
}

export async function getCommissionOptions() {
  try {
    const [artistRows, artformRows] = await Promise.all([
      db.select({
        id: artists.id,
        name: artists.name,
        slug: artists.slug,
        shortBio: artists.shortBio,
        profileImagePath: artists.profileImagePath,
        profileImageAlt: artists.profileImageAlt,
        artisticStyle: artists.artisticStyle,
        location: artists.location,
      }).from(artists).where(eq(artists.status, 'published')).orderBy(artists.name),
      db.select({
        id: artforms.id,
        name: artforms.name,
        slug: artforms.slug,
        coverImagePath: artforms.coverImagePath,
        sortOrder: artforms.sortOrder,
      }).from(artforms).where(eq(artforms.isActive, true)).orderBy(artforms.sortOrder, artforms.name),
    ]);

    const artistIds = artistRows.map((row) => row.id);
    let workRows = [];
    let imageRows = [];
    let linkRows = [];
    if (artistIds.length > 0) {
      workRows = await db.select({
        id: artworks.id,
        artistId: artworks.artistId,
        title: artworks.title,
        medium: artworks.medium,
        createdAt: artworks.createdAt,
      }).from(artworks).where(and(
        eq(artworks.status, 'published'),
        inArray(artworks.artistId, artistIds),
      )).orderBy(desc(artworks.createdAt));

      const artworkIds = workRows.map((row) => row.id);
      if (artworkIds.length > 0) {
        [imageRows, linkRows] = await Promise.all([
          db.select().from(artworkImages).where(inArray(artworkImages.artworkId, artworkIds)),
          db.select().from(artworkArtforms).where(inArray(artworkArtforms.artworkId, artworkIds)),
        ]);
      }
    }

    const imagesByArtwork = new Map();
    for (const image of imageRows) {
      const list = imagesByArtwork.get(image.artworkId) || [];
      list.push(image);
      imagesByArtwork.set(image.artworkId, list);
    }

    const artformIdsByArtwork = new Map();
    for (const link of linkRows) {
      const list = artformIdsByArtwork.get(link.artworkId) || [];
      list.push(link.artformId);
      artformIdsByArtwork.set(link.artworkId, list);
    }

    const worksByArtist = new Map();
    const artformIdsByArtist = new Map();
    for (const work of workRows) {
      const artistWorks = worksByArtist.get(work.artistId) || [];
      if (artistWorks.length < WORKS_PER_ARTIST) {
        artistWorks.push(workPreview(work, imagesByArtwork.get(work.id) || []));
        worksByArtist.set(work.artistId, artistWorks);
      }
      const existing = artformIdsByArtist.get(work.artistId) || new Set();
      for (const artformId of artformIdsByArtwork.get(work.id) || []) {
        existing.add(artformId);
      }
      artformIdsByArtist.set(work.artistId, existing);
    }

    const mappedArtists = artistRows
      .map((artist) => ({
        ...artist,
        artformIds: [...(artformIdsByArtist.get(artist.id) || [])],
        works: worksByArtist.get(artist.id) || [],
      }))
      .filter((artist) => artist.artformIds.length > 0);
    const offeredArtformIds = new Set(mappedArtists.flatMap((artist) => artist.artformIds));
    const offeredArtforms = artformRows.filter((artform) => offeredArtformIds.has(artform.id));

    return {
      available: isCommissionAvailable({
        artistCount: mappedArtists.length,
        artformCount: offeredArtforms.length,
      }),
      sizes: COMMISSION_SIZES,
      rooms: COMMISSION_ROOMS,
      colours: COMMISSION_COLOUR_IDS,
      artforms: offeredArtforms,
      artists: mappedArtists,
    };
  } catch (error) {
    if (schemaMissing(error)) {
      return {
        available: false,
        sizes: COMMISSION_SIZES,
        rooms: COMMISSION_ROOMS,
        colours: COMMISSION_COLOUR_IDS,
        artforms: [],
        artists: [],
      };
    }
    throw error;
  }
}

async function loadEligibleArtist(artistId, executor = db) {
  const [artist] = await executor.select().from(artists).where(eq(artists.id, artistId)).limit(1);
  if (!artist) {
    throw new ApiError(400, 'Choose a valid artist.');
  }
  if (artist.status !== 'published') {
    throw new ApiError(400, 'That artist is not available for commissions.');
  }
  return artist;
}

async function loadEligibleArtform(artformId, executor = db) {
  const [artform] = await executor.select().from(artforms).where(eq(artforms.id, artformId)).limit(1);
  if (!artform) {
    throw new ApiError(400, 'Choose a valid tradition.');
  }
  if (!artform.isActive) {
    throw new ApiError(400, 'That tradition is not available for commissions.');
  }
  return artform;
}

async function assertArtistOffersArtform(artistId, artformId, executor = db) {
  const [link] = await executor
    .select({ artformId: artworkArtforms.artformId })
    .from(artworkArtforms)
    .innerJoin(artworks, eq(artworks.id, artworkArtforms.artworkId))
    .where(and(
      eq(artworks.artistId, artistId),
      eq(artworks.status, 'published'),
      eq(artworkArtforms.artformId, artformId),
    ))
    .limit(1);
  if (!link) {
    throw new ApiError(400, 'That artist is not listed for this tradition.');
  }
}

async function findRecentDuplicate({ artistId, customerEmail, originalDescription }, executor = db) {
  const since = new Date(Date.now() - COMMISSION_DUPLICATE_WINDOW_MS);
  const [existing] = await executor
    .select()
    .from(commissionRequests)
    .where(and(
      eq(commissionRequests.artistId, artistId),
      ilike(commissionRequests.customerEmail, customerEmail),
      eq(commissionRequests.originalDescription, originalDescription),
      gte(commissionRequests.createdAt, since),
    ))
    .orderBy(desc(commissionRequests.createdAt))
    .limit(1);
  return existing || null;
}

export async function createCommissionRequest(body, { actor = null, ipAddress } = {}) {
  const artist = await loadEligibleArtist(body.artistId);
  const artform = await loadEligibleArtform(body.artformId);
  await assertArtistOffersArtform(artist.id, artform.id);
  const colours = normalizeCommissionColours(body.colours);
  const originalDescription = String(body.description || '').trim();
  const occasion = String(body.occasion || '').trim() || null;
  const additionalNotes = String(body.additionalNotes || '').trim() || null;
  const brief = String(body.brief || '').trim() || composeCommissionBrief({
    description: originalDescription,
    colours,
    sizeId: body.size,
    displayLocation: body.displayLocation,
    occasion,
    artistName: artist.name,
  });
  const customerEmail = String(body.customerEmail || '').trim().toLowerCase();
  const customerUserId = actor?.userId || null;

  const duplicate = await findRecentDuplicate({
    artistId: artist.id,
    customerEmail,
    originalDescription,
  });
  if (duplicate) {
    throw new ApiError(409, `This commission brief was already received. Reference ${duplicate.reference}.`, {
      reference: duplicate.reference,
    });
  }

  let created;
  await db.transaction(async (tx) => {
    const values = {
      reference: generateCommissionReference(),
      status: 'submitted',
      artistId: artist.id,
      artformId: artform.id,
      customerUserId,
      customerName: String(body.customerName || '').trim(),
      customerEmail,
      customerPhone: String(body.customerPhone || '').trim(),
      originalDescription,
      brief,
      preferredColours: colours,
      requestedSize: body.size,
      displayLocation: body.displayLocation,
      occasion,
      additionalNotes,
    };

    try {
      const [row] = await tx.insert(commissionRequests).values(values).returning();
      created = row;
    } catch (error) {
      if (isUniqueViolation(error)) {
        values.reference = generateCommissionReference();
        const [row] = await tx.insert(commissionRequests).values(values).returning();
        created = row;
      } else {
        throw error;
      }
    }

    await writeAuditLog({
      actorUserId: customerUserId,
      action: 'commission.submitted',
      entityType: 'commission_request',
      entityId: created.id,
      metadata: {
        reference: created.reference,
        artistId: artist.id,
        artformId: artform.id,
      },
      ipAddress,
      executor: tx,
    });

    await enqueueCommissionMail({
      eventType: 'commission.submitted_customer',
      recipientEmail: customerEmail,
      request: created,
      extra: { artistName: artist.name, artformName: artform.name },
      executor: tx,
    });

    const adminEmail = await adminNotifyEmail();
    await enqueueCommissionMail({
      eventType: 'commission.submitted_admin',
      recipientEmail: adminEmail,
      request: created,
      extra: { artistName: artist.name, artformName: artform.name, suffix: 'admin' },
      executor: tx,
    });
  });

  return toPublicCommission(created, { artist, artform });
}

async function hydrateRequest(row) {
  if (!row) {
    return null;
  }
  const [[artist], [artform]] = await Promise.all([
    db.select().from(artists).where(eq(artists.id, row.artistId)).limit(1),
    db.select().from(artforms).where(eq(artforms.id, row.artformId)).limit(1),
  ]);
  return { row, artist, artform };
}

export async function listMineCommissionRequests(userId) {
  if (!userId) {
    throw new ApiError(401, 'Authentication required');
  }
  const rows = await db
    .select()
    .from(commissionRequests)
    .where(eq(commissionRequests.customerUserId, userId))
    .orderBy(desc(commissionRequests.createdAt));

  const hydrated = await Promise.all(rows.map((row) => hydrateRequest(row)));
  return {
    items: hydrated.map(({ row, artist, artform }) => toCustomerCommission(row, { artist, artform })),
  };
}

export async function getMineCommissionRequest(userId, reference) {
  if (!userId) {
    throw new ApiError(401, 'Authentication required');
  }
  const [row] = await db
    .select()
    .from(commissionRequests)
    .where(and(
      eq(commissionRequests.reference, reference),
      eq(commissionRequests.customerUserId, userId),
    ))
    .limit(1);
  if (!row) {
    throw new ApiError(404, 'Commission request not found');
  }
  const { artist, artform } = await hydrateRequest(row);
  return toCustomerCommission(row, { artist, artform });
}

export async function listAdminCommissionRequests(query = {}) {
  const page = query.page || 1;
  const limit = query.limit || 20;
  const offset = (page - 1) * limit;
  const filters = [];
  if (query.status) {
    filters.push(eq(commissionRequests.status, query.status));
  }
  if (query.artistId) {
    filters.push(eq(commissionRequests.artistId, query.artistId));
  }
  if (query.q) {
    const needle = `%${query.q}%`;
    filters.push(or(
      ilike(commissionRequests.reference, needle),
      ilike(commissionRequests.customerName, needle),
      ilike(commissionRequests.customerEmail, needle),
    ));
  }
  const where = filters.length ? and(...filters) : undefined;

  const [countRow] = await db
    .select({ total: sql`count(*)::int` })
    .from(commissionRequests)
    .where(where);
  const rows = await db
    .select()
    .from(commissionRequests)
    .where(where)
    .orderBy(desc(commissionRequests.createdAt))
    .limit(limit)
    .offset(offset);

  const hydrated = await Promise.all(rows.map((row) => hydrateRequest(row)));
  return {
    items: hydrated.map(({ row, artist, artform }) => toAdminCommission(row, { artist, artform })),
    total: countRow?.total || 0,
    page,
    limit,
  };
}

export async function getAdminCommissionRequest(id) {
  const [row] = await db.select().from(commissionRequests).where(eq(commissionRequests.id, id)).limit(1);
  if (!row) {
    throw new ApiError(404, 'Commission request not found');
  }
  const { artist, artform } = await hydrateRequest(row);
  return toAdminCommission(row, { artist, artform });
}

export async function patchAdminCommissionRequest(id, body, { actorUserId, ipAddress } = {}) {
  const [existing] = await db.select().from(commissionRequests).where(eq(commissionRequests.id, id)).limit(1);
  if (!existing) {
    throw new ApiError(404, 'Commission request not found');
  }

  const patch = {};
  if (body.status !== undefined) {
    patch.status = body.status;
  }
  if (body.adminNotes !== undefined) {
    patch.adminNotes = body.adminNotes;
  }
  if (body.quotedPricePaise !== undefined) {
    patch.quotedPricePaise = body.quotedPricePaise;
  }
  if (body.estimatedTimeline !== undefined) {
    patch.estimatedTimeline = body.estimatedTimeline;
  }
  if (Object.keys(patch).length === 0) {
    throw new ApiError(400, 'Provide at least one admin field to update');
  }

  const [updated] = await db
    .update(commissionRequests)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(commissionRequests.id, id))
    .returning();

  await writeAuditLog({
    actorUserId,
    action: 'commission.admin_updated',
    entityType: 'commission_request',
    entityId: updated.id,
    metadata: {
      reference: updated.reference,
      fields: Object.keys(patch),
      status: updated.status,
    },
    ipAddress,
  });

  const { artist, artform } = await hydrateRequest(updated);
  return toAdminCommission(updated, { artist, artform });
}

export default {
  getCommissionOptions,
  createCommissionRequest,
  listMineCommissionRequests,
  getMineCommissionRequest,
  listAdminCommissionRequests,
  getAdminCommissionRequest,
  patchAdminCommissionRequest,
};
