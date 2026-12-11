import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { EMPTY_SITE_SETTINGS, featuredArtworkForImage, resolveSiteSettings } from '../lib/site-settings.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('resolveSiteSettings omits empty, invalid and secret fields', () => {
  assert.deepEqual(resolveSiteSettings(null).announcements, []);
  assert.equal(resolveSiteSettings(undefined).contactEmail, null);
  assert.deepEqual(resolveSiteSettings({ social: { instagram: 'not-https' } }).social, {});
  const resolved = resolveSiteSettings({
    announcements: ['  Original handmade works  ', ''],
    contactEmail: 'salon@example.com',
    social: { instagram: 'https://www.instagram.com/artnzuri.salon' },
    featuredArtwork: { id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', title: 'Lotus' },
  });
  assert.deepEqual(resolved.announcements, ['Original handmade works']);
  assert.equal(resolved.contactEmail, 'salon@example.com');
  assert.equal(resolved.social.instagram, 'https://www.instagram.com/artnzuri.salon');
  assert.equal(resolved.featuredArtwork.title, 'Lotus');
  assert.equal('updatedBy' in resolved, false);
  assert.equal(EMPTY_SITE_SETTINGS.featuredArtwork, null);
  assert.equal(featuredArtworkForImage(null), null);
  assert.equal(featuredArtworkForImage({ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }).id, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
});

test('admin site settings page is protected and saves through the real API', () => {
  const page = read('app/admin/settings/page.js');
  const form = read('components/site-settings-form.js');
  const client = read('lib/api-client.js');
  const layout = read('app/admin/layout.js');

  assert.match(page, /requireAdmin/);
  assert.match(page, /adminSiteSettings/);
  assert.match(page, /SiteSettingsForm/);
  assert.match(page, /adminArtworks/);
  assert.match(page, /status: 'published'/);
  assert.match(layout, /requireAdmin/);
  assert.match(form, /updateAdminSiteSettings/);
  assert.match(form, /announcements/);
  assert.match(form, /contactEmail/);
  assert.match(form, /contactPhone/);
  assert.match(form, /studioCity/);
  assert.match(form, /studioAddress/);
  assert.match(form, /hours/);
  assert.match(form, /featuredArtworkId/);
  assert.match(form, /rakingLightHomepageVisible/);
  assert.match(form, /showToast/);
  assert.match(form, /Site settings could not be saved/);
  assert.doesNotMatch(form, /concierge@artnzuri\.com|98100 00000/);
  assert.match(client, /getSiteSettings/);
  assert.match(client, /adminSiteSettings/);
  assert.match(client, /updateAdminSiteSettings/);
});

test('public site settings API is consumed once per request by the gallery layout', () => {
  const layout = read('app/(gallery)/layout.js');
  const loaders = read('lib/gallery-entity-loaders.js');
  const mega = read('components/desktop-mega-nav.js');
  assert.match(layout, /loadSiteSettings/);
  assert.match(layout, /settings\.announcements/);
  assert.match(layout, /settings\.featuredArtwork/);
  assert.match(loaders, /export const loadSiteSettings = cache\(/);
  assert.match(mega, /featuredArtworkForImage/);
  assert.doesNotMatch(mega, /pichwai-2|sample-id/);
});

test('commerce toasts fire only after cart and wishlist API results', () => {
  const actions = read('components/collection-actions.js');
  assert.match(actions, /showToast\(\{ type: 'success'/);
  assert.match(actions, /showToast\(\{ type: 'error'/);
  assert.match(actions, /addCartItem/);
  assert.match(actions, /addWishlistItem/);
});
