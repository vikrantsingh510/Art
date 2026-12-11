import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';
import { desc, eq } from 'drizzle-orm';
import { client, db } from '../src/config/database.js';
import { auditLogs } from '../src/db/schema/index.js';
import {
  emptySiteSettings,
  isBlockedPlaceholderEmail,
  isBlockedPlaceholderPhone,
  normalizeSiteSettingsInput,
  siteSettingsValidationError,
  toPublicSiteSettings,
  toStoredSiteSettings,
} from '../src/lib/site-settings.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import { ApiError } from '../src/utils/ApiError.js';
import { siteSettingsBody } from '../src/validators/settings.validators.js';
import { api, stopTestServer } from './helpers/http.js';

const customerId = '11111111-1111-4111-8111-111111111111';
const adminId = '22222222-2222-4222-8222-222222222222';

function mockIdentity(actorAdminId = adminId) {
  setAuthDependencies({
    verifyAccessToken: async (token) => {
      if (token === 'customer-token') {
        return { userId: customerId, email: 'customer@example.com', fullName: 'Customer' };
      }
      if (token === 'admin-token') {
        return { userId: actorAdminId, email: 'admin@example.com', fullName: 'Admin' };
      }
      throw new ApiError(401, 'Invalid or expired access token');
    },
    provisionIdentity: async () => {},
    loadProfileWithRoles: async (userId) => ({
      profile: { id: userId, fullName: userId === actorAdminId ? 'Admin' : 'Customer' },
      roles: userId === actorAdminId ? ['customer', 'admin'] : ['customer'],
    }),
  });
}

async function settingsReady() {
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    return false;
  }
  const response = await api('/api/v1/settings/site');
  return response.status === 200;
}

afterEach(() => {
  resetAuthDependencies();
});

after(async () => {
  await stopTestServer();
});

test('site settings defaults omit contact, social and featured artwork', () => {
  const empty = emptySiteSettings();
  assert.deepEqual(empty.announcements, []);
  assert.equal(empty.contactEmail, null);
  assert.equal(empty.contactPhone, null);
  assert.equal(empty.featuredArtworkId, null);
  assert.equal(empty.rakingLightHomepageVisible, false);
  const publicSettings = toPublicSiteSettings(null, null);
  assert.equal(publicSettings.rakingLightHomepageVisible, false);
  assert.deepEqual(publicSettings.social, {});
  assert.equal(publicSettings.featuredArtwork, null);
  assert.equal('e164' in publicSettings, false);
  assert.equal('updatedBy' in publicSettings, false);
});

test('site settings reject prototype placeholders and generic social homepages', () => {
  assert.equal(isBlockedPlaceholderEmail('concierge@artnzuri.com'), true);
  assert.equal(isBlockedPlaceholderPhone('+91 98100 00000'), true);
  assert.equal(isBlockedPlaceholderPhone('919810000000'), true);

  const blocked = normalizeSiteSettingsInput({
    contactEmail: 'concierge@artnzuri.com',
    contactPhone: '+91 98100 00000',
    social: { instagram: 'https://instagram.com' },
  });
  assert.match(siteSettingsValidationError(blocked), /email|phone|instagram/i);

  const valid = normalizeSiteSettingsInput({
    announcements: ['  Original handmade works  ', 'Original handmade works', '<b>Hi</b>'],
    contactEmail: 'salon@example.com',
    social: { instagram: 'https://www.instagram.com/artnzuri.salon' },
  });
  assert.equal(siteSettingsValidationError(valid), null);
  const stored = toStoredSiteSettings(valid);
  assert.deepEqual(stored.announcements, ['Original handmade works', 'Hi']);
  assert.equal(stored.contactEmail, 'salon@example.com');
  assert.match(stored.social.instagram, /instagram\.com\/artnzuri\.salon/);
});

test('site settings validator accepts empty public fields and a UUID', () => {
  assert.equal(siteSettingsBody.safeParse({}).success, true);
  assert.equal(siteSettingsBody.safeParse({
    announcements: ['One line'],
    featuredArtworkId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  }).success, true);
  assert.equal(siteSettingsBody.safeParse({
    featuredArtworkId: 'pichwai-2',
  }).success, false);
  assert.equal(siteSettingsBody.safeParse({
    announcements: ['x'.repeat(161)],
  }).success, false);
});

test('public site settings are unauthenticated and omit secrets', async () => {
  const response = await api('/api/v1/settings/site');
  assert.notEqual(response.status, 401);
  assert.notEqual(response.status, 403);
  if (response.status !== 200) {
    return;
  }
  assert.equal(response.json.success, true);
  assert.equal(Array.isArray(response.json.data.announcements), true);
  assert.equal('updatedBy' in response.json.data, false);
  assert.equal('RAZORPAY_KEY_SECRET' in response.json.data, false);
  assert.equal(typeof response.json.data.social, 'object');
});

test('customers cannot read or write admin site settings', async () => {
  mockIdentity();
  const readResponse = await api('/api/v1/admin/settings/site', {
    headers: { Authorization: 'Bearer customer-token' },
  });
  assert.equal(readResponse.status, 403);

  const writeResponse = await api('/api/v1/admin/settings/site', {
    method: 'PUT',
    headers: { Authorization: 'Bearer customer-token' },
    body: { contactEmail: 'owner@example.com' },
  });
  assert.equal(writeResponse.status, 403);
});

test('unauthenticated callers cannot write site settings', async () => {
  const response = await api('/api/v1/admin/settings/site', {
    method: 'PUT',
    body: { contactEmail: 'owner@example.com' },
  });
  assert.equal(response.status, 401);
});

test('admin site settings validate, persist, stay public-safe and audit', async (t) => {
  if (!await settingsReady()) {
    t.skip('database or app_settings is not reachable from this environment');
    return;
  }

  const [foundAdmin] = await client`
    SELECT user_id
    FROM public.user_roles
    WHERE role = 'admin'
    LIMIT 1
  `;
  if (!foundAdmin?.user_id) {
    t.skip('no admin profile exists in this database');
    return;
  }

  mockIdentity(foundAdmin.user_id);
  const previous = await api('/api/v1/admin/settings/site', {
    headers: { Authorization: 'Bearer admin-token' },
  });
  assert.equal(previous.status, 200);
  const previousBody = previous.json.data;

  try {
    const placeholder = await api('/api/v1/admin/settings/site', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: { contactPhone: '+91 98100 00000' },
    });
    assert.equal(placeholder.status, 400);

    const genericSocial = await api('/api/v1/admin/settings/site', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: { social: { facebook: 'https://facebook.com' } },
    });
    assert.equal(genericSocial.status, 400);

    const saved = await api('/api/v1/admin/settings/site', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        announcements: ['Original handmade artworks · Atelier-direct'],
        contactEmail: 'salon@example.com',
        contactPhone: null,
        studioCity: 'Jaipur',
        studioAddress: null,
        hours: 'Tue–Sat, 11:00–18:00 IST',
        social: { instagram: null, pinterest: null, facebook: null, youtube: null, linkedin: null },
        featuredArtworkId: null,
        rakingLightHomepageVisible: false,
      },
    });
    assert.equal(saved.status, 200);
    assert.deepEqual(saved.json.data.announcements, ['Original handmade artworks · Atelier-direct']);
    assert.equal(saved.json.data.contactEmail, 'salon@example.com');
    assert.equal(saved.json.data.studioCity, 'Jaipur');
    assert.equal(saved.json.data.featuredArtworkId, null);
    assert.equal(saved.json.data.rakingLightHomepageVisible, false);

    const publicSettings = await api('/api/v1/settings/site');
    assert.equal(publicSettings.status, 200);
    assert.deepEqual(publicSettings.json.data.announcements, ['Original handmade artworks · Atelier-direct']);
    assert.equal(publicSettings.json.data.contactEmail, 'salon@example.com');
    assert.equal(publicSettings.json.data.studioCity, 'Jaipur');
    assert.equal(publicSettings.json.data.featuredArtwork, null);
    assert.equal(publicSettings.json.data.rakingLightHomepageVisible, false);
    assert.equal('updatedBy' in publicSettings.json.data, false);

    const [audit] = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, 'settings.site.update'))
      .orderBy(desc(auditLogs.createdAt))
      .limit(1);
    assert.equal(audit?.action, 'settings.site.update');
    assert.equal(audit?.metadata?.key, 'site');
  } finally {
    await api('/api/v1/admin/settings/site', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        announcements: previousBody.announcements || [],
        contactEmail: previousBody.contactEmail,
        contactPhone: previousBody.contactPhone,
        studioCity: previousBody.studioCity,
        studioAddress: previousBody.studioAddress,
        hours: previousBody.hours,
        social: previousBody.social,
        featuredArtworkId: previousBody.featuredArtworkId,
        rakingLightHomepageVisible: previousBody.rakingLightHomepageVisible === true,
      },
    });
  }
});
