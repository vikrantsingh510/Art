import assert from 'node:assert/strict';
import postgres from 'postgres';
import { after, afterEach, before, beforeEach, test } from 'node:test';
import { env } from '../src/config/env.js';
import { client } from '../src/config/database.js';
import {
  addCalendarDays,
  VIEWING_MODES,
  wallTimeToUtc,
} from '../src/lib/viewing-schedule.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import { resetViewingRateLimit } from '../src/middlewares/viewing-rate-limit.middleware.js';
import {
  createPublicBooking,
  resetViewingCalendarAdapter,
} from '../src/services/viewing.service.js';
import { ApiError } from '../src/utils/ApiError.js';
import { api, stopTestServer } from './helpers/http.js';

const EMAIL_DOMAIN = 'concurrency.example.com';
const VIEWING_SLOT_LOCK_NS = 8742100;
const TUESDAY_HOURS = [{ weekday: 2, startMinute: 11 * 60, endMinute: 13 * 60, isEnabled: true }];
const BASE_TUESDAY = '2028-08-01';
const RUN_WEEK = Math.floor(Date.now() / 1000) % 80;

function tuesdayKey(weekOffset) {
  return addCalendarDays(BASE_TUESDAY, (RUN_WEEK + weekOffset) * 7);
}

function istSlot(dateKey, hour, minute = 0) {
  return wallTimeToUtc(dateKey, hour * 60 + minute, 'Asia/Kolkata').toISOString();
}

const SLOTS = {
  aCurator: istSlot(tuesdayKey(0), 11),
  aArtist: istSlot(tuesdayKey(1), 11),
  aInPerson: istSlot(tuesdayKey(2), 11),
  bShared: istSlot(tuesdayKey(0), 12),
  cThree: istSlot(tuesdayKey(1), 11, 30),
  dInPerson: istSlot(tuesdayKey(2), 11, 30),
  eFrom: istSlot(tuesdayKey(3), 11),
  eTarget: istSlot(tuesdayKey(3), 12),
  fReject: istSlot(tuesdayKey(3), 12, 30),
  gCancel: istSlot(tuesdayKey(4), 11),
  hLeft: istSlot(tuesdayKey(4), 11, 30),
  hRight: istSlot(tuesdayKey(4), 12),
  serviceRace: istSlot(tuesdayKey(5), 11),
  rescheduleKeep: istSlot(tuesdayKey(5), 11, 30),
  rescheduleBlocked: istSlot(tuesdayKey(5), 12),
  emptyLock: istSlot(tuesdayKey(20), 11),
};

function fromDate(startsAt) {
  return startsAt.slice(0, 10);
}

async function cancelConcurrencyHolds(executor = client) {
  await executor`
    UPDATE public.viewing_bookings
    SET status = 'cancelled', updated_at = now()
    WHERE customer_email LIKE ${'%' + '@' + EMAIL_DOMAIN}
      AND status IN ('pending_approval', 'approved', 'confirmed', 'calendar_failed')
  `;
}

let dbReady = false;
let adminUserId = null;
let stamp = Date.now();

function extraClient() {
  const { hostname } = new URL(env.DATABASE_URL);
  const local = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  return postgres(env.DATABASE_URL, {
    max: 1,
    prepare: false,
    ssl: local ? false : 'require',
    connect_timeout: 10,
    idle_timeout: 5,
    onnotice: false,
  });
}

function adminHeaders() {
  return { Authorization: 'Bearer admin-token' };
}

function bookBody(mode, startsAt, label) {
  stamp += 1;
  return {
    mode,
    startsAt,
    artworkIds: [],
    customerName: `Concurrency ${label}`,
    customerEmail: `${label}-${stamp}@${EMAIL_DOMAIN}`,
    customerPhone: '+91 98765 43210',
    customerTimezone: 'Asia/Kolkata',
  };
}

function mockAdmin() {
  if (!adminUserId) {
    return;
  }
  setAuthDependencies({
    verifyAccessToken: async (token) => {
      if (token === 'admin-token') {
        return { userId: adminUserId, email: 'admin@example.com', fullName: 'Admin' };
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

function requireDb(t) {
  if (!dbReady) {
    t.skip('database is not reachable, viewing schema is missing, or no admin exists');
    return false;
  }
  return true;
}

async function ensureTuesdayHours() {
  mockAdmin();
  const headers = adminHeaders();
  for (const mode of VIEWING_MODES) {
    const response = await api('/api/v1/admin/viewings/availability', {
      method: 'PUT',
      headers,
      body: { mode, hours: TUESDAY_HOURS },
    });
    assert.equal(response.status, 200, JSON.stringify(response.json));
  }
}

async function activeHolds(mode, startsAt) {
  return client`
    SELECT id, status, reference
    FROM public.viewing_bookings
    WHERE mode = ${mode}
      AND starts_at = ${startsAt}
      AND status IN ('pending_approval', 'approved', 'confirmed', 'calendar_failed')
  `;
}

async function bookingByReference(reference) {
  const [row] = await client`
    SELECT id, status, mode, starts_at, reference, manage_token
    FROM public.viewing_bookings
    WHERE reference = ${reference}
  `;
  return row || null;
}

function classifyHttp(results) {
  return {
    success: results.filter((item) => item.status === 200 || item.status === 201),
    conflict: results.filter((item) => item.status === 409),
    other: results.filter((item) => item.status !== 200 && item.status !== 201 && item.status !== 409),
  };
}

function assertNoSqlLeak(response) {
  const body = JSON.stringify(response.json || {});
  assert.doesNotMatch(body, /23505|duplicate key|pg_advisory|FOR UPDATE|viewing_bookings_resource_slot/i);
}

async function publicSlotOpen(mode, startsAt, fromDate) {
  const availability = await api(
    `/api/v1/viewings/availability?mode=${mode}&from=${fromDate}&days=1&timezone=Asia/Kolkata`,
  );
  assert.equal(availability.status, 200);
  const slots = availability.json.data.days.flatMap((day) => day.slots || []);
  return slots.some((slot) => slot.startsAt === startsAt);
}

before(async () => {
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    return;
  }
  try {
    await client`SELECT status FROM public.viewing_bookings LIMIT 1`;
  } catch {
    return;
  }
  const [adminRow] = await client`
    SELECT user_id FROM public.user_roles WHERE role = 'admin' LIMIT 1
  `;
  if (!adminRow?.user_id) {
    return;
  }
  adminUserId = adminRow.user_id;
  dbReady = true;
  try {
    await cancelConcurrencyHolds();
  } catch {
    // Previous runs may have already closed this client; tests still use unique weeks.
  }
});

beforeEach(() => {
  resetViewingRateLimit();
  mockAdmin();
});

afterEach(() => {
  resetAuthDependencies();
  resetViewingCalendarAdapter();
});

after(async () => {
  const cleanup = extraClient();
  try {
    if (dbReady) {
      await cancelConcurrencyHolds(cleanup);
    }
  } catch {
    // Teardown must not fail the suite after assertions already passed.
  } finally {
    await Promise.allSettled([cleanup.end({ timeout: 1 })]);
    await stopTestServer();
  }
});

test('empty-slot SELECT FOR UPDATE locks zero rows on two connections', async (t) => {
  if (!requireDb(t)) {
    return;
  }
  const starts = Date.parse(SLOTS.emptyLock);
  const rangeStart = new Date(starts - 60 * 60 * 1000).toISOString();
  const rangeEnd = new Date(starts + 2 * 60 * 60 * 1000).toISOString();
  const [existing] = await client`
    SELECT count(*)::int AS n
    FROM public.viewing_bookings
    WHERE mode = 'curator_video'
      AND status IN ('pending_approval', 'approved', 'confirmed', 'calendar_failed')
      AND starts_at <= ${rangeEnd}
      AND ends_at >= ${rangeStart}
  `;
  if (Number(existing.n) > 0) {
    t.skip('empty-slot demonstration range is already occupied');
    return;
  }

  const sqlA = extraClient();
  const sqlB = extraClient();
  try {
    const counts = await Promise.all([
      sqlA.begin(async (tx) => {
        const rows = await tx`
          SELECT id
          FROM public.viewing_bookings
          WHERE mode = 'curator_video'
            AND status IN ('pending_approval', 'approved', 'confirmed', 'calendar_failed')
            AND starts_at <= ${rangeEnd}
            AND ends_at >= ${rangeStart}
          FOR UPDATE
        `;
        return rows.length;
      }),
      sqlB.begin(async (tx) => {
        const rows = await tx`
          SELECT id
          FROM public.viewing_bookings
          WHERE mode = 'curator_video'
            AND status IN ('pending_approval', 'approved', 'confirmed', 'calendar_failed')
            AND starts_at <= ${rangeEnd}
            AND ends_at >= ${rangeStart}
          FOR UPDATE
        `;
        return rows.length;
      }),
    ]);
    assert.equal(counts[0], 0, `connection A locked ${counts[0]} holding rows`);
    assert.equal(counts[1], 0, `connection B locked ${counts[1]} holding rows`);
  } finally {
    await Promise.allSettled([sqlA.end({ timeout: 1 }), sqlB.end({ timeout: 1 })]);
  }
});

test('advisory lock serializes two connections for the same mode and slot', async (t) => {
  if (!requireDb(t)) {
    return;
  }
  const sqlA = extraClient();
  const sqlB = extraClient();
  const key1 = VIEWING_SLOT_LOCK_NS + VIEWING_MODES.indexOf('curator_video');
  const key2 = Math.floor(Date.parse(SLOTS.emptyLock) / 1000);
  let bAcquired = false;
  let bStarted = false;
  try {
    const waiter = (async () => {
      while (!bStarted) {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      await sqlB.begin(async (tx) => {
        await tx`SELECT pg_advisory_xact_lock(${key1}::int, ${key2}::int)`;
        bAcquired = true;
      });
    })();

    await sqlA.begin(async (tx) => {
      await tx`SELECT pg_advisory_xact_lock(${key1}::int, ${key2}::int)`;
      bStarted = true;
      await tx`SELECT pg_sleep(0.2)`;
      assert.equal(bAcquired, false, 'second connection acquired the slot lock while the first transaction still held it');
    });
    await waiter;
    assert.equal(bAcquired, true);
  } finally {
    await Promise.allSettled([sqlA.end({ timeout: 1 }), sqlB.end({ timeout: 1 })]);
  }
});

const sameSlotCases = [
  { name: 'Test A — same slot, same mode (curator_video)', mode: 'curator_video', startsAt: SLOTS.aCurator },
  { name: 'Test A — same slot, same mode (artist_studio)', mode: 'artist_studio', startsAt: SLOTS.aArtist },
  { name: 'Test A — same slot, same mode (in_person)', mode: 'in_person', startsAt: SLOTS.aInPerson },
];

for (const fixture of sameSlotCases) {
  test(fixture.name, async (t) => {
    if (!requireDb(t)) {
      return;
    }
    await ensureTuesdayHours();
    const results = await Promise.all([
      api('/api/v1/viewings/bookings', { method: 'POST', body: bookBody(fixture.mode, fixture.startsAt, 'a1') }),
      api('/api/v1/viewings/bookings', { method: 'POST', body: bookBody(fixture.mode, fixture.startsAt, 'a2') }),
    ]);
    const classified = classifyHttp(results);
    assert.equal(classified.success.length, 1, JSON.stringify(results.map((item) => ({ status: item.status, body: item.json }))));
    assert.equal(classified.conflict.length, 1);
    assert.equal(classified.other.length, 0);
    assert.equal(classified.success[0].json.data.status, 'pending_approval');
    assertNoSqlLeak(classified.conflict[0]);
    const holds = await activeHolds(fixture.mode, fixture.startsAt);
    assert.equal(holds.length, 1);
    assert.equal(await publicSlotOpen(fixture.mode, fixture.startsAt, fromDate(fixture.startsAt)), false);
  });
}

test('Test B — same slot, different modes both succeed', async (t) => {
  if (!requireDb(t)) {
    return;
  }
  await ensureTuesdayHours();
  const startsAt = SLOTS.bShared;
  const results = await Promise.all([
    api('/api/v1/viewings/bookings', { method: 'POST', body: bookBody('curator_video', startsAt, 'b-curator') }),
    api('/api/v1/viewings/bookings', { method: 'POST', body: bookBody('artist_studio', startsAt, 'b-artist') }),
  ]);
  assert.equal(results[0].status, 201, JSON.stringify(results[0].json));
  assert.equal(results[1].status, 201, JSON.stringify(results[1].json));
  assert.equal((await activeHolds('curator_video', startsAt)).length, 1);
  assert.equal((await activeHolds('artist_studio', startsAt)).length, 1);
  assert.equal(await publicSlotOpen('curator_video', startsAt, fromDate(startsAt)), false);
  assert.equal(await publicSlotOpen('artist_studio', startsAt, fromDate(startsAt)), false);
  assert.equal(await publicSlotOpen('in_person', startsAt, fromDate(startsAt)), true);
});

test('Test C — three simultaneous requests, one success two conflicts', async (t) => {
  if (!requireDb(t)) {
    return;
  }
  await ensureTuesdayHours();
  const startsAt = SLOTS.cThree;
  const results = await Promise.all([
    api('/api/v1/viewings/bookings', { method: 'POST', body: bookBody('curator_video', startsAt, 'c1') }),
    api('/api/v1/viewings/bookings', { method: 'POST', body: bookBody('curator_video', startsAt, 'c2') }),
    api('/api/v1/viewings/bookings', { method: 'POST', body: bookBody('curator_video', startsAt, 'c3') }),
  ]);
  const classified = classifyHttp(results);
  assert.equal(classified.success.length, 1, JSON.stringify(results.map((item) => ({ status: item.status, body: item.json }))));
  assert.equal(classified.conflict.length, 2);
  assert.equal(classified.other.length, 0);
  classified.conflict.forEach(assertNoSqlLeak);
  assert.equal((await activeHolds('curator_video', startsAt)).length, 1);
});

test('Test D — booking versus booking on the same in_person slot', async (t) => {
  if (!requireDb(t)) {
    return;
  }
  await ensureTuesdayHours();
  const startsAt = SLOTS.dInPerson;
  const results = await Promise.allSettled([
    createPublicBooking(bookBody('in_person', startsAt, 'd-svc-1')),
    createPublicBooking(bookBody('in_person', startsAt, 'd-svc-2')),
  ]);
  const fulfilled = results.filter((item) => item.status === 'fulfilled');
  const rejected = results.filter((item) => item.status === 'rejected');
  assert.equal(fulfilled.length, 1, JSON.stringify(results));
  assert.equal(rejected.length, 1);
  assert.equal(fulfilled[0].value.status, 'pending_approval');
  assert.equal(rejected[0].reason instanceof ApiError, true);
  assert.equal(rejected[0].reason.statusCode, 409);
  assert.doesNotMatch(String(rejected[0].reason.message), /23505|duplicate key|pg_advisory/i);
  assert.equal((await activeHolds('in_person', startsAt)).length, 1);
});

test('Test E — booking versus admin reschedule into the same slot', async (t) => {
  if (!requireDb(t)) {
    return;
  }
  await ensureTuesdayHours();
  const existing = await api('/api/v1/viewings/bookings', {
    method: 'POST',
    body: bookBody('curator_video', SLOTS.eFrom, 'e-existing'),
  });
  assert.equal(existing.status, 201, JSON.stringify(existing.json));
  const row = await bookingByReference(existing.json.data.reference);
  assert.ok(row?.id);

  const results = await Promise.all([
    api('/api/v1/viewings/bookings', {
      method: 'POST',
      body: bookBody('curator_video', SLOTS.eTarget, 'e-new'),
    }),
    api(`/api/v1/admin/viewings/bookings/${row.id}/reschedule`, {
      method: 'POST',
      headers: adminHeaders(),
      body: { startsAt: SLOTS.eTarget },
    }),
  ]);
  const classified = classifyHttp(results);
  assert.equal(classified.success.length, 1, JSON.stringify(results.map((item) => ({ status: item.status, body: item.json }))));
  assert.equal(classified.conflict.length, 1);
  assert.equal(classified.other.length, 0);
  assertNoSqlLeak(classified.conflict[0]);
  assert.equal((await activeHolds('curator_video', SLOTS.eTarget)).length, 1);

  const moved = await bookingByReference(existing.json.data.reference);
  if (results[1].status === 409) {
    assert.equal(new Date(moved.starts_at).toISOString(), SLOTS.eFrom);
    assert.equal(moved.status, 'pending_approval');
  } else {
    assert.equal(new Date(moved.starts_at).toISOString(), SLOTS.eTarget);
  }
});

test('Test F — rejection releases the slot for a new booking', async (t) => {
  if (!requireDb(t)) {
    return;
  }
  await ensureTuesdayHours();
  const created = await api('/api/v1/viewings/bookings', {
    method: 'POST',
    body: bookBody('curator_video', SLOTS.fReject, 'f-pending'),
  });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const row = await bookingByReference(created.json.data.reference);
  const rejected = await api(`/api/v1/admin/viewings/bookings/${row.id}/reject`, {
    method: 'POST',
    headers: adminHeaders(),
    body: { reason: 'Concurrency release' },
  });
  assert.equal(rejected.status, 200, JSON.stringify(rejected.json));
  assert.equal(rejected.json.data.status, 'rejected');
  assert.equal(await publicSlotOpen('curator_video', SLOTS.fReject, fromDate(SLOTS.fReject)), true);
  const again = await api('/api/v1/viewings/bookings', {
    method: 'POST',
    body: bookBody('curator_video', SLOTS.fReject, 'f-again'),
  });
  assert.equal(again.status, 201, JSON.stringify(again.json));
  assert.equal((await activeHolds('curator_video', SLOTS.fReject)).length, 1);
});

test('Test G — cancellation releases the slot for a new booking', async (t) => {
  if (!requireDb(t)) {
    return;
  }
  await ensureTuesdayHours();
  const created = await api('/api/v1/viewings/bookings', {
    method: 'POST',
    body: bookBody('artist_studio', SLOTS.gCancel, 'g-pending'),
  });
  assert.equal(created.status, 201, JSON.stringify(created.json));
  const cancelled = await api(`/api/v1/viewings/bookings/${created.json.data.reference}/cancel`, {
    method: 'POST',
    body: { token: created.json.data.manageToken, reason: 'Changed plans' },
  });
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.json));
  assert.equal(cancelled.json.data.status, 'cancelled');
  assert.equal(await publicSlotOpen('artist_studio', SLOTS.gCancel, fromDate(SLOTS.gCancel)), true);
  const again = await api('/api/v1/viewings/bookings', {
    method: 'POST',
    body: bookBody('artist_studio', SLOTS.gCancel, 'g-again'),
  });
  assert.equal(again.status, 201, JSON.stringify(again.json));
  assert.equal((await activeHolds('artist_studio', SLOTS.gCancel)).length, 1);
});

test('Test H — different slots in the same mode succeed concurrently', async (t) => {
  if (!requireDb(t)) {
    return;
  }
  await ensureTuesdayHours();
  const results = await Promise.all([
    api('/api/v1/viewings/bookings', { method: 'POST', body: bookBody('curator_video', SLOTS.hLeft, 'h-left') }),
    api('/api/v1/viewings/bookings', { method: 'POST', body: bookBody('curator_video', SLOTS.hRight, 'h-right') }),
  ]);
  assert.equal(results[0].status, 201, JSON.stringify(results[0].json));
  assert.equal(results[1].status, 201, JSON.stringify(results[1].json));
  assert.equal((await activeHolds('curator_video', SLOTS.hLeft)).length, 1);
  assert.equal((await activeHolds('curator_video', SLOTS.hRight)).length, 1);
});

test('service-level parallel transactions serialize the empty curator slot', async (t) => {
  if (!requireDb(t)) {
    return;
  }
  await ensureTuesdayHours();
  const startsAt = SLOTS.serviceRace;
  const results = await Promise.allSettled([
    createPublicBooking(bookBody('curator_video', startsAt, 'svc-1')),
    createPublicBooking(bookBody('curator_video', startsAt, 'svc-2')),
  ]);
  const fulfilled = results.filter((item) => item.status === 'fulfilled');
  const rejected = results.filter((item) => item.status === 'rejected');
  assert.equal(fulfilled.length, 1, JSON.stringify(results));
  assert.equal(rejected.length, 1);
  assert.equal(rejected[0].reason.statusCode, 409);
  assert.equal((await activeHolds('curator_video', startsAt)).length, 1);
});

test('failed reschedule keeps the original slot and status', async (t) => {
  if (!requireDb(t)) {
    return;
  }
  await ensureTuesdayHours();
  const first = await api('/api/v1/viewings/bookings', {
    method: 'POST',
    body: bookBody('curator_video', SLOTS.rescheduleKeep, 'rs-keep'),
  });
  const blocker = await api('/api/v1/viewings/bookings', {
    method: 'POST',
    body: bookBody('curator_video', SLOTS.rescheduleBlocked, 'rs-block'),
  });
  assert.equal(first.status, 201, JSON.stringify(first.json));
  assert.equal(blocker.status, 201, JSON.stringify(blocker.json));
  const row = await bookingByReference(first.json.data.reference);
  const moved = await api(`/api/v1/admin/viewings/bookings/${row.id}/reschedule`, {
    method: 'POST',
    headers: adminHeaders(),
    body: { startsAt: SLOTS.rescheduleBlocked },
  });
  assert.equal(moved.status, 409, JSON.stringify(moved.json));
  assertNoSqlLeak(moved);
  const after = await bookingByReference(first.json.data.reference);
  assert.equal(new Date(after.starts_at).toISOString(), SLOTS.rescheduleKeep);
  assert.equal(after.status, 'pending_approval');
  assert.equal((await activeHolds('curator_video', SLOTS.rescheduleKeep)).length, 1);
  assert.equal((await activeHolds('curator_video', SLOTS.rescheduleBlocked)).length, 1);
});
