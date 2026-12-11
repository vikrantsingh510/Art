import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'url';
import { GURUGRAM_LOCATION } from '../src/lib/viewing-schedule.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import { resetViewingCalendarAdapter, toPublicBooking } from '../src/services/viewing.service.js';
import { ApiError } from '../src/utils/ApiError.js';
import { client } from '../src/config/database.js';
import { api, stopTestServer } from './helpers/http.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const now = new Date('2027-09-01T00:00:00.000Z');
const futureStart = new Date('2027-09-10T05:30:00.000Z');
const futureEnd = new Date('2027-09-10T06:00:00.000Z');

function publicShape(overrides = {}) {
  return {
    reference: 'ANZ-VW-PUBLIC1',
    status: 'pending_approval',
    mode: 'curator_video',
    startsAt: futureStart,
    endsAt: futureEnd,
    customerName: 'Asha',
    customerTimezone: 'Asia/Kolkata',
    customerNotes: 'Please show the reverse.',
    meetUrl: 'https://meet.google.com/secret-link',
    manageToken: 'should-never-leak-in-account-dto',
    ...overrides,
  };
}

function mockCustomers(users) {
  setAuthDependencies({
    verifyAccessToken: async (token) => {
      const user = users[token];
      if (!user) {
        throw new ApiError(401, 'Invalid or expired access token');
      }
      return { userId: user.id, email: user.email, fullName: user.name };
    },
    provisionIdentity: async () => {},
    loadProfileWithRoles: async (userId) => {
      const user = Object.values(users).find((item) => item.id === userId);
      return {
        profile: { id: userId, fullName: user?.name || 'Collector', phone: '+91 90000 00000' },
        roles: user?.admin ? ['customer', 'admin'] : ['customer'],
      };
    },
  });
}

async function bookSlot({ startsAt, email, name = 'Collector', mode = 'curator_video', headers }) {
  return api('/api/v1/viewings/bookings', {
    method: 'POST',
    headers,
    body: {
      mode,
      startsAt,
      artworkIds: [],
      customerName: name,
      customerEmail: email,
      customerPhone: '+91 98765 43210',
      customerTimezone: 'Asia/Kolkata',
    },
  });
}

function futureThursdayKey(stamp) {
  const week = 8 + (stamp % 60);
  const date = new Date(Date.UTC(2028, 0, 6 + week * 7));
  return date.toISOString().slice(0, 10);
}

afterEach(() => {
  resetAuthDependencies();
  resetViewingCalendarAdapter();
});

after(async () => {
  await stopTestServer();
});

test('customer public DTO gates Meet, location, tokens and admin fields', () => {
  const pending = toPublicBooking(publicShape(), { now });
  assert.equal(pending.meetUrl, null);
  assert.equal(pending.location, null);
  assert.equal(pending.awaitingConfirmation, true);
  assert.equal(pending.canCancel, true);
  assert.equal(pending.canReschedule, true);
  assert.equal('manageToken' in pending, false);
  assert.equal('manageUrl' in pending, false);
  assert.equal('calendarError' in pending, false);
  assert.equal('adminNotes' in pending, false);
  assert.equal('customerEmail' in pending, false);
  assert.equal('customerPhone' in pending, false);
  assert.equal('id' in pending, false);

  const confirmedVideo = toPublicBooking(publicShape({
    status: 'confirmed',
    meetUrl: 'https://meet.google.com/abc-defg-hij',
  }), { now });
  assert.equal(confirmedVideo.meetUrl, 'https://meet.google.com/abc-defg-hij');
  assert.equal(confirmedVideo.awaitingConfirmation, false);

  const confirmedVisit = toPublicBooking(publicShape({
    status: 'confirmed',
    mode: 'in_person',
    meetUrl: 'https://meet.google.com/should-hide',
  }), { now });
  assert.equal(confirmedVisit.meetUrl, null);
  assert.equal(confirmedVisit.location, GURUGRAM_LOCATION);

  const rejected = toPublicBooking(publicShape({
    status: 'rejected',
    meetUrl: 'https://meet.google.com/rejected',
  }), { now });
  assert.equal(rejected.meetUrl, null);
  assert.equal(rejected.canCancel, false);

  const cancelled = toPublicBooking(publicShape({
    status: 'cancelled',
    meetUrl: 'https://meet.google.com/cancelled',
  }), { now });
  assert.equal(cancelled.meetUrl, null);

  const failed = toPublicBooking(publicShape({
    status: 'calendar_failed',
    meetUrl: 'https://meet.google.com/failed',
  }), { now });
  assert.equal(failed.meetUrl, null);
  assert.equal(failed.awaitingConfirmation, true);

  const tooSoon = toPublicBooking(publicShape({
    startsAt: new Date('2027-09-01T10:00:00.000Z'),
    endsAt: new Date('2027-09-01T10:30:00.000Z'),
  }), { now });
  assert.equal(tooSoon.canCancel, false);
  assert.equal(tooSoon.canReschedule, false);

  const withToken = toPublicBooking(publicShape(), { includeToken: true, now });
  assert.equal(withToken.manageToken, 'should-never-leak-in-account-dto');
});

test('mine viewing routes require authentication', async () => {
  const listed = await api('/api/v1/viewings/mine');
  assert.equal(listed.status, 401);
  const detail = await api('/api/v1/viewings/mine/ANZ-VW-TEST0001');
  assert.equal(detail.status, 401);
  const cancel = await api('/api/v1/viewings/mine/ANZ-VW-TEST0001/cancel', { method: 'POST', body: {} });
  assert.equal(cancel.status, 401);
  const reschedule = await api('/api/v1/viewings/mine/ANZ-VW-TEST0001/reschedule', {
    method: 'POST',
    body: { startsAt: futureStart.toISOString() },
  });
  assert.equal(reschedule.status, 401);

  const routes = fs.readFileSync(path.join(backendRoot, 'src/routes/viewing.routes.js'), 'utf8');
  assert.match(routes, /viewingPublicRouter.get\(\s*'\/mine'/s);
  assert.match(routes, /requireAuth/);
  assert.match(routes, /optionalAuth/);
  assert.match(routes, /asyncHandler\(mineListBookings\)/);
});

test('authenticated customers own bookings by user id or verified email', async (t) => {
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    t.skip('database is not reachable from this environment');
    return;
  }
  try {
    await client`SELECT customer_user_id FROM public.viewing_bookings LIMIT 1`;
  } catch {
    t.skip('customer_user_id is not migrated in this environment');
    return;
  }

  const [adminRow] = await client`
    SELECT user_id FROM public.user_roles WHERE role = 'admin' LIMIT 1
  `;
  if (!adminRow?.user_id) {
    t.skip('no admin profile exists in this database');
    return;
  }

  const stamp = Date.now();
  const ownerEmail = `owner-${stamp}@example.com`;
  const guestEmail = `Legacy-${stamp}@Example.COM`;
  const otherEmail = `other-${stamp}@example.com`;
  const owner = {
    id: adminRow.user_id,
    email: ownerEmail,
    name: 'Owner',
    admin: true,
  };
  const stranger = {
    id: randomUUID(),
    email: `stranger-${stamp}@example.com`,
    name: 'Stranger',
    admin: false,
  };
  mockCustomers({
    'customer-a': owner,
    'customer-b': stranger,
    'admin-token': owner,
  });
  const headersA = { Authorization: 'Bearer customer-a' };
  const headersB = { Authorization: 'Bearer customer-b' };

  const from = futureThursdayKey(stamp);
  const hours = await api('/api/v1/admin/viewings/availability', {
    method: 'PUT',
    headers: headersA,
    body: {
      mode: 'curator_video',
      hours: [{ weekday: 4, startMinute: 11 * 60, endMinute: 14 * 60, isEnabled: true }],
    },
  });
  assert.equal(hours.status, 200, hours.json?.error?.message);

  const visitHours = await api('/api/v1/admin/viewings/availability', {
    method: 'PUT',
    headers: headersA,
    body: {
      mode: 'in_person',
      hours: [{ weekday: 4, startMinute: 11 * 60, endMinute: 13 * 60, isEnabled: true }],
    },
  });
  assert.equal(visitHours.status, 200, visitHours.json?.error?.message);

  const availability = await api(`/api/v1/viewings/availability?mode=curator_video&from=${from}&days=1&timezone=Asia/Kolkata`);
  assert.equal(availability.status, 200, availability.json?.error?.message);
  const slots = availability.json.data.days.flatMap((day) => day.slots || []);
  assert.ok(slots.length >= 4, 'expected open Thursday slots');
  const [ownedSlot, guestSlot, foreignSlot, moveSlot] = slots;

  const guest = await bookSlot({
    startsAt: guestSlot.startsAt,
    email: guestEmail,
  });
  assert.equal(guest.status, 201, guest.json?.error?.message);
  assert.equal(guest.json.data.status, 'pending_approval');
  assert.ok(guest.json.data.manageToken);
  assert.equal(guest.json.data.meetUrl, null);
  const [guestRow] = await client`
    SELECT customer_user_id, customer_email, manage_token
    FROM public.viewing_bookings
    WHERE reference = ${guest.json.data.reference}
  `;
  assert.equal(guestRow.customer_user_id, null);
  assert.equal(guestRow.customer_email, guestEmail.toLowerCase());

  const mixedCaseOwner = {
    ...owner,
    email: `LEGACY-${stamp}@Example.com`,
  };
  mockCustomers({
    'customer-a': mixedCaseOwner,
    'customer-b': stranger,
    'admin-token': mixedCaseOwner,
  });
  const legacyList = await api('/api/v1/viewings/mine', { headers: headersA });
  assert.equal(legacyList.status, 200, legacyList.json?.error?.message);
  assert.equal(
    (legacyList.json.data.items || []).some((item) => item.reference === guest.json.data.reference),
    true,
  );
  const leaked = JSON.stringify(legacyList.json.data);
  assert.doesNotMatch(leaked, /manageToken|manage_token|calendarError|adminNotes|googleRefreshToken/);
  const [claimed] = await client`
    SELECT customer_user_id FROM public.viewing_bookings WHERE reference = ${guest.json.data.reference}
  `;
  assert.equal(claimed.customer_user_id, owner.id);

  mockCustomers({
    'customer-a': owner,
    'customer-b': stranger,
    'admin-token': owner,
  });

  const associated = await bookSlot({
    startsAt: ownedSlot.startsAt,
    email: ownerEmail,
    name: 'Owner',
    headers: headersA,
  });
  assert.equal(associated.status, 201, associated.json?.error?.message);
  const [ownedRow] = await client`
    SELECT customer_user_id FROM public.viewing_bookings WHERE reference = ${associated.json.data.reference}
  `;
  assert.equal(ownedRow.customer_user_id, owner.id);
  assert.equal('manageToken' in associated.json.data, true);

  const mismatched = await bookSlot({
    startsAt: foreignSlot.startsAt,
    email: otherEmail,
    name: 'Someone Else',
    headers: headersA,
  });
  assert.equal(mismatched.status, 201, mismatched.json?.error?.message);
  const [foreignRow] = await client`
    SELECT customer_user_id FROM public.viewing_bookings WHERE reference = ${mismatched.json.data.reference}
  `;
  assert.equal(foreignRow.customer_user_id, null);

  const mine = await api('/api/v1/viewings/mine', { headers: headersA });
  const mineRefs = (mine.json.data.items || []).map((item) => item.reference);
  assert.equal(mineRefs.includes(associated.json.data.reference), true);
  assert.equal(mineRefs.includes(guest.json.data.reference), true);
  assert.equal(mineRefs.includes(mismatched.json.data.reference), false);

  const ownDetail = await api(`/api/v1/viewings/mine/${associated.json.data.reference}`, { headers: headersA });
  assert.equal(ownDetail.status, 200);
  assert.equal(ownDetail.json.data.reference, associated.json.data.reference);
  assert.equal(ownDetail.json.data.canCancel, true);
  assert.equal(ownDetail.json.data.canReschedule, true);
  assert.equal(ownDetail.json.data.meetUrl, null);
  assert.equal('manageToken' in ownDetail.json.data, false);
  assert.equal('calendarError' in ownDetail.json.data, false);

  const strangerList = await api('/api/v1/viewings/mine', { headers: headersB });
  assert.equal(strangerList.status, 200);
  const strangerRefs = (strangerList.json.data.items || []).map((item) => item.reference);
  assert.equal(strangerRefs.includes(associated.json.data.reference), false);
  assert.equal(strangerRefs.includes(guest.json.data.reference), false);

  const crossGet = await api(`/api/v1/viewings/mine/${associated.json.data.reference}`, { headers: headersB });
  assert.equal(crossGet.status, 404);
  const missing = await api('/api/v1/viewings/mine/ANZ-VW-NOTMINE1', { headers: headersB });
  assert.equal(missing.status, 404);
  assert.equal(crossGet.json?.error?.message, missing.json?.error?.message);

  const crossCancel = await api(`/api/v1/viewings/mine/${associated.json.data.reference}/cancel`, {
    method: 'POST',
    headers: headersB,
    body: {},
  });
  assert.equal(crossCancel.status, 404);

  const crossReschedule = await api(`/api/v1/viewings/mine/${associated.json.data.reference}/reschedule`, {
    method: 'POST',
    headers: headersB,
    body: { startsAt: moveSlot.startsAt },
  });
  assert.equal(crossReschedule.status, 404);

  await client`
    UPDATE public.viewing_bookings
    SET meet_url = 'https://meet.google.com/pending-secret'
    WHERE reference = ${associated.json.data.reference}
  `;
  const pendingMeet = await api(`/api/v1/viewings/mine/${associated.json.data.reference}`, { headers: headersA });
  assert.equal(pendingMeet.json.data.meetUrl, null);

  await client`
    UPDATE public.viewing_bookings
    SET status = 'confirmed', meet_url = 'https://meet.google.com/abc-defg-hij'
    WHERE reference = ${associated.json.data.reference}
  `;
  const confirmedMeet = await api(`/api/v1/viewings/mine/${associated.json.data.reference}`, { headers: headersA });
  assert.equal(confirmedMeet.json.data.status, 'confirmed');
  assert.equal(confirmedMeet.json.data.meetUrl, 'https://meet.google.com/abc-defg-hij');

  const customerMove = await api(`/api/v1/viewings/mine/${associated.json.data.reference}/reschedule`, {
    method: 'POST',
    headers: headersA,
    body: { startsAt: moveSlot.startsAt },
  });
  assert.equal(customerMove.status, 200, customerMove.json?.error?.message);
  assert.equal(customerMove.json.data.status, 'pending_approval');
  assert.equal(customerMove.json.data.startsAt, moveSlot.startsAt);
  assert.equal(customerMove.json.data.meetUrl, null);

  const cancelled = await api(`/api/v1/viewings/mine/${associated.json.data.reference}/cancel`, {
    method: 'POST',
    headers: headersA,
    body: { reason: 'Plans changed' },
  });
  assert.equal(cancelled.status, 200, cancelled.json?.error?.message);
  assert.equal(cancelled.json.data.status, 'cancelled');
  assert.equal(cancelled.json.data.meetUrl, null);
  assert.equal(cancelled.json.data.canCancel, false);

  const visitAvailability = await api(`/api/v1/viewings/availability?mode=in_person&from=${from}&days=1&timezone=Asia/Kolkata`);
  const visitSlots = visitAvailability.json.data.days.flatMap((day) => day.slots || []);
  assert.ok(visitSlots.length > 0);
  const visit = await bookSlot({
    startsAt: visitSlots[0].startsAt,
    email: ownerEmail,
    mode: 'in_person',
    headers: headersA,
  });
  assert.equal(visit.status, 201, visit.json?.error?.message);
  await client`
    UPDATE public.viewing_bookings
    SET status = 'confirmed'
    WHERE reference = ${visit.json.data.reference}
  `;
  const visitDetail = await api(`/api/v1/viewings/mine/${visit.json.data.reference}`, { headers: headersA });
  assert.equal(visitDetail.json.data.location, GURUGRAM_LOCATION);
  assert.equal(visitDetail.json.data.meetUrl, null);

  const cutoffStart = new Date(Date.now() + 6 * 60 * 60 * 1000);
  cutoffStart.setUTCSeconds(0, 0);
  const cutoffEnd = new Date(cutoffStart.getTime() + 30 * 60 * 1000);
  const cutoffStartIso = cutoffStart.toISOString();
  const cutoffEndIso = cutoffEnd.toISOString();
  await client`
    UPDATE public.viewing_bookings
    SET starts_at = ${cutoffStartIso}::timestamptz,
        ends_at = ${cutoffEndIso}::timestamptz,
        status = 'pending_approval'
    WHERE reference = ${visit.json.data.reference}
  `;
  const ineligible = await api(`/api/v1/viewings/mine/${visit.json.data.reference}`, { headers: headersA });
  assert.equal(ineligible.json.data.canCancel, false);
  assert.equal(ineligible.json.data.canReschedule, false);
  const lateCancel = await api(`/api/v1/viewings/mine/${visit.json.data.reference}/cancel`, {
    method: 'POST',
    headers: headersA,
    body: {},
  });
  assert.equal(lateCancel.status, 400);

  const tokenStillWorks = await api(
    `/api/v1/viewings/bookings/${guest.json.data.reference}?token=${guest.json.data.manageToken}`,
  );
  assert.equal(tokenStillWorks.status, 200);
  assert.equal(tokenStillWorks.json.data.reference, guest.json.data.reference);
});
