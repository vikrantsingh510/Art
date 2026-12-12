import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { AUTHENTICITY_LEDGER_ROUTE } from '../lib/authenticity-ledger.js';
import { HANDMADE_ROUTE } from '../lib/handmade.js';
import {
  BUY_WITH_CONFIDENCE_FEATURES,
  liveBuyWithConfidenceFeatures,
} from '../lib/homepage-buy-with-confidence.js';
import {
  BLOCKED_PUBLIC_CONTACT_EMAILS,
  buildLiveStudioViewingMailtoHref,
  buildLiveStudioViewingRequestMessage,
  buildLiveStudioViewingWhatsappHref,
  hasLiveStudioViewingContactChannel,
  isLiveStudioViewingOffered,
  isGenuinePublicContactEmail,
  isLiveStudioViewingArtworkId,
  isLiveStudioViewingWhatsappAvailable,
  LIVE_STUDIO_VIEWING_COPY,
  LIVE_STUDIO_VIEWING_EMAIL_CTA,
  LIVE_STUDIO_VIEWING_EXPERIENCE,
  LIVE_STUDIO_VIEWING_FEATURE_ID,
  LIVE_STUDIO_VIEWING_ROUTE,
  LIVE_STUDIO_VIEWING_WHATSAPP_CTA,
  resolveLiveStudioViewingChannels,
  viewingArtworkContext,
  viewingAvailabilityIndicatesOffered,
} from '../lib/live-studio-viewing.js';
import { SIGNS_OF_THE_HAND_ROUTE } from '../lib/signs-of-the-hand.js';
import { WHATSAPP_ME_HOST } from '../lib/whatsapp-enquiry.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

const publishedWithoutViewing = [
  ['signs-of-the-hand', SIGNS_OF_THE_HAND_ROUTE, 'See the signs'],
  ['authenticity-ledger', AUTHENTICITY_LEDGER_ROUTE, 'Inspect a ledger'],
  ['original-or-print', HANDMADE_ROUTE, 'Learn the signs'],
];

const publishedWithViewing = [
  ['signs-of-the-hand', SIGNS_OF_THE_HAND_ROUTE, 'See the signs'],
  ['authenticity-ledger', AUTHENTICITY_LEDGER_ROUTE, 'Inspect a ledger'],
  ['live-studio-viewing', LIVE_STUDIO_VIEWING_ROUTE, 'Book a viewing'],
  ['original-or-print', HANDMADE_ROUTE, 'Learn the signs'],
];

test('live studio viewing route is a public booking page with real availability', () => {
  assert.equal(LIVE_STUDIO_VIEWING_ROUTE, '/live-studio-viewing');
  assert.equal(LIVE_STUDIO_VIEWING_WHATSAPP_CTA, 'Request a viewing');
  assert.equal(LIVE_STUDIO_VIEWING_EMAIL_CTA, 'Contact the salon');
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/live-studio-viewing/page.js')), true);
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/live-studio-viewing/loading.js')), true);
  assert.equal(fs.existsSync(path.join(frontendRoot, 'components/live-studio-viewing-booking.js')), true);
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/live-studio-viewing/bookings/[reference]/page.js')), true);

  const page = read('app/(gallery)/live-studio-viewing/page.js');
  const lib = read('lib/live-studio-viewing.js');
  const booking = read('components/live-studio-viewing-booking.js');
  const manage = read('components/live-studio-viewing-manage.js');
  const pdp = read('app/(gallery)/artwork/[id]/page.js');
  assert.match(page, /title: 'Live studio viewing'/);
  assert.match(page, /SiteBreadcrumbs/);
  assert.match(page, /handmade-intro/);
  assert.match(page, /data-testid="live-studio-viewing-page"/);
  assert.match(page, /LIVE_STUDIO_VIEWING_COPY\.disclosure/);
  assert.match(page, /LiveStudioViewingBooking/);
  assert.match(page, /canonicalFor\('\/live-studio-viewing'\)/);
  assert.doesNotMatch(page, /requireAuth|notFound\(/);
  assert.match(page, /getCurrentUser/);
  assert.match(page, /initialCustomer/);
  assert.doesNotMatch(page, /atelier@maisondart\.example/);
  assert.doesNotMatch(page, /href="\/contact"/);
  assert.doesNotMatch(page, /vwslot|vwday|:00 IST/);
  assert.equal(LIVE_STUDIO_VIEWING_EXPERIENCE.length, 5);
  assert.match(LIVE_STUDIO_VIEWING_COPY.description, /30-minute viewing/);
  assert.match(LIVE_STUDIO_VIEWING_COPY.description, /select a viewing mode/);
  assert.match(LIVE_STUDIO_VIEWING_COPY.description, /available date and time/);
  assert.match(LIVE_STUDIO_VIEWING_COPY.description, /not confirmed until the salon approves/);
  assert.match(LIVE_STUDIO_VIEWING_COPY.description, /Google Meet link when conference creation succeeds/);
  assert.match(LIVE_STUDIO_VIEWING_COPY.description, /Gurugram studio/);
  assert.match(LIVE_STUDIO_VIEWING_COPY.description, /Pending requests do not include a video link/);
  assert.match(LIVE_STUDIO_VIEWING_COPY.disclosure, /not confirmed until you receive confirmation/);
  assert.match(LIVE_STUDIO_VIEWING_COPY.disclosure, /Pending bookings do not receive a video link/);
  assert.match(LIVE_STUDIO_VIEWING_EXPERIENCE[4].body, /Choose a curator video call/);
  assert.doesNotMatch(LIVE_STUDIO_VIEWING_COPY.description, /after you write|must write|write to the salon to confirm/);
  assert.doesNotMatch(JSON.stringify(LIVE_STUDIO_VIEWING_EXPERIENCE), /after you write|must write|write to the salon to confirm/);
  assert.match(booking, /Any work, or several/);
  assert.match(booking, /getViewingAvailability/);
  assert.match(booking, /createBrowserArtApi/);
  assert.match(booking, /createViewingBooking/);
  assert.match(booking, /initialCustomer/);
  assert.match(booking, /VIEWING_MODES/);
  assert.match(lib, /artist_studio/);
  assert.match(lib, /in_person/);
  assert.match(lib, /curator_video/);
  assert.match(booking, /awaiting confirmation/);
  assert.match(booking, /customerTimezone/);
  assert.match(manage, /Join Google Meet/);
  assert.match(pdp, /Book a live viewing/);
  assert.match(pdp, /LIVE_STUDIO_VIEWING_ROUTE\}\?artwork=/);
  assert.match(lib, /VIEWING_MODES/);
});

test('contact email is used only when it is a genuine configured public address', () => {
  assert.equal(BLOCKED_PUBLIC_CONTACT_EMAILS.has('atelier@maisondart.example'), true);
  assert.equal(isGenuinePublicContactEmail('atelier@maisondart.example'), false);
  assert.equal(isGenuinePublicContactEmail('concierge@artnzuri.com'), false);
  assert.equal(isGenuinePublicContactEmail('salon@example.com'), false);
  assert.equal(isGenuinePublicContactEmail('hello@example.org'), false);
  assert.equal(isGenuinePublicContactEmail('not-an-email'), false);
  assert.equal(isGenuinePublicContactEmail(''), false);
  assert.equal(isGenuinePublicContactEmail(null), false);
  assert.equal(isGenuinePublicContactEmail('salon@artnzuri.com'), true);

  assert.equal(buildLiveStudioViewingMailtoHref('atelier@maisondart.example'), null);
  const mailto = buildLiveStudioViewingMailtoHref('salon@artnzuri.com');
  assert.match(mailto, /^mailto:salon@artnzuri.com\?subject=/);
  assert.match(mailto, /Private%20viewing%20request/);
  assert.doesNotMatch(mailto, /maisondart\.example/);
});

test('WhatsApp CTA is built only from the public enquiry snapshot', () => {
  assert.equal(isLiveStudioViewingWhatsappAvailable({ enabled: false, e164: '919876543210' }), false);
  assert.equal(isLiveStudioViewingWhatsappAvailable({ enabled: true }), false);
  assert.equal(isLiveStudioViewingWhatsappAvailable({ enabled: true, e164: 'not-a-number' }), false);
  assert.equal(isLiveStudioViewingWhatsappAvailable({ enabled: true, e164: '919876543210' }), true);

  const href = buildLiveStudioViewingWhatsappHref({ e164: '+91 98765 43210' });
  assert.match(href, new RegExp(`^${WHATSAPP_ME_HOST.replace('.', '\\.')}/919876543210\\?text=`));
  assert.match(decodeURIComponent(href), /I would like to request a private viewing of an artwork\./);
  assert.match(decodeURIComponent(href), /does not reserve slots or start video calls/);
  assert.doesNotMatch(href, /Untitled|Reference: $/);

  const withWork = buildLiveStudioViewingWhatsappHref({
    e164: '919876543210',
    artwork: { id: '8f3171f4-acbf-4024-a8d8-c7471b3644d5', title: 'Lotus Pond' },
    pageUrl: 'https://artnzuri.example/live-studio-viewing',
  });
  const message = decodeURIComponent(withWork.split('text=')[1]);
  assert.match(message, /Lotus Pond/);
  assert.match(message, /8f3171f4-acbf-4024-a8d8-c7471b3644d5/);
  assert.equal(viewingArtworkContext({ id: 'not-a-uuid', title: 'Lotus Pond' }), null);
  assert.equal(isLiveStudioViewingArtworkId('8f3171f4-acbf-4024-a8d8-c7471b3644d5'), true);
});

test('fallback applies when both public channels are missing', () => {
  assert.equal(hasLiveStudioViewingContactChannel({}), false);
  assert.equal(hasLiveStudioViewingContactChannel({
    enquiry: { enabled: false },
    contactEmail: 'atelier@maisondart.example',
  }), false);
  assert.equal(hasLiveStudioViewingContactChannel({
    enquiry: { enabled: true, e164: '919876543210' },
  }), true);
  assert.equal(hasLiveStudioViewingContactChannel({
    contactEmail: 'salon@artnzuri.com',
  }), true);

  const none = resolveLiveStudioViewingChannels({
    enquiry: { enabled: false },
    contactEmail: 'atelier@maisondart.example',
  });
  assert.equal(none.available, false);
  assert.equal(none.whatsappHref, null);
  assert.equal(none.mailtoHref, null);

  const page = read('app/(gallery)/live-studio-viewing/page.js');
  assert.match(page, /channels\.available/);
  assert.match(page, /data-testid="live-studio-viewing-fallback"/);
  assert.match(page, /data-testid="live-studio-viewing-actions"/);
  assert.match(page, /channels\.whatsappHref/);
  assert.match(page, /channels\.mailtoHref/);
  assert.equal(
    buildLiveStudioViewingRequestMessage().includes('Hello Art Nzuri'),
    true,
  );
});

test('booking client posts only viewing APIs and never embeds a video iframe', () => {
  const page = read('app/(gallery)/live-studio-viewing/page.js');
  const booking = read('components/live-studio-viewing-booking.js');
  const lib = read('lib/live-studio-viewing.js');
  assert.doesNotMatch(page, /issueCertificate|revokeCertificate/);
  assert.doesNotMatch(page, /\/api\/v1\/enquiry(?!\/whatsapp)/);
  assert.match(page, /loadWhatsappEnquiry/);
  assert.match(booking, /createBrowserArtApi/);
  assert.match(booking, /createViewingBooking/);
  assert.doesNotMatch(lib, /\/api\/v1\/certificates|fingerprintPayload|zoom\.us/);
  assert.doesNotMatch(page, /<video|iframe|daily\.co|meet\.google/);
  assert.doesNotMatch(booking, /<video|iframe|daily\.co/);
});

test('homepage publishes Live studio viewing from public availability, not contact channels', () => {
  assert.deepEqual(
    liveBuyWithConfidenceFeatures().map((item) => [item.id, item.href, item.cta]),
    publishedWithoutViewing,
  );
  assert.deepEqual(
    liveBuyWithConfidenceFeatures({ viewingRequestAvailable: true }).map((item) => [item.id, item.href, item.cta]),
    publishedWithViewing,
  );
  assert.equal(isLiveStudioViewingOffered(null), false);
  assert.equal(isLiveStudioViewingOffered([]), false);
  assert.equal(isLiveStudioViewingOffered([null, { error: 'unavailable' }]), false);
  assert.equal(viewingAvailabilityIndicatesOffered({ hoursConfigured: false, days: [{ slots: [{}] }] }), false);
  assert.equal(viewingAvailabilityIndicatesOffered({ hoursConfigured: true, days: [] }), true);
  assert.equal(isLiveStudioViewingOffered([
    { hoursConfigured: false, days: [] },
    { hoursConfigured: true, days: [] },
  ]), true);
  assert.equal(isLiveStudioViewingOffered([{ days: [{ date: '2027-03-08', slots: [{ startsAt: '2027-03-08T05:30:00.000Z' }] }] }]), true);
  assert.equal(hasLiveStudioViewingContactChannel({}), false);
  assert.equal(
    isLiveStudioViewingOffered([{ hoursConfigured: true }]),
    true,
    'missing WhatsApp or email must not hide a configured viewing service',
  );

  const live = BUY_WITH_CONFIDENCE_FEATURES.find((item) => item.id === LIVE_STUDIO_VIEWING_FEATURE_ID);
  assert.equal(live.href, LIVE_STUDIO_VIEWING_ROUTE);
  for (const feature of BUY_WITH_CONFIDENCE_FEATURES) {
    if (
      feature.id === 'signs-of-the-hand'
      || feature.id === 'authenticity-ledger'
      || feature.id === 'live-studio-viewing'
      || feature.id === 'original-or-print'
      || feature.id === 'commission-an-artist'
      || feature.id === 'art-dna'
    ) {
      continue;
    }
    assert.equal('href' in feature, false);
  }

  const data = read('lib/homepage-buy-with-confidence.js');
  const section = read('components/homepage-buy-with-confidence.js');
  const home = read('app/(gallery)/(salon)/page.js');
  const loaders = read('lib/gallery-entity-loaders.js');
  const gallery = read('components/homepage-gallery-technology.js');
  const styles = read('app/globals.css');
  assert.match(data, /href: LIVE_STUDIO_VIEWING_ROUTE/);
  assert.match(section, /liveBuyWithConfidenceFeatures\(\{/);
  assert.match(home, /loadLiveStudioViewingOffered/);
  assert.match(home, /viewingRequestAvailable=\{viewingRequestAvailable === true\}/);
  assert.doesNotMatch(home, /hasLiveStudioViewingContactChannel/);
  assert.doesNotMatch(home, /loadWhatsappEnquiry|loadSiteSettings/);
  assert.match(loaders, /export const loadLiveStudioViewingOffered = cache\(/);
  assert.match(loaders, /getViewingAvailability/);
  assert.doesNotMatch(loaders, /adminViewingAvailability|\/admin\/viewings/);
  assert.match(home, /HomepageGalleryTechnology/);
  assert.doesNotMatch(gallery, /live-studio-viewing|LIVE_STUDIO_VIEWING_ROUTE/);
  assert.match(styles, /\.home-confidence-grid\[data-count="4"\]/);
  assert.match(styles, /prefers-reduced-motion: reduce[\s\S]*\.viewing-fallback/);
});

test('admin viewing UI has no host management and keeps actions clickable', () => {
  const actions = read('components/admin-viewing-actions.js');
  const detail = read('app/admin/viewings/[id]/page.js');
  const availability = read('components/admin-viewing-availability.js');
  const availabilityPage = read('app/admin/viewings/availability/page.js');
  const shell = read('components/admin-shell.js');
  const styles = read('app/globals.css');
  const client = read('lib/api-client.js');

  assert.doesNotMatch(actions, /Change host|Assigned host|hostId|changeViewingHost/);
  assert.doesNotMatch(detail, /Host|adminViewingResources|resources=\{/);
  assert.match(detail, /AdminViewingActions booking=\{booking\} token=\{token\}/);
  assert.match(detail, /admin-viewing-detail/);
  assert.match(actions, /admin-viewing-actions/);
  assert.match(actions, /Approve and confirm/);
  assert.match(actions, /Retry calendar confirmation/);
  assert.match(actions, /Reject and release slot/);
  assert.match(actions, /rescheduleAdminViewingBooking/);
  assert.match(detail, /The booking stays confirmed/);

  assert.doesNotMatch(availability, /Add host|New host|per host|Assigned host|Change host/);
  assert.match(availability, /Connect salon Google Calendar/);
  assert.doesNotMatch(availabilityPage, /Hosts and hours|per host/);
  assert.match(availability, /replaceViewingAvailability/);
  assert.match(availability, /mode: schedule\.mode/);
  assert.match(availabilityPage, /does not assign hosts/);

  assert.match(shell, /admin-shell-header/);
  assert.match(shell, /admin-shell-content/);
  assert.match(styles, /\.admin-viewing-actions/);
  assert.match(styles, /\.admin-shell-content/);
  assert.match(styles, /pointer-events: auto/);
  assert.doesNotMatch(client, /changeViewingHost|createViewingResource|adminViewingResources/);
  assert.match(client, /adminViewingAvailability/);
});
