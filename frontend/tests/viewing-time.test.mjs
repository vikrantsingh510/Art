import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  businessDatetimeLocalToUtcIso,
  formatAdminViewingTime,
  parseViewingTimeZone,
  utcIsoToBusinessDatetimeLocal,
  VIEWING_BUSINESS_TIMEZONE,
  wallTimeToUtc,
} from '../lib/viewing-time.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('admin datetime-local values are salon wall time, not the browser timezone', () => {
  assert.equal(VIEWING_BUSINESS_TIMEZONE, 'Asia/Kolkata');
  const original = '2026-12-14T05:30:00.000Z';
  const displayed = utcIsoToBusinessDatetimeLocal(original, 'Asia/Kolkata');
  assert.equal(displayed, '2026-12-14T11:00');
  assert.equal(businessDatetimeLocalToUtcIso(displayed, 'Asia/Kolkata'), original);

  assert.equal(
    businessDatetimeLocalToUtcIso('2026-12-14T11:30', 'Asia/Kolkata'),
    '2026-12-14T06:00:00.000Z',
  );
  assert.equal(
    businessDatetimeLocalToUtcIso('2026-12-14T00:00', 'Asia/Kolkata'),
    '2026-12-13T18:30:00.000Z',
  );
  assert.equal(
    businessDatetimeLocalToUtcIso(
      utcIsoToBusinessDatetimeLocal('2026-12-14T00:00:00.000Z', 'Asia/Kolkata'),
      'Asia/Kolkata',
    ),
    '2026-12-14T00:00:00.000Z',
  );

  assert.equal(businessDatetimeLocalToUtcIso('not-a-datetime', 'Asia/Kolkata'), null);
  assert.equal(utcIsoToBusinessDatetimeLocal('not-a-date', 'Asia/Kolkata'), '');
});

test('admin viewing times format in the business timezone, not the runtime locale', () => {
  const label = formatAdminViewingTime('2026-12-14T05:30:00.000Z', 'Asia/Kolkata');
  assert.match(label, /11:00/i);
  assert.match(label, /14/);
  assert.match(label, /Dec/i);
  assert.doesNotMatch(label, /5:30/);

  const utcLabel = formatAdminViewingTime('2026-12-14T05:30:00.000Z', 'UTC');
  assert.match(utcLabel, /5:30/i);

  assert.match(formatAdminViewingTime('2026-12-14T05:30:00.000Z', 'Not/AZone'), /11:00/i);
  assert.match(formatAdminViewingTime('2026-12-14T05:30:00.000Z', ''), /11:00/i);
  assert.match(formatAdminViewingTime('2026-12-14T05:30:00.000Z', null), /11:00/i);
  assert.equal(formatAdminViewingTime('', 'Asia/Kolkata'), '—');
  assert.equal(formatAdminViewingTime('not-a-date', 'Asia/Kolkata'), '—');
  assert.equal(parseViewingTimeZone('Not/AZone'), VIEWING_BUSINESS_TIMEZONE);
  assert.equal(parseViewingTimeZone(undefined), VIEWING_BUSINESS_TIMEZONE);

  assert.equal(
    wallTimeToUtc('2026-12-14', 11 * 60, 'Asia/Kolkata').toISOString(),
    '2026-12-14T05:30:00.000Z',
  );
});

test('admin viewing pages format booking times in the business timezone', () => {
  const list = read('app/admin/viewings/page.js');
  const detail = read('app/admin/viewings/[id]/page.js');
  const actions = read('components/admin-viewing-actions.js');
  assert.match(list, /formatAdminViewingTime\(booking\.startsAt, booking\.businessTimezone\)/);
  assert.doesNotMatch(list, /new Date\(booking\.startsAt\)\.toLocaleString\(\)/);
  assert.match(detail, /formatAdminViewingTime\(booking\.startsAt, booking\.businessTimezone\)/);
  assert.doesNotMatch(detail, /new Date\(booking\.startsAt\)\.toLocaleString\(\)/);
  assert.match(actions, /utcIsoToBusinessDatetimeLocal/);
  assert.match(actions, /businessDatetimeLocalToUtcIso/);
  assert.match(actions, /rescheduleAdminViewingBooking/);
  assert.doesNotMatch(actions, /new Date\(startsAt\)\.toISOString\(\)/);
  assert.doesNotMatch(actions, /startsAt\.slice\(0, 16\)/);
  assert.doesNotMatch(actions, /Change host|Assigned host/);
});
