import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'url';
import {
  availableSlotsForSchedule,
  BUSINESS_TIMEZONE,
  generateBookingReference,
  generateCandidateSlots,
  isExactSessionDuration,
  meetsAdvanceRule,
  modeUsesMeet,
  pendingAgeMs,
  publicSlotPayload,
  sessionEnd,
  viewingHoursConfigured,
  SLOT_HOLDING_STATUSES,
  wallTimeToUtc,
  withinChangeCutoff,
} from '../src/lib/viewing-schedule.js';
import { createGoogleCalendarAdapter } from '../src/services/google-calendar.adapter.js';
import { renderNotification } from '../src/services/email-templates.js';
import { resetViewingCalendarAdapter, setViewingCalendarAdapter } from '../src/services/viewing.service.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import { ApiError } from '../src/utils/ApiError.js';
import { client } from '../src/config/database.js';
import { api, stopTestServer } from './helpers/http.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('0023 viewing customer identity is the latest viewing schema', () => {
  const sql = fs.readFileSync(
    path.join(backendRoot, 'src/db/migrations/0022_live_studio_viewings.sql'),
    'utf8',
  );
  const identity = fs.readFileSync(
    path.join(backendRoot, 'src/db/migrations/0023_viewing_customer_user.sql'),
    'utf8',
  );
  const journal = fs.readFileSync(
    path.join(backendRoot, 'src/db/migrations/meta/_journal.json'),
    'utf8',
  );
  assert.match(sql, /viewing_bookings/);
  assert.match(sql, /pending_approval/);
  assert.match(sql, /viewing_bookings_resource_slot_active_unique/);
  assert.match(sql, /interval '30 minutes'/);
  assert.match(identity, /customer_user_id/);
  assert.doesNotMatch(identity, /DELETE FROM/);
  assert.match(journal, /0022_live_studio_viewings/);
  assert.match(journal, /0023_viewing_customer_user/);
  assert.equal(fs.existsSync(path.join(backendRoot, 'src/db/migrations/0023_viewing_mode_slot_unique.sql')), false);
  const parsed = JSON.parse(journal);
  assert.equal(parsed.entries[23]?.tag, '0023_viewing_customer_user');
  assert.equal(parsed.entries.at(-1).tag, '0029_storage_admin_private_buckets');
});

test('session rules: 30 minutes, 24h advance, 12h change cutoff, pending age', () => {
  const start = new Date('2026-12-20T05:30:00.000Z');
  const end = sessionEnd(start);
  assert.equal(isExactSessionDuration(start, end), true);
  assert.equal(end.getTime() - start.getTime(), 30 * 60 * 1000);
  assert.equal(meetsAdvanceRule(start, new Date('2026-12-19T05:29:59.000Z')), true);
  assert.equal(meetsAdvanceRule(start, new Date('2026-12-19T05:30:01.000Z')), false);
  assert.equal(withinChangeCutoff(start, new Date('2026-12-19T17:29:59.000Z')), true);
  assert.equal(withinChangeCutoff(start, new Date('2026-12-19T17:30:01.000Z')), false);
  assert.ok(pendingAgeMs(new Date('2026-12-01T00:00:00.000Z'), new Date('2026-12-02T00:00:00.000Z')) >= 24 * 60 * 60 * 1000);
  assert.equal(modeUsesMeet('curator_video'), true);
  assert.equal(modeUsesMeet('in_person'), false);
  assert.ok(generateBookingReference().startsWith('ANZ-VW-'));
  assert.deepEqual(SLOT_HOLDING_STATUSES, [
    'pending_approval',
    'approved',
    'confirmed',
    'calendar_failed',
  ]);
});

test('wallTimeToUtc maps civil time without double-applying the offset', () => {
  assert.equal(
    wallTimeToUtc('2026-12-14', 11 * 60, 'Asia/Kolkata').toISOString(),
    '2026-12-14T05:30:00.000Z',
  );
  assert.equal(
    wallTimeToUtc('2026-12-14', 12 * 60, 'Asia/Kolkata').toISOString(),
    '2026-12-14T06:30:00.000Z',
  );
  assert.equal(
    wallTimeToUtc('2026-12-14', 13 * 60, 'Asia/Kolkata').toISOString(),
    '2026-12-14T07:30:00.000Z',
  );
  assert.equal(
    wallTimeToUtc('2026-12-14', 11 * 60, 'UTC').toISOString(),
    '2026-12-14T11:00:00.000Z',
  );
  assert.equal(
    wallTimeToUtc('2026-12-14', 0, 'Asia/Kolkata').toISOString(),
    '2026-12-13T18:30:00.000Z',
  );
  assert.equal(
    wallTimeToUtc('2026-07-01', 12 * 60, 'America/New_York').toISOString(),
    '2026-07-01T16:00:00.000Z',
  );
  assert.equal(
    wallTimeToUtc('2026-01-15', 12 * 60, 'America/New_York').toISOString(),
    '2026-01-15T17:00:00.000Z',
  );
  assert.equal(
    wallTimeToUtc('2026-07-01', 12 * 60, 'Europe/London').toISOString(),
    '2026-07-01T11:00:00.000Z',
  );
  assert.equal(
    wallTimeToUtc('2026-01-15', 12 * 60, 'Europe/London').toISOString(),
    '2026-01-15T12:00:00.000Z',
  );
});

test('viewingHoursConfigured is true only for an enabled weekly window', () => {
  assert.equal(viewingHoursConfigured(null), false);
  assert.equal(viewingHoursConfigured([]), false);
  assert.equal(viewingHoursConfigured([{ weekday: 1, startMinute: 11 * 60, endMinute: 11 * 60, isEnabled: true }]), false);
  assert.equal(viewingHoursConfigured([{ weekday: 1, startMinute: 11 * 60, endMinute: 13 * 60, isEnabled: false }]), false);
  assert.equal(viewingHoursConfigured([{ weekday: 1, startMinute: 11 * 60, endMinute: 13 * 60, isEnabled: true }]), true);
});

test('availability respects hours, exceptions, pending holds and has no expiry helper', () => {
  const tz = BUSINESS_TIMEZONE;
  const dateKey = '2026-12-21';
  const hours = [{ weekday: 1, startMinute: 11 * 60, endMinute: 13 * 60, isEnabled: true, timezone: tz }];
  const now = new Date('2026-12-18T00:00:00.000Z');
  const slots = availableSlotsForSchedule({
    hours,
    timezone: tz,
    fromDateKey: dateKey,
    dayCount: 1,
    now,
  });
  assert.equal(slots.length, 4);
  assert.deepEqual(slots.map((slot) => slot.startsAt.toISOString()), [
    '2026-12-21T05:30:00.000Z',
    '2026-12-21T06:00:00.000Z',
    '2026-12-21T06:30:00.000Z',
    '2026-12-21T07:00:00.000Z',
  ]);
  const candidates = generateCandidateSlots({
    dateKey,
    hours: { startMinute: 11 * 60, endMinute: 13 * 60 },
    timeZone: tz,
  });
  const payloads = candidates.map((slot) => publicSlotPayload(slot, tz));
  assert.deepEqual(payloads.map((item) => item.startsAt), [
    '2026-12-21T05:30:00.000Z',
    '2026-12-21T06:00:00.000Z',
    '2026-12-21T06:30:00.000Z',
    '2026-12-21T07:00:00.000Z',
  ]);
  assert.match(payloads[0].labelIst, /11:00/i);
  assert.match(payloads[1].labelIst, /11:30/i);
  assert.match(payloads[2].labelIst, /12:00/i);
  assert.match(payloads[3].labelIst, /12:30/i);
  for (const item of payloads) {
    assert.equal(item.labelIst, item.labelLocal);
    assert.doesNotMatch(item.labelIst, /5:30|6:00|6:30/);
  }
  const blocked = availableSlotsForSchedule({
    hours,
    timezone: tz,
    exceptions: [{
      startsAt: wallTimeToUtc(dateKey, 11 * 60, tz),
      endsAt: wallTimeToUtc(dateKey, 12 * 60, tz),
    }],
    fromDateKey: dateKey,
    dayCount: 1,
    now,
  });
  assert.equal(blocked.length, 2);
  const held = availableSlotsForSchedule({
    hours,
    timezone: tz,
    bookings: [{
      id: 'b1',
      status: 'pending_approval',
      startsAt: wallTimeToUtc(dateKey, 11 * 60, tz),
      endsAt: sessionEnd(wallTimeToUtc(dateKey, 11 * 60, tz)),
    }],
    fromDateKey: dateKey,
    dayCount: 1,
    now,
  });
  assert.equal(held.length, 3);
  const lib = fs.readFileSync(path.join(backendRoot, 'src/lib/viewing-schedule.js'), 'utf8');
  const service = fs.readFileSync(path.join(backendRoot, 'src/services/viewing.service.js'), 'utf8');
  assert.doesNotMatch(lib, /expir(e|y).*pending/i);
  assert.doesNotMatch(service, /pending.*ttl|auto.*release/i);
});

test('schedule availability works without host records and hides held slots', () => {
  const tz = BUSINESS_TIMEZONE;
  const dateKey = '2026-12-22';
  const hours = [{ weekday: 2, startMinute: 11 * 60, endMinute: 12 * 60, isEnabled: true, timezone: tz }];
  const startsAt = wallTimeToUtc(dateKey, 11 * 60, tz);
  const open = availableSlotsForSchedule({
    hours,
    timezone: tz,
    fromDateKey: dateKey,
    dayCount: 1,
    now: new Date('2026-12-20T00:00:00.000Z'),
  });
  assert.equal(open.length, 2);
  const held = availableSlotsForSchedule({
    hours,
    timezone: tz,
    bookings: [{
      id: 'x',
      status: 'pending_approval',
      startsAt,
      endsAt: sessionEnd(startsAt),
    }],
    fromDateKey: dateKey,
    dayCount: 1,
    now: new Date('2026-12-20T00:00:00.000Z'),
  });
  assert.equal(held.length, 1);
  const lib = fs.readFileSync(path.join(backendRoot, 'src/lib/viewing-schedule.js'), 'utf8');
  const service = fs.readFileSync(path.join(backendRoot, 'src/services/viewing.service.js'), 'utf8');
  const routes = fs.readFileSync(path.join(backendRoot, 'src/routes/viewing.routes.js'), 'utf8');
  assert.doesNotMatch(lib, /assignHost/);
  assert.doesNotMatch(service, /changeAdminHost|Assign a host|host_assigned/);
  assert.doesNotMatch(routes, /\/host|\/resources/);
});

test('Google Calendar adapter is idempotent and skips Meet for in-person', async () => {
  const calls = [];
  const adapter = createGoogleCalendarAdapter({
    fetchImpl: async (url, options = {}) => {
      calls.push({ url: String(url), method: options.method, body: options.body });
      if (String(url).includes('oauth2.googleapis.com/token')) {
        return { ok: true, text: async () => JSON.stringify({ access_token: 'tok', expires_in: 3600 }) };
      }
      return {
        ok: true,
        text: async () => JSON.stringify({
          id: 'evt-1',
          hangoutLink: 'https://meet.google.com/abc-defg-hij',
        }),
      };
    },
  });
  const resource = {
    googleRefreshToken: 'refresh',
    googleCalendarId: 'primary',
    hostEmail: 'host@artnzuri.com',
  };
  const reused = await adapter.createEvent({
    resource,
    booking: {
      id: 'b',
      reference: 'ANZ-VW-TEST',
      mode: 'curator_video',
      startsAt: new Date('2026-12-21T05:30:00.000Z'),
      endsAt: new Date('2026-12-21T06:00:00.000Z'),
      customerName: 'A',
      customerEmail: 'a@example.com',
      calendarEventId: 'already',
      meetUrl: 'https://meet.google.com/old',
    },
  });
  assert.equal(reused.reused, true);
  assert.equal(calls.length, 0);

  const created = await adapter.createEvent({
    resource,
    booking: {
      id: 'b2',
      reference: 'ANZ-VW-TEST2',
      calendarRequestId: 'req-1',
      mode: 'in_person',
      startsAt: new Date('2026-12-21T05:30:00.000Z'),
      endsAt: new Date('2026-12-21T06:00:00.000Z'),
      customerName: 'A',
      customerEmail: 'a@example.com',
    },
  });
  assert.equal(created.meetUrl, null);
  assert.match(calls.at(-1).url, /conferenceDataVersion=0/);
  assert.match(calls.at(-1).body, /Gurugram/);
  assert.doesNotMatch(calls.at(-1).body, /hangoutsMeet/);
});

test('viewing emails never attach a Meet link on the request acknowledgement', () => {
  const requested = renderNotification('viewing.requested_customer', {
    fullName: 'Asha',
    reference: 'ANZ-VW-TEST',
    meetUrl: 'https://meet.google.com/should-not-appear',
  });
  assert.match(requested.subject, /received your viewing request/i);
  assert.doesNotMatch(requested.text, /meet\.google/);
  const confirmed = renderNotification('viewing.confirmed_customer', {
    fullName: 'Asha',
    reference: 'ANZ-VW-TEST',
    meetUrl: 'https://meet.google.com/abc-defg-hij',
  });
  assert.match(confirmed.text, /meet\.google/);
});

function mockIdentity(adminId) {
  setAuthDependencies({
    verifyAccessToken: async (token) => {
      if (token === 'admin-token') {
        return { userId: adminId, email: 'admin@example.com', fullName: 'Admin' };
      }
      throw new ApiError(401, 'Invalid or expired access token');
    },
    provisionIdentity: async () => {},
    loadProfileWithRoles: async (userId) => ({
      profile: { id: userId, fullName: 'Admin' },
      roles: ['customer', 'admin'],
    }),
  });
}

afterEach(() => {
  resetAuthDependencies();
  resetViewingCalendarAdapter();
});

after(async () => {
  await stopTestServer();
});

test('public booking lifecycle works without hosts; confirmed reschedule stays confirmed on calendar failure', async (t) => {
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    t.skip('database is not reachable from this environment');
    return;
  }
  try {
    await client`SELECT status FROM public.viewing_bookings LIMIT 1`;
  } catch {
    t.skip('viewing_bookings is not migrated in this environment');
    return;
  }

  const [adminRow] = await client`
    SELECT user_id FROM public.user_roles WHERE role = 'admin' LIMIT 1
  `;
  if (!adminRow?.user_id) {
    t.skip('no admin profile exists in this database');
    return;
  }
  mockIdentity(adminRow.user_id);
  setViewingCalendarAdapter({
    authorizationUrl() { throw new Error('not used'); },
    parseState() { throw new Error('not used'); },
    async createEvent() { throw new Error('Google Calendar is not connected'); },
    async updateEvent() { throw new Error('Google Calendar is not connected'); },
    async deleteEvent() { return { deleted: true }; },
  });
  const headers = { Authorization: 'Bearer admin-token' };
  const stamp = Date.now();
  const from = '2027-03-01';

  const gone = await api('/api/v1/admin/viewings/resources', { method: 'POST', headers, body: { displayName: 'Nope' } });
  assert.equal(gone.status, 404);

  const hours = await api('/api/v1/admin/viewings/availability', {
    method: 'PUT',
    headers,
    body: {
      mode: 'curator_video',
      hours: [{ weekday: 1, startMinute: 11 * 60, endMinute: 13 * 60, isEnabled: true }],
    },
  });
  assert.equal(hours.status, 200, JSON.stringify(hours.json) || hours.json?.error?.message);
  assert.equal(hours.json.data.modes.some((item) => item.mode === 'curator_video'), true);
  assert.doesNotMatch(JSON.stringify(hours.json.data), /hostEmail|displayName|Add host/);

  const availability = await api(`/api/v1/viewings/availability?mode=curator_video&from=${from}&days=1&timezone=Asia/Kolkata`);
  assert.equal(availability.status, 200);
  assert.equal(availability.json.data.sessionMinutes, 30);
  assert.equal(availability.json.data.hoursConfigured, true);
  assert.equal('hours' in availability.json.data, false);
  assert.equal('exceptions' in availability.json.data, false);
  assert.equal('bookings' in availability.json.data, false);
  assert.doesNotMatch(JSON.stringify(availability.json.data), /googleRefreshToken|googleAccessToken|hostEmail|weekday/);
  const publicSlots = availability.json.data.days.flatMap((day) => day.slots || []);
  assert.ok(publicSlots.length > 0);
  assert.equal('resourceId' in (publicSlots[0] || {}), false);
  assert.equal(publicSlots[0].startsAt, '2027-03-01T05:30:00.000Z');
  assert.match(publicSlots[0].labelIst, /11:00/i);

  const slot = publicSlots[0];
  const first = await api('/api/v1/viewings/bookings', {
    method: 'POST',
    body: {
      mode: 'curator_video',
      startsAt: slot.startsAt,
      artworkIds: [],
      customerName: 'Asha Rao',
      customerEmail: `asha-${stamp}@example.com`,
      customerPhone: '+91 98765 43210',
      customerTimezone: 'Asia/Kolkata',
      notes: 'Please show the reverse.',
    },
  });
  assert.equal(first.status, 201, first.json?.error?.message);
  assert.equal(first.json.data.status, 'pending_approval');
  assert.equal(first.json.data.meetUrl, null);
  assert.ok(first.json.data.manageToken);
  assert.doesNotMatch(JSON.stringify(first.json.data), /adminNotes|googleRefreshToken|resourceName|hostEmail/);

  const clash = await api('/api/v1/viewings/bookings', {
    method: 'POST',
    body: {
      mode: 'curator_video',
      startsAt: slot.startsAt,
      customerName: 'Second',
      customerEmail: `second-${stamp}@example.com`,
      customerPhone: '+91 98765 40000',
      customerTimezone: 'Asia/Kolkata',
    },
  });
  assert.equal(clash.status, 409, JSON.stringify(clash.json));

  const afterHold = await api(`/api/v1/viewings/availability?mode=curator_video&from=${from}&days=1&timezone=Asia/Kolkata`);
  const remaining = afterHold.json.data.days.flatMap((day) => day.slots || []);
  assert.equal(remaining.some((item) => item.startsAt === slot.startsAt), false);

  const list = await api('/api/v1/admin/viewings/bookings?status=pending_approval', { headers });
  assert.equal(list.status, 200);
  const pending = list.json.data.items.find((item) => item.reference === first.json.data.reference);
  assert.ok(pending);
  assert.ok(pending.pendingAge);
  assert.equal('resourceName' in pending, false);
  assert.equal('hostEmail' in pending, false);

  const failedApprove = await api(`/api/v1/admin/viewings/bookings/${pending.id}/approve`, {
    method: 'POST',
    headers,
  });
  assert.equal(failedApprove.status, 200, failedApprove.json?.error?.message);
  assert.equal(failedApprove.json.data.status, 'calendar_failed');
  assert.equal(failedApprove.json.data.meetUrl, null);
  assert.ok(failedApprove.json.data.calendarError);
  assert.doesNotMatch(failedApprove.json.data.calendarError || '', /meet\.google\.com\/fake/);

  const retrySame = await api(`/api/v1/admin/viewings/bookings/${pending.id}/approve`, {
    method: 'POST',
    headers,
  });
  assert.equal(retrySame.json.data.status, 'calendar_failed');
  assert.equal(retrySame.json.data.meetUrl, null);

  setViewingCalendarAdapter({
    authorizationUrl() { throw new Error('not used'); },
    parseState() { throw new Error('not used'); },
    async createEvent({ booking }) {
      if (booking.calendarEventId) {
        return { eventId: booking.calendarEventId, meetUrl: booking.meetUrl, reused: true };
      }
      return { eventId: `evt-${stamp}`, meetUrl: 'https://meet.google.com/test-link', reused: false };
    },
    async updateEvent() {
      throw new Error('Google Calendar token refresh failed');
    },
    async deleteEvent() { return { deleted: true }; },
  });

  const approved = await api(`/api/v1/admin/viewings/bookings/${pending.id}/approve`, {
    method: 'POST',
    headers,
  });
  assert.equal(approved.status, 200, approved.json?.error?.message);
  assert.equal(approved.json.data.status, 'confirmed');
  assert.equal(approved.json.data.meetUrl, 'https://meet.google.com/test-link');

  const movedAt = '2027-03-01T06:30:00.000Z';
  const rescheduled = await api(`/api/v1/admin/viewings/bookings/${pending.id}/reschedule`, {
    method: 'POST',
    headers,
    body: { startsAt: movedAt },
  });
  assert.equal(rescheduled.status, 200, rescheduled.json?.error?.message);
  assert.equal(rescheduled.json.data.status, 'confirmed');
  assert.equal(rescheduled.json.data.startsAt, movedAt);
  assert.ok(rescheduled.json.data.calendarError);
  assert.match(rescheduled.json.data.calendarError, /token refresh failed/i);
  const history = JSON.stringify(rescheduled.json.data.events || []);
  assert.match(history, /calendar_sync_failed|calendar_failed/);

  const afterMove = await api(`/api/v1/viewings/availability?mode=curator_video&from=${from}&days=1&timezone=Asia/Kolkata`);
  const movedSlots = afterMove.json.data.days.flatMap((day) => day.slots || []);
  assert.equal(movedSlots.some((item) => item.startsAt === slot.startsAt), true);
  assert.equal(movedSlots.some((item) => item.startsAt === movedAt), false);

  const customerMove = await api(`/api/v1/viewings/bookings/${first.json.data.reference}/reschedule`, {
    method: 'POST',
    body: {
      token: first.json.data.manageToken,
      startsAt: '2027-03-01T07:00:00.000Z',
    },
  });
  assert.equal(customerMove.status, 200, customerMove.json?.error?.message);
  assert.equal(customerMove.json.data.status, 'pending_approval');

  const secondSlot = remaining.find((item) => item.startsAt !== movedAt) || publicSlots[1];
  if (secondSlot) {
    const other = await api('/api/v1/viewings/bookings', {
      method: 'POST',
      body: {
        mode: 'curator_video',
        startsAt: secondSlot.startsAt,
        customerName: 'Rejected Guest',
        customerEmail: `rej-${stamp}@example.com`,
        customerPhone: '+91 90000 00000',
        customerTimezone: 'Asia/Kolkata',
      },
    });
    assert.equal(other.status, 201, other.json?.error?.message);
    const otherAdmin = await api('/api/v1/admin/viewings/bookings?status=pending_approval', { headers });
    const row = otherAdmin.json.data.items.find((item) => item.reference === other.json.data.reference);
    const rejected = await api(`/api/v1/admin/viewings/bookings/${row.id}/reject`, {
      method: 'POST',
      headers,
      body: { reason: 'Slot no longer offered' },
    });
    assert.equal(rejected.status, 200);
    assert.equal(rejected.json.data.status, 'rejected');
    const reopened = await api(`/api/v1/viewings/availability?mode=curator_video&from=${from}&days=1&timezone=Asia/Kolkata`);
    const open = reopened.json.data.days.flatMap((day) => day.slots || []);
    assert.equal(open.some((item) => item.startsAt === secondSlot.startsAt), true);
  }

  const cancelPending = await api(`/api/v1/admin/viewings/bookings/${pending.id}/cancel`, {
    method: 'POST',
    headers,
    body: { reason: 'Admin QA cancel' },
  });
  assert.equal(cancelPending.status, 200, cancelPending.json?.error?.message);
  assert.equal(cancelPending.json.data.status, 'cancelled');

  const leaked = await api(`/api/v1/viewings/bookings/${first.json.data.reference}?token=not-the-token-value-0000`);
  assert.equal(leaked.status, 404);

  const unauthorized = await api('/api/v1/admin/viewings/bookings');
  assert.equal(unauthorized.status, 401);

  const hostPatch = await api(`/api/v1/admin/viewings/bookings/${pending.id}/host`, {
    method: 'PATCH',
    headers,
    body: { resourceId: pending.id },
  });
  assert.equal(hostPatch.status, 404);
});
