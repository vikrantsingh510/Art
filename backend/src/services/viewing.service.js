import { and, desc, eq, gte, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { env } from '../config/env.js';
import { db } from '../config/database.js';
import {
  artworks,
  viewingBookingArtworks,
  viewingBookingEvents,
  viewingBookings,
  viewingResourceExceptions,
  viewingResourceHours,
  viewingResources,
} from '../db/schema/index.js';
import {
  addCalendarDays,
  availableSlotsForSchedule,
  BUSINESS_TIMEZONE,
  dateKeyInTimeZone,
  formatPendingAge,
  generateBookingReference,
  generateCalendarRequestId,
  generateManageToken,
  GURUGRAM_LOCATION,
  isExactSessionDuration,
  meetsAdvanceRule,
  modeUsesMeet,
  parseTimeZone,
  publicSlotPayload,
  viewingHoursConfigured,
  sessionEnd,
  SLOT_HOLDING_STATUSES,
  slotMatchesSchedule,
  VIEWING_MODE_META,
  VIEWING_MODES,
  wallTimeToUtc,
  withinChangeCutoff,
} from '../lib/viewing-schedule.js';
import { ApiError } from '../utils/ApiError.js';
import { isDeadlock, isSerializationFailure, isUniqueViolation } from '../utils/pg-error.js';
import { writeAuditLog } from './audit.service.js';
import { googleCalendarAdapter, googleCalendarConfigured } from './google-calendar.adapter.js';
import { enqueueNotification } from './notification.service.js';
import { getAdminSiteSettings } from './settings.service.js';

const SESSION_HOLD_PAD = 60 * 60 * 1000;
const VIEWING_SLOT_LOCK_NS = 8742100;
const MODE_SCHEDULE_NAMES = {
  curator_video: 'Curator video',
  artist_studio: 'Artist studio video',
  in_person: 'In-person Gurugram',
};

let calendarAdapter = googleCalendarAdapter;

export function setViewingCalendarAdapter(adapter) {
  calendarAdapter = adapter;
}

export function resetViewingCalendarAdapter() {
  calendarAdapter = googleCalendarAdapter;
}

function viewingSlotLockKeys(mode, startsAt) {
  const modeIndex = VIEWING_MODES.indexOf(mode);
  if (modeIndex < 0) {
    throw new ApiError(400, 'Unknown viewing mode');
  }
  return {
    key1: VIEWING_SLOT_LOCK_NS + modeIndex,
    key2: Math.floor(new Date(startsAt).getTime() / 1000),
  };
}

export async function lockViewingSlot(executor, mode, startsAt) {
  const { key1, key2 } = viewingSlotLockKeys(mode, startsAt);
  await executor.execute(sql`SELECT pg_advisory_xact_lock(${key1}::int, ${key2}::int)`);
}

function rethrowViewingSlotConflict(error, message) {
  if (error instanceof ApiError) {
    throw error;
  }
  if (isUniqueViolation(error) || isDeadlock(error) || isSerializationFailure(error)) {
    throw new ApiError(409, message);
  }
  throw error;
}

function emailsMatch(left, right) {
  return String(left || '').trim().toLowerCase() === String(right || '').trim().toLowerCase();
}

function associatedCustomerUserId(actor, bookingEmail) {
  if (!actor?.userId || !emailsMatch(actor.email, bookingEmail)) {
    return null;
  }
  return actor.userId;
}

function customerOwnsBooking(booking, user) {
  if (!booking || !user?.id) {
    return false;
  }
  if (booking.customerUserId) {
    return booking.customerUserId === user.id;
  }
  return emailsMatch(booking.customerEmail, user.email);
}

function customerOwnershipWhere(user) {
  const email = String(user?.email || '').trim().toLowerCase();
  const clauses = [eq(viewingBookings.customerUserId, user.id)];
  if (email) {
    clauses.push(and(
      isNull(viewingBookings.customerUserId),
      sql`lower(${viewingBookings.customerEmail}) = ${email}`,
    ));
  }
  return or(...clauses);
}

async function claimLegacyOwnership(booking, user) {
  if (!booking || booking.customerUserId || !user?.id || !emailsMatch(booking.customerEmail, user.email)) {
    return booking;
  }
  const [updated] = await db.update(viewingBookings).set({
    customerUserId: user.id,
    updatedAt: new Date(),
  }).where(and(
    eq(viewingBookings.id, booking.id),
    isNull(viewingBookings.customerUserId),
  )).returning();
  return updated || booking;
}

function uniqueArtworkIds(values) {
  return [...new Set((values || []).map((id) => String(id || '').trim()).filter(Boolean))];
}

function manageUrl(reference, token) {
  const origin = String(env.FRONTEND_URL || '').replace(/\/$/, '');
  return `${origin}/live-studio-viewing/bookings/${encodeURIComponent(reference)}?token=${encodeURIComponent(token)}`;
}

function timingFields(booking) {
  return {
    startsAt: new Date(booking.startsAt).toISOString(),
    endsAt: new Date(booking.endsAt).toISOString(),
    customerTimezone: booking.customerTimezone,
    businessTimezone: BUSINESS_TIMEZONE,
  };
}

export function toPublicBooking(booking, {
  artworks: artworkRows = [],
  includeToken = false,
  now = new Date(),
} = {}) {
  const confirmed = booking.status === 'confirmed';
  const video = modeUsesMeet(booking.mode);
  const canChange = ['pending_approval', 'approved', 'confirmed', 'calendar_failed'].includes(booking.status)
    && withinChangeCutoff(booking.startsAt, now);
  const payload = {
    reference: booking.reference,
    status: booking.status,
    mode: booking.mode,
    modeLabel: VIEWING_MODE_META[booking.mode]?.label || booking.mode,
    ...timingFields(booking),
    customerName: booking.customerName,
    artworks: artworkRows.map((row) => ({ id: row.id, title: row.title })),
    notes: booking.customerNotes || null,
    meetUrl: confirmed && video ? booking.meetUrl || null : null,
    location: confirmed && booking.mode === 'in_person' ? GURUGRAM_LOCATION : null,
    awaitingConfirmation: booking.status === 'pending_approval' || booking.status === 'approved' || booking.status === 'calendar_failed',
    canCancel: canChange,
    canReschedule: canChange,
  };
  if (includeToken) {
    payload.manageUrl = manageUrl(booking.reference, booking.manageToken);
    payload.manageToken = booking.manageToken;
  }
  return payload;
}

function toAdminBooking(booking, extras = {}) {
  return {
    id: booking.id,
    reference: booking.reference,
    status: booking.status,
    mode: booking.mode,
    modeLabel: VIEWING_MODE_META[booking.mode]?.label || booking.mode,
    ...timingFields(booking),
    customerName: booking.customerName,
    customerEmail: booking.customerEmail,
    customerPhone: booking.customerPhone,
    customerNotes: booking.customerNotes,
    adminNotes: booking.adminNotes,
    rejectionReason: booking.rejectionReason,
    cancellationReason: booking.cancellationReason,
    cancelledBy: booking.cancelledBy,
    calendarEventId: booking.calendarEventId || null,
    meetUrl: booking.meetUrl || null,
    calendarError: booking.calendarError || null,
    calendarConnected: extras.calendarConnected ?? false,
    pendingAge: booking.status === 'pending_approval'
      ? formatPendingAge(booking.createdAt, extras.now)
      : null,
    createdAt: new Date(booking.createdAt).toISOString(),
    updatedAt: new Date(booking.updatedAt).toISOString(),
    artworks: extras.artworks || [],
    events: extras.events || [],
  };
}

async function loadArtworkRows(ids, executor = db) {
  if (!ids.length) {
    return [];
  }
  return executor
    .select({
      id: artworks.id,
      title: artworks.title,
      status: artworks.status,
      artistId: artworks.artistId,
    })
    .from(artworks)
    .where(inArray(artworks.id, ids));
}

async function assertEligibleArtworks(ids, executor = db) {
  const unique = uniqueArtworkIds(ids);
  if (!unique.length) {
    return [];
  }
  const rows = await loadArtworkRows(unique, executor);
  if (rows.length !== unique.length) {
    throw new ApiError(400, 'One or more artworks could not be found');
  }
  const ineligible = rows.filter((row) => row.status !== 'published');
  if (ineligible.length) {
    throw new ApiError(400, 'Only published artworks can be booked for a viewing');
  }
  return rows;
}

async function recordEvent(executor, {
  bookingId,
  eventType,
  actorType,
  actorUserId,
  payload = {},
}) {
  await executor.insert(viewingBookingEvents).values({
    bookingId,
    eventType,
    actorType,
    actorUserId: actorUserId || null,
    payload,
  });
}

async function adminNotifyEmail() {
  const configured = String(process.env.VIEWING_ADMIN_EMAIL || '').trim();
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

async function enqueueViewingMail({
  eventType,
  recipientEmail,
  booking,
  extra = {},
  scheduledAt,
  executor,
}) {
  if (!recipientEmail) {
    return;
  }
  await enqueueNotification({
    eventType,
    recipientEmail,
    payload: {
      fullName: extra.fullName || booking.customerName,
      email: recipientEmail,
      reference: booking.reference,
      mode: VIEWING_MODE_META[booking.mode]?.label || booking.mode,
      startsAt: new Date(booking.startsAt).toISOString(),
      timezone: extra.timezone || booking.customerTimezone,
      manageUrl: extra.manageUrl || manageUrl(booking.reference, booking.manageToken),
      meetUrl: extra.meetUrl,
      location: extra.location,
      reason: extra.reason,
      artworkTitles: extra.artworkTitles,
    },
    idempotencyKey: `${eventType}:${booking.id}:${extra.suffix || 'default'}`,
    scheduledAt,
    executor,
  });
}

function modeMatchesResource(resource, mode) {
  const meta = VIEWING_MODE_META[mode];
  if (!resource || !meta) {
    return false;
  }
  if (resource.resourceType !== meta.resourceType) {
    return false;
  }
  const modes = Array.isArray(resource.supportedModes) ? resource.supportedModes : [];
  return modes.includes(mode);
}

async function loadModeSchedule(mode, executor = db, { createIfMissing = false } = {}) {
  const meta = VIEWING_MODE_META[mode];
  if (!meta) {
    throw new ApiError(400, 'Unknown viewing mode');
  }
  const rows = await executor
    .select()
    .from(viewingResources)
    .where(eq(viewingResources.resourceType, meta.resourceType));
  const matching = rows.filter((row) => modeMatchesResource(row, mode));
  const hourRows = matching.length
    ? await executor.select({ resourceId: viewingResourceHours.resourceId }).from(viewingResourceHours).where(
      inArray(viewingResourceHours.resourceId, matching.map((row) => row.id)),
    )
    : [];
  const withHours = new Set(hourRows.map((row) => row.resourceId));
  const ranked = [...matching].sort((left, right) => {
    const leftHours = withHours.has(left.id) ? 0 : 1;
    const rightHours = withHours.has(right.id) ? 0 : 1;
    if (leftHours !== rightHours) {
      return leftHours - rightHours;
    }
    const leftActive = left.isActive === false ? 1 : 0;
    const rightActive = right.isActive === false ? 1 : 0;
    if (leftActive !== rightActive) {
      return leftActive - rightActive;
    }
    return new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime();
  });
  if (ranked[0]) {
    return ranked[0];
  }
  if (!createIfMissing) {
    return null;
  }
  const [created] = await executor.insert(viewingResources).values({
    displayName: MODE_SCHEDULE_NAMES[mode] || meta.label,
    resourceType: meta.resourceType,
    isActive: true,
    supportedModes: [mode],
    timezone: BUSINESS_TIMEZONE,
    bufferMinutes: 0,
    locationLabel: mode === 'in_person' ? GURUGRAM_LOCATION : null,
  }).returning();
  return created;
}

async function loadModeMaps(mode, rangeStart, rangeEnd, executor, { createIfMissing = false, lock = false } = {}) {
  const schedule = await loadModeSchedule(mode, executor, { createIfMissing });
  let holdingQuery = executor.select().from(viewingBookings).where(and(
    eq(viewingBookings.mode, mode),
    inArray(viewingBookings.status, SLOT_HOLDING_STATUSES),
    lte(viewingBookings.startsAt, rangeEnd),
    gte(viewingBookings.endsAt, rangeStart),
  ));
  if (lock) {
    holdingQuery = holdingQuery.for('update');
  }
  const holding = await holdingQuery;
  if (!schedule) {
    return {
      schedule: null,
      hours: [],
      exceptions: [],
      bookings: holding,
    };
  }
  const [hours, exceptions] = await Promise.all([
    executor.select().from(viewingResourceHours).where(eq(viewingResourceHours.resourceId, schedule.id)),
    executor.select().from(viewingResourceExceptions).where(and(
      eq(viewingResourceExceptions.resourceId, schedule.id),
      lte(viewingResourceExceptions.startsAt, rangeEnd),
      gte(viewingResourceExceptions.endsAt, rangeStart),
    )),
  ]);
  return { schedule, hours, exceptions, bookings: holding };
}

function groupSlotsByDay(slots, timezone) {
  const days = new Map();
  for (const slot of slots) {
    const key = slot.dateKey || dateKeyInTimeZone(slot.startsAt, timezone);
    if (!days.has(key)) {
      days.set(key, { date: key, slots: [] });
    }
    days.get(key).slots.push(slot);
  }
  return [...days.values()];
}

export async function getPublicAvailability({
  mode,
  timezone,
  from,
  days = 14,
  now = new Date(),
} = {}) {
  const meta = VIEWING_MODE_META[mode];
  if (!meta) {
    throw new ApiError(400, 'Unknown viewing mode');
  }
  const tz = parseTimeZone(timezone);
  const fromDateKey = from || dateKeyInTimeZone(now, tz);
  const rangeStart = new Date(Math.min(
    now.getTime(),
    wallTimeToUtc(fromDateKey, 0, tz).getTime(),
  ) - SESSION_HOLD_PAD);
  const rangeEnd = wallTimeToUtc(addCalendarDays(fromDateKey, Number(days) + 1), 0, tz);
  const maps = await loadModeMaps(mode, rangeStart, rangeEnd, db);
  const slots = availableSlotsForSchedule({
    hours: maps.hours,
    exceptions: maps.exceptions,
    bookings: maps.bookings,
    timezone: maps.schedule?.timezone || BUSINESS_TIMEZONE,
    bufferMinutes: maps.schedule?.bufferMinutes || 0,
    fromDateKey,
    dayCount: Number(days),
    now,
  }).map((slot) => publicSlotPayload(slot, tz));
  return {
    mode,
    timezone: tz,
    businessTimezone: BUSINESS_TIMEZONE,
    sessionMinutes: 30,
    minAdvanceHours: 24,
    hoursConfigured: viewingHoursConfigured(maps.hours),
    days: groupSlotsByDay(slots, tz),
  };
}

async function persistResourceTokens(executor, resourceId, tokens) {
  if (!resourceId) {
    return;
  }
  await executor.update(viewingResources).set({
    googleAccessToken: tokens.accessToken,
    googleTokenExpiresAt: tokens.expiresAt,
    updatedAt: new Date(),
  }).where(eq(viewingResources.id, resourceId));
}

function persistCalendarTokens(resourceId) {
  return (tokens) => persistResourceTokens(db, resourceId, tokens);
}

async function salonCalendarAccount(executor = db) {
  const envToken = String(process.env.GOOGLE_CALENDAR_REFRESH_TOKEN || '').trim();
  if (envToken) {
    return {
      id: null,
      googleRefreshToken: envToken,
      googleAccessToken: process.env.GOOGLE_CALENDAR_ACCESS_TOKEN || null,
      googleTokenExpiresAt: null,
      googleCalendarId: process.env.GOOGLE_CALENDAR_ID || 'primary',
      locationLabel: GURUGRAM_LOCATION,
    };
  }
  const rows = await executor.select().from(viewingResources);
  const connected = rows
    .filter((row) => row.googleRefreshToken)
    .sort((left, right) => new Date(right.googleConnectedAt || 0) - new Date(left.googleConnectedAt || 0));
  return connected[0] || null;
}

async function slotIsOpenForMode({
  mode,
  startsAt,
  ignoreBookingId,
  executor,
  now,
}) {
  const endsAt = sessionEnd(startsAt);
  const rangeStart = new Date(new Date(startsAt).getTime() - SESSION_HOLD_PAD);
  const rangeEnd = new Date(new Date(startsAt).getTime() + SESSION_HOLD_PAD * 2);
  const maps = await loadModeMaps(mode, rangeStart, rangeEnd, executor, { lock: true });
  if (!maps.schedule || !maps.hours.length) {
    return false;
  }
  if (!slotMatchesSchedule({
    startsAt,
    hours: maps.hours,
    timezone: maps.schedule.timezone,
    bufferMinutes: maps.schedule.bufferMinutes,
  })) {
    return false;
  }
  return availableSlotsForSchedule({
    hours: maps.hours,
    exceptions: maps.exceptions,
    bookings: maps.bookings,
    timezone: maps.schedule.timezone,
    bufferMinutes: maps.schedule.bufferMinutes,
    fromDateKey: dateKeyInTimeZone(startsAt, maps.schedule.timezone || BUSINESS_TIMEZONE),
    dayCount: 1,
    now,
    ignoreBookingId,
  }).some((slot) => slot.startsAt.getTime() === new Date(startsAt).getTime()
    && slot.endsAt.getTime() === endsAt.getTime());
}

export async function createPublicBooking(input, { now = new Date(), ipAddress, actor } = {}) {
  const startsAt = new Date(input.startsAt);
  const endsAt = sessionEnd(startsAt);
  if (!isExactSessionDuration(startsAt, endsAt)) {
    throw new ApiError(400, 'Viewing sessions are 30 minutes');
  }
  if (!meetsAdvanceRule(startsAt, now)) {
    throw new ApiError(400, 'Viewings must be requested at least 24 hours in advance');
  }
  const timezone = parseTimeZone(input.customerTimezone);
  const customerEmail = input.customerEmail.trim().toLowerCase();
  const customerUserId = associatedCustomerUserId(actor, customerEmail);
  const artworkRows = await assertEligibleArtworks(input.artworkIds);

  let created;
  try {
    created = await db.transaction(async (tx) => {
      await lockViewingSlot(tx, input.mode, startsAt);
      const open = await slotIsOpenForMode({
        mode: input.mode,
        startsAt,
        executor: tx,
        now,
      });
      if (!open) {
        throw new ApiError(409, 'That time is not available. Please choose another slot.');
      }
      const schedule = await loadModeSchedule(input.mode, tx);
      const [booking] = await tx.insert(viewingBookings).values({
        reference: generateBookingReference(),
        manageToken: generateManageToken(),
        status: 'pending_approval',
        mode: input.mode,
        resourceId: schedule?.id || null,
        startsAt,
        endsAt,
        customerUserId,
        customerName: input.customerName.trim(),
        customerEmail,
        customerPhone: input.customerPhone.trim(),
        customerTimezone: timezone,
        customerNotes: input.notes || null,
        calendarRequestId: generateCalendarRequestId(),
      }).returning();
      if (artworkRows.length) {
        await tx.insert(viewingBookingArtworks).values(
          artworkRows.map((row) => ({ bookingId: booking.id, artworkId: row.id })),
        );
      }
      await recordEvent(tx, {
        bookingId: booking.id,
        eventType: 'booking_requested',
        actorType: 'customer',
        actorUserId: customerUserId,
        payload: { startsAt: startsAt.toISOString(), mode: input.mode },
      });
      return booking;
    });
  } catch (error) {
    rethrowViewingSlotConflict(error, 'That time was just reserved. Please choose another slot.');
  }

  const titles = artworkRows.map((row) => row.title);
  await enqueueViewingMail({
    eventType: 'viewing.requested_customer',
    recipientEmail: created.customerEmail,
    booking: created,
    extra: { artworkTitles: titles },
  });
  await enqueueViewingMail({
    eventType: 'viewing.requested_admin',
    recipientEmail: await adminNotifyEmail(),
    booking: created,
    extra: {
      fullName: 'Salon',
      artworkTitles: titles,
      suffix: 'admin',
    },
  });
  await writeAuditLog({
    actorUserId: null,
    action: 'viewing.booking.create',
    entityType: 'viewing_booking',
    entityId: created.id,
    metadata: { reference: created.reference, mode: created.mode },
    ipAddress,
  });
  return toPublicBooking(created, { artworks: artworkRows, includeToken: true, now });
}

async function bookingByReference(reference, executor = db) {
  const [booking] = await executor
    .select()
    .from(viewingBookings)
    .where(eq(viewingBookings.reference, reference))
    .limit(1);
  return booking || null;
}

async function bookingArtworksFor(bookingId, executor = db) {
  return executor
    .select({
      id: artworks.id,
      title: artworks.title,
    })
    .from(viewingBookingArtworks)
    .innerJoin(artworks, eq(artworks.id, viewingBookingArtworks.artworkId))
    .where(eq(viewingBookingArtworks.bookingId, bookingId));
}

function assertManageToken(booking, token) {
  if (!booking || !token || booking.manageToken !== token) {
    throw new ApiError(404, 'Viewing booking not found');
  }
}

export async function getPublicBooking(reference, token, { now = new Date() } = {}) {
  const booking = await bookingByReference(reference);
  assertManageToken(booking, token);
  const artworkRows = await bookingArtworksFor(booking.id);
  return toPublicBooking(booking, { artworks: artworkRows, now });
}

export async function cancelPublicBooking(reference, token, { reason, now = new Date(), ipAddress, actorUserId = null } = {}) {
  const booking = await bookingByReference(reference);
  assertManageToken(booking, token);
  if (['cancelled', 'rejected', 'completed'].includes(booking.status)) {
    throw new ApiError(409, 'This viewing can no longer be cancelled');
  }
  if (!withinChangeCutoff(booking.startsAt, now)) {
    throw new ApiError(400, 'Cancellations must be made at least 12 hours before the session');
  }
  const updated = await releaseBooking(booking, {
    status: 'cancelled',
    reason,
    actorType: 'customer',
    actorUserId: actorUserId || null,
    ipAddress,
    now,
  });
  return toPublicBooking(updated.booking, { artworks: updated.artworks, now });
}

export async function reschedulePublicBooking(reference, token, { startsAt, now = new Date(), ipAddress, actorUserId = null } = {}) {
  const booking = await bookingByReference(reference);
  assertManageToken(booking, token);
  if (!['pending_approval', 'approved', 'confirmed', 'calendar_failed'].includes(booking.status)) {
    throw new ApiError(409, 'This viewing cannot be rescheduled');
  }
  if (!withinChangeCutoff(booking.startsAt, now)) {
    throw new ApiError(400, 'Rescheduling must be made at least 12 hours before the session');
  }
  const nextStart = new Date(startsAt);
  if (!meetsAdvanceRule(nextStart, now)) {
    throw new ApiError(400, 'The new time must be at least 24 hours from now');
  }
  const updated = await moveBooking(booking, {
    startsAt: nextStart,
    actorType: 'customer',
    actorUserId: actorUserId || null,
    requireReapproval: true,
    ipAddress,
    now,
  });
  return toPublicBooking(updated.booking, { artworks: updated.artworks, now });
}

async function loadOwnedCustomerBooking(user, reference) {
  const booking = await bookingByReference(reference);
  if (!booking || !customerOwnsBooking(booking, user)) {
    throw new ApiError(404, 'Viewing booking not found');
  }
  return claimLegacyOwnership(booking, user);
}

async function toCustomerBookingPayload(booking, { now = new Date() } = {}) {
  const artworkRows = await bookingArtworksFor(booking.id);
  return toPublicBooking(booking, { artworks: artworkRows, now });
}

async function claimLegacyMatchesForUser(user) {
  const email = String(user?.email || '').trim().toLowerCase();
  if (!user?.id || !email) {
    return;
  }
  await db.update(viewingBookings).set({
    customerUserId: user.id,
    updatedAt: new Date(),
  }).where(and(
    isNull(viewingBookings.customerUserId),
    sql`lower(${viewingBookings.customerEmail}) = ${email}`,
  ));
}

export async function listMineBookings(user, { now = new Date() } = {}) {
  await claimLegacyMatchesForUser(user);
  const rows = await db
    .select()
    .from(viewingBookings)
    .where(customerOwnershipWhere(user))
    .orderBy(desc(viewingBookings.startsAt));
  const items = [];
  for (const booking of rows) {
    items.push(await toCustomerBookingPayload(booking, { now }));
  }
  return { items };
}

export async function getMineBooking(user, reference, { now = new Date() } = {}) {
  const booking = await loadOwnedCustomerBooking(user, reference);
  return toCustomerBookingPayload(booking, { now });
}

export async function cancelMineBooking(user, reference, extras = {}) {
  const booking = await loadOwnedCustomerBooking(user, reference);
  return cancelPublicBooking(reference, booking.manageToken, {
    ...extras,
    actorUserId: user.id,
  });
}

export async function rescheduleMineBooking(user, reference, extras = {}) {
  const booking = await loadOwnedCustomerBooking(user, reference);
  return reschedulePublicBooking(reference, booking.manageToken, {
    ...extras,
    actorUserId: user.id,
  });
}

async function loadAdminBooking(id, executor = db) {
  const [booking] = await executor.select().from(viewingBookings).where(eq(viewingBookings.id, id)).limit(1);
  if (!booking) {
    throw new ApiError(404, 'Viewing booking not found');
  }
  const artworkRows = await bookingArtworksFor(booking.id, executor);
  const events = await executor
    .select()
    .from(viewingBookingEvents)
    .where(eq(viewingBookingEvents.bookingId, booking.id))
    .orderBy(desc(viewingBookingEvents.createdAt));
  const calendar = await salonCalendarAccount(executor);
  return {
    booking,
    artworks: artworkRows,
    events,
    calendarConnected: Boolean(calendar?.googleRefreshToken),
  };
}

export async function listAdminBookings({ status, page = 1, limit = 20 } = {}) {
  const filters = [];
  if (status) {
    filters.push(eq(viewingBookings.status, status));
  }
  const rows = await db
    .select()
    .from(viewingBookings)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(viewingBookings.createdAt))
    .limit(limit)
    .offset((page - 1) * limit);
  const [{ count }] = await db
    .select({ count: sql`count(*)::int` })
    .from(viewingBookings)
    .where(filters.length ? and(...filters) : undefined);
  return {
    items: rows.map((booking) => toAdminBooking(booking, { now: new Date() })),
    page,
    limit,
    total: Number(count || 0),
  };
}

export async function getAdminBooking(id) {
  const loaded = await loadAdminBooking(id);
  return toAdminBooking(loaded.booking, loaded);
}

async function syncCalendar({ booking, keepStatusOnFailure, actorUserId }) {
  const account = await salonCalendarAccount();
  let calendarResult;
  try {
    const payload = {
      resource: account || {},
      booking,
      persistTokens: persistCalendarTokens(account?.id),
    };
    if (booking.calendarEventId && typeof calendarAdapter.updateEvent === 'function') {
      calendarResult = await calendarAdapter.updateEvent(payload);
    } else {
      calendarResult = await calendarAdapter.createEvent(payload);
    }
    if (modeUsesMeet(booking.mode) && !calendarResult.meetUrl && !calendarResult.reused) {
      const error = new Error('Google Meet link was not returned');
      error.code = 'calendar_meet_missing';
      throw error;
    }
  } catch (error) {
    const message = error.message || 'Calendar integration failed';
    if (keepStatusOnFailure) {
      const [updated] = await db.update(viewingBookings).set({
        calendarError: message,
        updatedAt: new Date(),
      }).where(eq(viewingBookings.id, booking.id)).returning();
      await recordEvent(db, {
        bookingId: booking.id,
        eventType: 'calendar_sync_failed',
        actorType: 'system',
        payload: { message, phase: 'reschedule' },
      });
      await enqueueViewingMail({
        eventType: 'viewing.calendar_failed_admin',
        recipientEmail: await adminNotifyEmail(),
        booking: updated,
        extra: { fullName: 'Salon', reason: message, suffix: `calsync:${Date.now()}` },
      });
      return { booking: updated, failed: true };
    }
    const [failed] = await db.update(viewingBookings).set({
      status: 'calendar_failed',
      calendarError: message,
      updatedAt: new Date(),
    }).where(eq(viewingBookings.id, booking.id)).returning();
    await recordEvent(db, {
      bookingId: booking.id,
      eventType: 'calendar_failed',
      actorType: 'system',
      payload: { message },
    });
    await enqueueViewingMail({
      eventType: 'viewing.calendar_failed_admin',
      recipientEmail: await adminNotifyEmail(),
      booking: failed,
      extra: { fullName: 'Salon', reason: message, suffix: `calfail:${Date.now()}` },
    });
    return { booking: failed, failed: true };
  }

  const [confirmed] = await db.update(viewingBookings).set({
    status: keepStatusOnFailure ? booking.status : 'confirmed',
    calendarEventId: calendarResult.eventId,
    meetUrl: modeUsesMeet(booking.mode) ? calendarResult.meetUrl : null,
    calendarError: null,
    updatedAt: new Date(),
  }).where(eq(viewingBookings.id, booking.id)).returning();
  await recordEvent(db, {
    bookingId: booking.id,
    eventType: calendarResult.reused ? 'calendar_event_updated' : 'calendar_event_created',
    actorType: 'system',
    payload: { eventId: calendarResult.eventId, reused: Boolean(calendarResult.reused) },
  });
  if (!keepStatusOnFailure) {
    await recordEvent(db, {
      bookingId: booking.id,
      eventType: 'booking_confirmed',
      actorType: 'admin',
      actorUserId,
    });
  }
  return { booking: confirmed, failed: false, reused: Boolean(calendarResult.reused) };
}

export async function approveAdminBooking(id, { actorUserId, ipAddress, now = new Date() } = {}) {
  const loaded = await loadAdminBooking(id);
  if (['rejected', 'cancelled', 'completed'].includes(loaded.booking.status)) {
    throw new ApiError(409, 'This viewing cannot be approved');
  }
  if (loaded.booking.status === 'confirmed' && loaded.booking.calendarEventId && !loaded.booking.calendarError) {
    return toAdminBooking(loaded.booking, loaded);
  }
  if (loaded.booking.status === 'confirmed') {
    const synced = await syncCalendar({
      booking: loaded.booking,
      keepStatusOnFailure: true,
      actorUserId,
    });
    const again = await loadAdminBooking(id);
    return toAdminBooking(synced.booking || again.booking, again);
  }

  await db.transaction(async (tx) => {
    await tx.update(viewingBookings).set({
      status: 'approved',
      updatedAt: now,
    }).where(eq(viewingBookings.id, id));
    await recordEvent(tx, {
      bookingId: id,
      eventType: 'admin_approved',
      actorType: 'admin',
      actorUserId,
      payload: { mode: loaded.booking.mode },
    });
  });

  const approved = { ...loaded.booking, status: 'approved' };
  const synced = await syncCalendar({
    booking: approved,
    keepStatusOnFailure: false,
    actorUserId,
  });
  if (synced.failed) {
    const again = await loadAdminBooking(id);
    return toAdminBooking(again.booking, again);
  }

  const artworkRows = await bookingArtworksFor(id);
  const titles = artworkRows.map((row) => row.title);
  await enqueueViewingMail({
    eventType: 'viewing.confirmed_customer',
    recipientEmail: synced.booking.customerEmail,
    booking: synced.booking,
    extra: {
      artworkTitles: titles,
      meetUrl: synced.booking.meetUrl,
      location: synced.booking.mode === 'in_person' ? GURUGRAM_LOCATION : null,
    },
  });
  const reminderAt = new Date(synced.booking.startsAt.getTime() - 2 * 60 * 60 * 1000);
  if (reminderAt.getTime() > Date.now()) {
    await enqueueViewingMail({
      eventType: 'viewing.reminder_customer',
      recipientEmail: synced.booking.customerEmail,
      booking: synced.booking,
      extra: {
        artworkTitles: titles,
        meetUrl: synced.booking.meetUrl,
        location: synced.booking.mode === 'in_person' ? GURUGRAM_LOCATION : null,
        suffix: 'reminder',
      },
      scheduledAt: reminderAt,
    });
  }
  await writeAuditLog({
    actorUserId,
    action: 'viewing.booking.approve',
    entityType: 'viewing_booking',
    entityId: id,
    ipAddress,
  });
  const again = await loadAdminBooking(id);
  return toAdminBooking(again.booking, again);
}

export async function rejectAdminBooking(id, { reason, actorUserId, ipAddress } = {}) {
  const loaded = await loadAdminBooking(id);
  if (!['pending_approval', 'approved', 'calendar_failed'].includes(loaded.booking.status)) {
    throw new ApiError(409, 'Only pending viewings can be rejected');
  }
  const updated = await releaseBooking(loaded.booking, {
    status: 'rejected',
    reason,
    actorType: 'admin',
    actorUserId,
    ipAddress,
  });
  return toAdminBooking(updated.booking, {
    artworks: updated.artworks,
    events: updated.events,
  });
}

export async function cancelAdminBooking(id, { reason, actorUserId, ipAddress } = {}) {
  const loaded = await loadAdminBooking(id);
  if (['cancelled', 'rejected', 'completed'].includes(loaded.booking.status)) {
    throw new ApiError(409, 'This viewing is already closed');
  }
  const updated = await releaseBooking(loaded.booking, {
    status: 'cancelled',
    reason,
    actorType: 'admin',
    actorUserId,
    ipAddress,
  });
  return toAdminBooking(updated.booking, {
    artworks: updated.artworks,
    events: updated.events,
  });
}

export async function rescheduleAdminBooking(id, { startsAt, actorUserId, ipAddress, now = new Date() } = {}) {
  const loaded = await loadAdminBooking(id);
  if (!['pending_approval', 'approved', 'confirmed', 'calendar_failed'].includes(loaded.booking.status)) {
    throw new ApiError(409, 'This viewing cannot be rescheduled');
  }
  const updated = await moveBooking(loaded.booking, {
    startsAt: new Date(startsAt),
    actorType: 'admin',
    actorUserId,
    requireReapproval: false,
    ipAddress,
    now,
  });
  return toAdminBooking(updated.booking, {
    artworks: updated.artworks,
    events: updated.events,
    calendarConnected: updated.calendarConnected,
  });
}

async function releaseBooking(booking, {
  status,
  reason,
  actorType,
  actorUserId,
  ipAddress,
}) {
  const account = await salonCalendarAccount();
  if (booking.calendarEventId && account) {
    try {
      await calendarAdapter.deleteEvent({
        resource: account,
        booking,
        persistTokens: persistCalendarTokens(account.id),
      });
    } catch {
      // Slot still releases; calendar retry is not required to cancel.
    }
  }
  const [updated] = await db.update(viewingBookings).set({
    status,
    rejectionReason: status === 'rejected' ? reason || null : booking.rejectionReason,
    cancellationReason: status === 'cancelled' ? reason || null : booking.cancellationReason,
    cancelledBy: status === 'cancelled' ? actorType : booking.cancelledBy,
    meetUrl: null,
    calendarEventId: null,
    updatedAt: new Date(),
  }).where(eq(viewingBookings.id, booking.id)).returning();
  await recordEvent(db, {
    bookingId: booking.id,
    eventType: status === 'rejected' ? 'booking_rejected' : 'booking_cancelled',
    actorType,
    actorUserId,
    payload: { reason: reason || null },
  });
  const artworkRows = await bookingArtworksFor(booking.id);
  const titles = artworkRows.map((row) => row.title);
  await enqueueViewingMail({
    eventType: status === 'rejected' ? 'viewing.rejected_customer' : 'viewing.cancelled_customer',
    recipientEmail: booking.customerEmail,
    booking: updated,
    extra: { artworkTitles: titles, reason, suffix: status },
  });
  await writeAuditLog({
    actorUserId,
    action: `viewing.booking.${status}`,
    entityType: 'viewing_booking',
    entityId: booking.id,
    ipAddress,
  });
  const events = await db
    .select()
    .from(viewingBookingEvents)
    .where(eq(viewingBookingEvents.bookingId, booking.id))
    .orderBy(desc(viewingBookingEvents.createdAt));
  return { booking: updated, artworks: artworkRows, events };
}

async function moveBooking(booking, {
  startsAt,
  actorType,
  actorUserId,
  requireReapproval,
  ipAddress,
  now,
}) {
  const artworkRows = await bookingArtworksFor(booking.id);
  let moved;
  try {
    moved = await db.transaction(async (tx) => {
      await lockViewingSlot(tx, booking.mode, startsAt);
      const open = await slotIsOpenForMode({
        mode: booking.mode,
        startsAt,
        ignoreBookingId: booking.id,
        executor: tx,
        now,
      });
      if (!open) {
        throw new ApiError(409, 'The new time is not available');
      }
      const schedule = await loadModeSchedule(booking.mode, tx);
      const nextStatus = requireReapproval
        ? 'pending_approval'
        : (booking.status === 'confirmed' ? 'confirmed' : booking.status);
      const [updated] = await tx.update(viewingBookings).set({
        previousStartsAt: booking.startsAt,
        previousEndsAt: booking.endsAt,
        startsAt,
        endsAt: sessionEnd(startsAt),
        resourceId: schedule?.id || booking.resourceId,
        status: nextStatus,
        updatedAt: now,
      }).where(eq(viewingBookings.id, booking.id)).returning();
      await recordEvent(tx, {
        bookingId: booking.id,
        eventType: 'booking_rescheduled',
        actorType,
        actorUserId,
        payload: {
          from: new Date(booking.startsAt).toISOString(),
          to: startsAt.toISOString(),
          reapproval: requireReapproval,
        },
      });
      return updated;
    });
  } catch (error) {
    rethrowViewingSlotConflict(error, 'The new time was just reserved');
  }

  if (!requireReapproval && moved.status === 'confirmed') {
    const synced = await syncCalendar({
      booking: moved,
      keepStatusOnFailure: true,
      actorUserId,
    });
    moved = synced.booking;
  }

  const titles = artworkRows.map((row) => row.title);
  await enqueueViewingMail({
    eventType: 'viewing.rescheduled_customer',
    recipientEmail: moved.customerEmail,
    booking: moved,
    extra: { artworkTitles: titles, suffix: `reschedule:${startsAt.toISOString()}` },
  });
  await writeAuditLog({
    actorUserId,
    action: 'viewing.booking.reschedule',
    entityType: 'viewing_booking',
    entityId: booking.id,
    ipAddress,
  });
  const events = await db
    .select()
    .from(viewingBookingEvents)
    .where(eq(viewingBookingEvents.bookingId, booking.id))
    .orderBy(desc(viewingBookingEvents.createdAt));
  const calendar = await salonCalendarAccount();
  return {
    booking: moved,
    artworks: artworkRows,
    events,
    calendarConnected: Boolean(calendar?.googleRefreshToken),
  };
}

export async function completeAdminBooking(id, { actorUserId, ipAddress } = {}) {
  const loaded = await loadAdminBooking(id);
  if (loaded.booking.status !== 'confirmed') {
    throw new ApiError(409, 'Only confirmed viewings can be completed');
  }
  const [updated] = await db.update(viewingBookings).set({
    status: 'completed',
    updatedAt: new Date(),
  }).where(eq(viewingBookings.id, id)).returning();
  await recordEvent(db, {
    bookingId: id,
    eventType: 'booking_completed',
    actorType: 'admin',
    actorUserId,
  });
  await writeAuditLog({
    actorUserId,
    action: 'viewing.booking.complete',
    entityType: 'viewing_booking',
    entityId: id,
    ipAddress,
  });
  return toAdminBooking(updated, loaded);
}

function serializeHours(hours) {
  return (hours || []).map((row) => ({
    id: row.id,
    weekday: row.weekday,
    startMinute: row.startMinute,
    endMinute: row.endMinute,
    timezone: row.timezone,
    isEnabled: row.isEnabled,
  }));
}

function serializeExceptions(exceptions) {
  return (exceptions || []).map((row) => ({
    id: row.id,
    startsAt: new Date(row.startsAt).toISOString(),
    endsAt: new Date(row.endsAt).toISOString(),
    exceptionType: row.exceptionType,
    reason: row.reason,
  }));
}

export async function listAdminAvailability() {
  const calendar = await salonCalendarAccount();
  const modes = [];
  for (const mode of VIEWING_MODES) {
    const schedule = await loadModeSchedule(mode, db);
    const hours = schedule
      ? await db.select().from(viewingResourceHours).where(eq(viewingResourceHours.resourceId, schedule.id))
      : [];
    const exceptions = schedule
      ? await db.select().from(viewingResourceExceptions)
        .where(eq(viewingResourceExceptions.resourceId, schedule.id))
        .orderBy(desc(viewingResourceExceptions.startsAt))
      : [];
    modes.push({
      mode,
      label: VIEWING_MODE_META[mode].label,
      hours: serializeHours(hours),
      exceptions: serializeExceptions(exceptions),
    });
  }
  return {
    calendarConfigured: googleCalendarConfigured(),
    calendarConnected: Boolean(calendar?.googleRefreshToken),
    calendarEmail: calendar?.googleConnectedEmail || null,
    modes,
  };
}

export async function replaceAdminHours(mode, hours, { actorUserId, ipAddress } = {}) {
  if (!VIEWING_MODE_META[mode]) {
    throw new ApiError(400, 'Unknown viewing mode');
  }
  const schedule = await loadModeSchedule(mode, db, { createIfMissing: true });
  await db.transaction(async (tx) => {
    await tx.delete(viewingResourceHours).where(eq(viewingResourceHours.resourceId, schedule.id));
    if (hours.length) {
      await tx.insert(viewingResourceHours).values(hours.map((row) => ({
        resourceId: schedule.id,
        weekday: row.weekday,
        startMinute: row.startMinute,
        endMinute: row.endMinute,
        timezone: parseTimeZone(row.timezone || schedule.timezone),
        isEnabled: row.isEnabled !== false,
      })));
    }
  });
  await writeAuditLog({
    actorUserId,
    action: 'viewing.hours.replace',
    entityType: 'viewing_schedule',
    entityId: schedule.id,
    metadata: { mode },
    ipAddress,
  });
  return listAdminAvailability();
}

export async function createAdminException(input, { actorUserId, ipAddress } = {}) {
  if (!VIEWING_MODE_META[input.mode]) {
    throw new ApiError(400, 'Unknown viewing mode');
  }
  const schedule = await loadModeSchedule(input.mode, db, { createIfMissing: true });
  const [created] = await db.insert(viewingResourceExceptions).values({
    resourceId: schedule.id,
    startsAt: new Date(input.startsAt),
    endsAt: new Date(input.endsAt),
    exceptionType: input.exceptionType || 'blocked',
    reason: input.reason || null,
    createdBy: actorUserId || null,
  }).returning();
  await writeAuditLog({
    actorUserId,
    action: 'viewing.exception.create',
    entityType: 'viewing_exception',
    entityId: created.id,
    metadata: { mode: input.mode },
    ipAddress,
  });
  return serializeExceptions([created])[0];
}

export async function deleteAdminException(id, { actorUserId, ipAddress } = {}) {
  const [existing] = await db.select().from(viewingResourceExceptions).where(eq(viewingResourceExceptions.id, id)).limit(1);
  if (!existing) {
    throw new ApiError(404, 'Exception not found');
  }
  await db.delete(viewingResourceExceptions).where(eq(viewingResourceExceptions.id, id));
  await writeAuditLog({
    actorUserId,
    action: 'viewing.exception.delete',
    entityType: 'viewing_exception',
    entityId: id,
    ipAddress,
  });
  return { deleted: true };
}

export async function googleConnectUrl(adminUserId) {
  return { url: calendarAdapter.authorizationUrl({ adminUserId, salon: true }) };
}

export async function googleOAuthCallback(query) {
  const state = calendarAdapter.parseState(query.state);
  const tokens = await calendarAdapter.exchangeCode(query.code);
  const schedule = await loadModeSchedule('curator_video', db, { createIfMissing: true });
  await db.update(viewingResources).set({
    googleRefreshToken: tokens.refreshToken || schedule.googleRefreshToken,
    googleAccessToken: tokens.accessToken,
    googleTokenExpiresAt: tokens.expiresAt,
    googleConnectedEmail: tokens.email,
    googleConnectedAt: new Date(),
    updatedAt: new Date(),
  }).where(eq(viewingResources.id, schedule.id));
  return {
    connectedEmail: tokens.email,
    salon: Boolean(state.salon),
  };
}

export default {
  getPublicAvailability,
  createPublicBooking,
  getPublicBooking,
  listMineBookings,
  getMineBooking,
  cancelMineBooking,
  rescheduleMineBooking,
  cancelPublicBooking,
  reschedulePublicBooking,
  listAdminBookings,
  getAdminBooking,
  approveAdminBooking,
  rejectAdminBooking,
  cancelAdminBooking,
  rescheduleAdminBooking,
  completeAdminBooking,
  listAdminAvailability,
  replaceAdminHours,
  createAdminException,
  deleteAdminException,
  googleConnectUrl,
  googleOAuthCallback,
  setViewingCalendarAdapter,
  resetViewingCalendarAdapter,
  toPublicBooking,
};
