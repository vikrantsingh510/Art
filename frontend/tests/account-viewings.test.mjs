import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  canShowCustomerLocation,
  canShowCustomerMeetJoin,
  CUSTOMER_VIEWING_ROUTE,
  isUpcomingCustomerViewing,
  LIVE_STUDIO_VIEWING_BOOK_ROUTE,
  partitionCustomerViewings,
  viewingStatusLabel,
} from '../lib/account-viewings.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

const now = new Date('2027-09-01T12:00:00.000Z');

test('account viewings routes and empty state follow the collector dossier', () => {
  assert.equal(CUSTOMER_VIEWING_ROUTE, '/account/viewings');
  assert.equal(LIVE_STUDIO_VIEWING_BOOK_ROUTE, '/live-studio-viewing');
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/account/viewings/page.js')), true);
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/account/viewings/[reference]/page.js')), true);
  assert.equal(fs.existsSync(path.join(frontendRoot, 'components/account-viewing-detail.js')), true);

  const overview = read('app/(gallery)/account/page.js');
  const list = read('app/(gallery)/account/viewings/page.js');
  const detail = read('components/account-viewing-detail.js');
  const nav = read('lib/account-nav.js');

  assert.match(nav, /href: '\/account\/viewings'/);
  assert.match(nav, /Studio viewings/);
  assert.match(overview, /href="\/account\/viewings"/);
  assert.match(overview, /listMyViewings/);
  assert.match(overview, /Private appointments/);
  assert.match(list, /No studio viewings yet/);
  assert.match(list, /Book a Private Viewing/);
  assert.match(list, /LIVE_STUDIO_VIEWING_BOOK_ROUTE/);
  assert.match(list, /Upcoming viewings/);
  assert.match(list, /Past viewings/);
  assert.match(list, /EmptyState/);
  assert.match(list, /ErrorState/);
  assert.match(detail, /canCancel/);
  assert.match(detail, /canReschedule/);
  assert.match(detail, /cancelMyViewing/);
  assert.match(detail, /rescheduleMyViewing/);
  assert.match(detail, /Join Google Meet/);
  assert.match(detail, /Loading your viewing/);
  assert.doesNotMatch(list, /manageToken/);
  assert.doesNotMatch(detail, /manageToken|calendarError|adminNotes/);
});

test('upcoming and past grouping keeps pending holds upcoming and past confirmed in the archive', () => {
  const pending = {
    reference: 'ANZ-VW-PEND',
    status: 'pending_approval',
    startsAt: '2027-08-01T05:30:00.000Z',
    endsAt: '2027-08-01T06:00:00.000Z',
  };
  const failed = {
    reference: 'ANZ-VW-FAIL',
    status: 'calendar_failed',
    startsAt: '2027-09-10T05:30:00.000Z',
    endsAt: '2027-09-10T06:00:00.000Z',
  };
  const future = {
    reference: 'ANZ-VW-FUTR',
    status: 'confirmed',
    startsAt: '2027-09-10T05:30:00.000Z',
    endsAt: '2027-09-10T06:00:00.000Z',
    meetUrl: 'https://meet.google.com/abc-defg-hij',
  };
  const live = {
    reference: 'ANZ-VW-LIVE',
    status: 'confirmed',
    startsAt: '2027-09-01T11:50:00.000Z',
    endsAt: '2027-09-01T12:20:00.000Z',
    meetUrl: 'https://meet.google.com/live-now',
  };
  const pastConfirmed = {
    reference: 'ANZ-VW-PAST',
    status: 'confirmed',
    startsAt: '2027-08-01T05:30:00.000Z',
    endsAt: '2027-08-01T06:00:00.000Z',
    meetUrl: 'https://meet.google.com/past-link',
  };
  const cancelled = {
    reference: 'ANZ-VW-CANC',
    status: 'cancelled',
    startsAt: '2027-09-20T05:30:00.000Z',
    endsAt: '2027-09-20T06:00:00.000Z',
  };

  assert.equal(isUpcomingCustomerViewing(pending, now), true);
  assert.equal(isUpcomingCustomerViewing(failed, now), true);
  assert.equal(isUpcomingCustomerViewing(future, now), true);
  assert.equal(isUpcomingCustomerViewing(live, now), true);
  assert.equal(isUpcomingCustomerViewing(pastConfirmed, now), false);
  assert.equal(isUpcomingCustomerViewing(cancelled, now), false);

  const { upcoming, past } = partitionCustomerViewings(
    [pastConfirmed, cancelled, future, pending, failed, live],
    now,
  );
  assert.deepEqual(upcoming.map((item) => item.reference), [
    'ANZ-VW-PEND',
    'ANZ-VW-LIVE',
    'ANZ-VW-FUTR',
    'ANZ-VW-FAIL',
  ]);
  assert.deepEqual(past.map((item) => item.reference), ['ANZ-VW-CANC', 'ANZ-VW-PAST']);
});

test('Join Google Meet and Gurugram location are gated to eligible upcoming confirmed bookings', () => {
  const confirmedVideo = {
    status: 'confirmed',
    meetUrl: 'https://meet.google.com/abc-defg-hij',
    startsAt: '2027-09-10T05:30:00.000Z',
    endsAt: '2027-09-10T06:00:00.000Z',
  };
  const pendingVideo = {
    status: 'pending_approval',
    meetUrl: 'https://meet.google.com/should-not-show',
    startsAt: '2027-09-10T05:30:00.000Z',
    endsAt: '2027-09-10T06:00:00.000Z',
  };
  const pastVideo = {
    status: 'confirmed',
    meetUrl: 'https://meet.google.com/past-link',
    startsAt: '2027-08-01T05:30:00.000Z',
    endsAt: '2027-08-01T06:00:00.000Z',
  };
  const confirmedVisit = {
    status: 'confirmed',
    location: 'Gurugram, Haryana, India',
    startsAt: '2027-09-10T05:30:00.000Z',
    endsAt: '2027-09-10T06:00:00.000Z',
  };

  assert.equal(canShowCustomerMeetJoin(confirmedVideo, now), true);
  assert.equal(canShowCustomerMeetJoin(pendingVideo, now), false);
  assert.equal(canShowCustomerMeetJoin(pastVideo, now), false);
  assert.equal(canShowCustomerMeetJoin({ ...confirmedVideo, meetUrl: null }, now), false);
  assert.equal(canShowCustomerLocation(confirmedVisit, now), true);
  assert.equal(canShowCustomerLocation({ ...confirmedVisit, status: 'pending_approval' }, now), false);
  assert.equal(viewingStatusLabel('calendar_failed'), 'Awaiting confirmation');
  assert.equal(viewingStatusLabel('pending_approval'), 'Awaiting confirmation');
  assert.equal(viewingStatusLabel('confirmed'), 'Confirmed');
});
