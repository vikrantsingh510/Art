import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  BUY_WITH_CONFIDENCE_FEATURES,
  liveBuyWithConfidenceFeatures,
} from '../lib/homepage-buy-with-confidence.js';
import {
  COMMISSION_FEATURE_ID,
  COMMISSION_ROUTE,
  artistsForArtform,
  commissionHomepageHref,
  isCommissionAvailable,
  validateCommissionForm,
} from '../lib/commission-an-artist.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(frontendRoot, '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

const validForm = {
  artformId: 'artform-1',
  artistId: 'artist-1',
  description: 'A lotus pond in indigo for a foyer.',
  size: 'medium',
  displayLocation: 'foyer',
  customerName: 'Asha Rao',
  customerEmail: 'asha@example.com',
  customerPhone: '+91 98765 43210',
};

test('commission helpers gate homepage visibility and validate required fields', () => {
  assert.equal(COMMISSION_ROUTE, '/commission-an-artist');
  assert.equal(isCommissionAvailable(null), false);
  assert.equal(isCommissionAvailable({ available: true, artists: [], artforms: [{ id: 'a' }] }), false);
  assert.equal(commissionHomepageHref({ available: false, artists: [{ id: '1' }], artforms: [{ id: 'a' }] }), null);
  assert.equal(
    commissionHomepageHref({ available: true, artists: [{ id: '1' }], artforms: [{ id: 'a' }] }),
    COMMISSION_ROUTE,
  );

  const empty = validateCommissionForm({});
  assert.ok(empty.artformId);
  assert.ok(empty.artistId);
  assert.ok(empty.description);
  assert.ok(empty.customerName);
  assert.ok(empty.customerEmail);
  assert.ok(empty.customerPhone);
  assert.deepEqual(validateCommissionForm(validForm), {});

  const matching = artistsForArtform([
    { id: 'keep', artformIds: ['af-1'] },
    { id: 'other', artformIds: ['af-2'] },
  ], 'af-1');
  assert.deepEqual(matching.map((item) => item.id), ['keep']);
  assert.deepEqual(artistsForArtform([{ id: 'none', artformIds: [] }], 'af-1'), []);
});

test('homepage Commission an Artist card uses the real route only when available', () => {
  const hidden = liveBuyWithConfidenceFeatures().find((item) => item.id === COMMISSION_FEATURE_ID);
  assert.equal(hidden, undefined);
  const shown = liveBuyWithConfidenceFeatures({ commissionAvailable: true }).find((item) => item.id === COMMISSION_FEATURE_ID);
  assert.equal(shown.href, COMMISSION_ROUTE);
  assert.equal(shown.cta, 'Start a commission');

  const staticFeature = BUY_WITH_CONFIDENCE_FEATURES.find((item) => item.id === COMMISSION_FEATURE_ID);
  assert.equal(staticFeature.href, COMMISSION_ROUTE);

  const home = read('app/(gallery)/(salon)/page.js');
  const confidence = read('lib/homepage-buy-with-confidence.js');
  const section = read('components/homepage-buy-with-confidence.js');
  assert.match(home, /loadCommissionAvailable/);
  assert.match(home, /commissionAvailable=\{commissionAvailable === true\}/);
  assert.match(section, /commissionAvailable/);
  assert.match(confidence, /COMMISSION_FEATURE_ID/);
  assert.doesNotMatch(home, /commissionAvailable=\{true\}/);
});

test('customer form, confirmation, empty states and duplicate-submit lock are wired', () => {
  const page = read('app/(gallery)/commission-an-artist/page.js');
  const form = read('components/commission-an-artist-form.js');
  const lib = read('lib/commission-an-artist.js');
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/commission-an-artist/page.js')), true);
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/commission-an-artist/loading.js')), true);
  assert.match(page, /data-testid="commission-page"/);
  assert.match(page, /canonicalFor\(COMMISSION_ROUTE\)/);
  assert.match(page, /commission-unavailable/);
  assert.match(form, /data-testid="commission-form"/);
  assert.match(form, /createCommissionRequest/);
  assert.match(form, /submitting/);
  assert.match(form, /Sending your brief/);
  assert.match(form, /commission-confirmation/);
  assert.match(form, /commission-empty-artists/);
  assert.match(form, /commission-empty-works/);
  assert.match(form, /validateCommissionForm/);
  assert.match(form, /createBrowserArtApi/);
  assert.doesNotMatch(form, /Help me write the brief|csPrice|indicative from/);
  assert.doesNotMatch(lib, /guaranteed|automatic order|artist dashboard/i);
});

test('admin and account commission surfaces stay off the public gallery nav', () => {
  const adminList = read('app/admin/commissions/page.js');
  const adminDetail = read('app/admin/commissions/[id]/page.js');
  const actions = read('components/admin-commission-actions.js');
  const account = read('app/(gallery)/account/commissions/page.js');
  const gallery = read('app/(gallery)/layout.js');
  const nav = read('lib/admin-nav.js');
  assert.match(adminList, /adminCommissions/);
  assert.match(adminDetail, /AdminCommissionActions/);
  assert.match(actions, /updateAdminCommission/);
  assert.match(actions, /adminNotes/);
  assert.match(account, /listMyCommissions/);
  assert.match(nav, /\/admin\/commissions/);
  assert.doesNotMatch(gallery, /\/admin\/commissions/);
  assert.doesNotMatch(adminDetail, /artist dashboard/i);
});

test('design-reference commission prototype remains untouched', () => {
  const prototype = fs.readFileSync(
    path.join(repoRoot, 'design-reference/art-nzuri/index.html'),
    'utf8',
  );
  assert.match(prototype, /function studio\(\)/);
  assert.match(prototype, /function csRender\(\)/);
  assert.match(prototype, /function csSide\(\)/);
  assert.match(prototype, /const CS=/);
});
