import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { desc, eq } from 'drizzle-orm';
import { client, db } from '../src/config/database.js';
import { APP_SETTING_HOMEPAGE_HERO, auditLogs } from '../src/db/schema/index.js';
import {
  HOMEPAGE_HERO_ALT_MAX_LENGTH,
  HOMEPAGE_HERO_DEFAULT_ALT,
  HOMEPAGE_HERO_LEGACY_SLIDE_ID,
  HOMEPAGE_HERO_MAX_SLIDES,
  HOMEPAGE_HERO_SEED,
  assertHomepageHeroStoragePath,
  homepageHeroStoragePath,
  isHomepageHeroCtaHref,
  isHomepageHeroStoragePath,
  normalizeHomepageHeroAltText,
  normalizeHomepageHeroDocument,
  normalizeHomepageHeroStoragePath,
  toHomepageHeroSnapshot,
  toPublicHomepageHero,
} from '../src/lib/homepage-hero.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import { ApiError } from '../src/utils/ApiError.js';
import { homepageHeroSettingsBody } from '../src/validators/settings.validators.js';
import { api, stopTestServer } from './helpers/http.js';

const customerId = '11111111-1111-4111-8111-111111111111';
const adminId = '22222222-2222-4222-8222-222222222222';
const heroId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const heroIdB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const slideIdA = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const slideIdB = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const validPath = `settings/homepage/hero-${heroId}.webp`;
const validPathB = `settings/homepage/hero-${heroIdB}.jpg`;
const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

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

function assertHeroCompatibilityShape(data) {
  const keys = Object.keys(data).sort();
  assert.ok(keys.includes('altText'));
  assert.ok(keys.includes('storagePath'));
  assert.ok(keys.includes('updatedAt'));
  assert.ok(keys.includes('slides'));
  assert.deepEqual(keys, ['altText', 'slides', 'storagePath', 'updatedAt']);
  assert.equal('updatedBy' in data, false);
  assert.equal('updated_by' in data, false);
  assert.equal('value' in data, false);
  assert.equal('key' in data, false);
  assert.equal('actorUserId' in data, false);
}

function assertPublicHeroShape(data) {
  assertHeroCompatibilityShape(data);
  assert.ok(Array.isArray(data.slides));
  for (const slide of data.slides) {
    assert.equal('enabled' in slide, false);
    assert.ok(slide.id);
    assert.ok(slide.heading);
    assert.ok(slide.ctaHref);
  }
}

async function heroReady() {
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    return false;
  }
  const response = await api('/api/v1/homepage/hero');
  return response.status === 200;
}

function enabledSlide(overrides = {}) {
  return {
    id: slideIdA,
    enabled: true,
    storagePath: validPath,
    altText: 'Salon interior',
    kicker: HOMEPAGE_HERO_SEED.kicker,
    heading: HOMEPAGE_HERO_SEED.heading,
    description: HOMEPAGE_HERO_SEED.description,
    ctaLabel: HOMEPAGE_HERO_SEED.ctaLabel,
    ctaHref: '/explore',
    ctaSecondaryLabel: HOMEPAGE_HERO_SEED.ctaSecondaryLabel,
    ctaSecondaryHref: '/about',
    ...overrides,
  };
}

afterEach(() => {
  resetAuthDependencies();
});

after(async () => {
  await stopTestServer();
});

test('homepage hero reuses app_settings without a new migration or table', () => {
  const migrationsDir = path.join(backendRoot, 'src/db/migrations');
  assert.equal(fs.existsSync(path.join(migrationsDir, '0011_app_settings.sql')), true);
  assert.equal(fs.existsSync(path.join(migrationsDir, '0014_homepage_hero.sql')), false);

  const schema = fs.readFileSync(path.join(backendRoot, 'src/db/schema/app-settings.schema.js'), 'utf8');
  assert.match(schema, /APP_SETTING_HOMEPAGE_HERO = 'homepage_hero'/);
  assert.match(schema, /APP_SETTING_WHATSAPP_ENQUIRY = 'whatsapp_enquiry'/);
  assert.equal(APP_SETTING_HOMEPAGE_HERO, 'homepage_hero');

  const service = fs.readFileSync(path.join(backendRoot, 'src/services/settings.service.js'), 'utf8');
  assert.doesNotMatch(service, /SUPABASE_SERVICE_ROLE_KEY|service_role|serviceRole/);
});

test('hero path helper stores under settings/homepage/hero-{id}.{ext}', () => {
  assert.equal(
    homepageHeroStoragePath('salon.PNG', heroId),
    `settings/homepage/hero-${heroId}.png`,
  );
  assert.equal(
    homepageHeroStoragePath('salon.JPEG', heroId),
    `settings/homepage/hero-${heroId}.jpeg`,
  );
  assert.equal(
    homepageHeroStoragePath('salon.webp', heroId),
    validPath,
  );
  assert.equal(isHomepageHeroStoragePath(validPath), true);
  assert.equal(isHomepageHeroStoragePath(validPathB), true);
  assert.equal(normalizeHomepageHeroStoragePath(` ${validPath} `), validPath);
});

test('hero path helper rejects arbitrary URLs, traversal and unsupported extensions', () => {
  const rejected = [
    'https://evil.example/hero.webp',
    'http://cdn.example/settings/homepage/hero.webp',
    `settings/homepage/../hero-${heroId}.webp`,
    `settings/homepage/hero-${heroId}.webp/../../secret`,
    `settings/homepage/hero-${heroId}.gif`,
    `settings/homepage/hero-${heroId}.avif`,
    'settings/homepage/hero.webp',
    `settings/homepage/hero-not-a-uuid.webp`,
    `artworks/${heroId}/primary.webp`,
    `/${validPath}`,
    `settings\\homepage\\hero-${heroId}.webp`,
    '',
    null,
  ];

  for (const value of rejected) {
    assert.equal(isHomepageHeroStoragePath(value), false, String(value));
    assert.throws(
      () => assertHomepageHeroStoragePath(value),
      (error) => error instanceof ApiError && error.statusCode === 400,
    );
  }
});

test('hero alt text is plain text up to 160 characters', () => {
  assert.equal(normalizeHomepageHeroAltText('  Salon interior  '), 'Salon interior');
  assert.equal(normalizeHomepageHeroAltText(''), null);
  assert.equal(normalizeHomepageHeroAltText(null), null);
  assert.equal(normalizeHomepageHeroAltText('x'.repeat(HOMEPAGE_HERO_ALT_MAX_LENGTH)).length, 160);
  assert.throws(
    () => normalizeHomepageHeroAltText('x'.repeat(HOMEPAGE_HERO_ALT_MAX_LENGTH + 1)),
    (error) => error instanceof ApiError && error.statusCode === 400,
  );
  assert.throws(
    () => normalizeHomepageHeroAltText('<script>x</script>'),
    (error) => error instanceof ApiError && error.statusCode === 400,
  );
});

test('hero CTA allowlist accepts live storefront routes and rejects unsafe destinations', () => {
  assert.equal(isHomepageHeroCtaHref('/explore'), true);
  assert.equal(isHomepageHeroCtaHref('/explore?categoryId=abc'), true);
  assert.equal(isHomepageHeroCtaHref('/about'), true);
  assert.equal(isHomepageHeroCtaHref('/artists'), true);
  assert.equal(isHomepageHeroCtaHref('/artists/meera-joshi'), true);
  assert.equal(isHomepageHeroCtaHref('/journal/provenance-notes'), true);
  assert.equal(isHomepageHeroCtaHref('/contact'), true);
  assert.equal(isHomepageHeroCtaHref('/collections'), true);
  assert.equal(isHomepageHeroCtaHref(`/artwork/${heroId}`), true);
  assert.equal(isHomepageHeroCtaHref(`/collections/${heroId}`), true);

  const rejected = [
    'javascript:alert(1)',
    'https://evil.example',
    '//evil.example',
    '/advisory',
    '/handmade',
    '/explore#shop',
    '/artists/Meera Joshi',
    '/artists/../admin',
    '/artwork/not-a-uuid',
    'explore',
    '',
    null,
  ];
  for (const value of rejected) {
    assert.equal(isHomepageHeroCtaHref(value), false, String(value));
  }
});

test('missing hero settings snapshot exposes only public fields', () => {
  assert.deepEqual(toHomepageHeroSnapshot(null), {
    storagePath: null,
    altText: null,
    slides: [],
    updatedAt: null,
  });
  assertHeroCompatibilityShape(toHomepageHeroSnapshot(null));
  assertPublicHeroShape(toPublicHomepageHero(null));
  assertPublicHeroShape(toPublicHomepageHero({
    value: {
      storagePath: validPath,
      altText: 'Salon',
      updatedBy: 'secret',
      internal: true,
    },
    updatedBy: 'should-not-leak',
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  }));
  const invalid = toHomepageHeroSnapshot({
    value: { storagePath: 'https://evil.example/x.webp', altText: '<b>x</b>' },
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  });
  assert.equal(invalid.storagePath, null);
  assert.equal(invalid.altText, null);
  assert.equal(invalid.slides.length, 1);
  assert.equal(invalid.slides[0].heading, HOMEPAGE_HERO_SEED.heading);
});

test('legacy single-image JSON dual-reads as one enabled slide with seed copy', () => {
  const publicHero = toPublicHomepageHero({
    value: { storagePath: validPath, altText: 'Maison salon' },
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  });
  assert.equal(publicHero.storagePath, validPath);
  assert.equal(publicHero.altText, 'Maison salon');
  assert.equal(publicHero.slides.length, 1);
  assert.equal(publicHero.slides[0].id, HOMEPAGE_HERO_LEGACY_SLIDE_ID);
  assert.equal(publicHero.slides[0].heading, HOMEPAGE_HERO_SEED.heading);
  assert.equal(publicHero.slides[0].ctaHref, '/explore');
  assert.equal(publicHero.slides[0].ctaSecondaryHref, '/about');
  assert.equal('enabled' in publicHero.slides[0], false);
});

test('new slides JSON is dual-written to legacy aliases and preserves order', () => {
  const document = normalizeHomepageHeroDocument({
    slides: [
      enabledSlide({
        id: slideIdB,
        storagePath: validPathB,
        altText: 'Second',
        heading: 'Lotus pond',
        ctaHref: '/journal',
      }),
      enabledSlide({
        id: slideIdA,
        storagePath: validPath,
        altText: 'First published alias source',
        heading: 'Gold leaf',
      }),
    ],
  });
  assert.equal(document.storagePath, validPathB);
  assert.equal(document.altText, 'Second');
  assert.equal(document.slides[0].heading, 'Lotus pond');
  assert.equal(document.slides[1].heading, 'Gold leaf');
});

test('disabled slides are omitted publicly and aliases follow the first enabled slide', () => {
  const publicHero = toPublicHomepageHero({
    value: {
      storagePath: validPath,
      altText: 'Should be replaced',
      slides: [
        enabledSlide({
          enabled: false,
          heading: 'Hidden draft',
          altText: 'Draft alt',
        }),
        enabledSlide({
          id: slideIdB,
          storagePath: validPathB,
          altText: 'Visible salon',
          heading: 'Visible heading',
          ctaHref: '/about',
        }),
      ],
    },
  });
  assert.equal(publicHero.slides.length, 1);
  assert.equal(publicHero.slides[0].heading, 'Visible heading');
  assert.equal(publicHero.storagePath, validPathB);
  assert.equal(publicHero.altText, 'Visible salon');
});

test('no enabled slides returns the fallback seed copy', () => {
  const publicHero = toPublicHomepageHero({
    value: {
      storagePath: null,
      altText: null,
      slides: [enabledSlide({ enabled: false, heading: 'Draft only' })],
    },
  });
  assert.equal(publicHero.storagePath, null);
  assert.equal(publicHero.altText, HOMEPAGE_HERO_DEFAULT_ALT);
  assert.equal(publicHero.slides.length, 1);
  assert.equal(publicHero.slides[0].heading, HOMEPAGE_HERO_SEED.heading);
  assert.equal(publicHero.slides[0].ctaHref, '/explore');
});

test('slide validation rejects more than four slides, duplicate ids and unsafe CTAs', () => {
  assert.throws(
    () => normalizeHomepageHeroDocument({
      slides: [
        enabledSlide({ id: slideIdA }),
        enabledSlide({ id: slideIdB }),
        enabledSlide({ id: heroId }),
        enabledSlide({ id: heroIdB }),
        enabledSlide({ id: adminId }),
      ],
    }),
    (error) => error instanceof ApiError && error.statusCode === 400,
  );
  assert.throws(
    () => normalizeHomepageHeroDocument({
      slides: [
        enabledSlide({ id: slideIdA }),
        enabledSlide({ id: slideIdA, heading: 'Clone' }),
      ],
    }),
    (error) => error instanceof ApiError && error.statusCode === 400 && /unique/i.test(error.message),
  );
  assert.throws(
    () => normalizeHomepageHeroDocument({
      slides: [enabledSlide({ ctaHref: 'javascript:alert(1)' })],
    }),
    (error) => error instanceof ApiError && error.statusCode === 400,
  );
  assert.throws(
    () => normalizeHomepageHeroDocument({
      slides: [enabledSlide({ heading: '' })],
    }),
    (error) => error instanceof ApiError && error.statusCode === 400,
  );
  const draft = normalizeHomepageHeroDocument({
    slides: [enabledSlide({ enabled: false, heading: '', ctaLabel: '', ctaHref: '' })],
  });
  assert.equal(draft.slides[0].enabled, false);
  assert.equal(draft.slides[0].heading, null);
});

test('homepage hero validator accepts null path, slides, and rejects overlong alt text', () => {
  assert.equal(homepageHeroSettingsBody.safeParse({ storagePath: validPath, altText: 'Salon' }).success, true);
  assert.equal(homepageHeroSettingsBody.safeParse({ storagePath: null }).success, true);
  assert.equal(homepageHeroSettingsBody.safeParse({ slides: [] }).success, true);
  assert.equal(homepageHeroSettingsBody.safeParse({}).success, false);
  assert.equal(
    homepageHeroSettingsBody.safeParse({
      storagePath: validPath,
      altText: 'x'.repeat(HOMEPAGE_HERO_ALT_MAX_LENGTH + 1),
    }).success,
    false,
  );
  assert.equal(
    homepageHeroSettingsBody.safeParse({
      slides: Array.from({ length: HOMEPAGE_HERO_MAX_SLIDES + 1 }, (_, index) => enabledSlide({
        id: `e0000000-0000-4000-8000-00000000000${index}`,
      })),
    }).success,
    false,
  );
});

test('public homepage hero is unauthenticated', async () => {
  const response = await api('/api/v1/homepage/hero');
  assert.notEqual(response.status, 401);
  assert.notEqual(response.status, 403);
  if (response.status !== 200) {
    return;
  }
  assert.equal(response.json.success, true);
  assertPublicHeroShape(response.json.data);
});

test('customers cannot read or write admin homepage hero settings', async () => {
  mockIdentity();
  const readResponse = await api('/api/v1/admin/settings/homepage-hero', {
    headers: { Authorization: 'Bearer customer-token' },
  });
  assert.equal(readResponse.status, 403);

  const writeResponse = await api('/api/v1/admin/settings/homepage-hero', {
    method: 'PUT',
    headers: { Authorization: 'Bearer customer-token' },
    body: { storagePath: validPath, altText: 'Salon' },
  });
  assert.equal(writeResponse.status, 403);
});

test('unauthenticated callers cannot read or write admin homepage hero settings', async () => {
  const readResponse = await api('/api/v1/admin/settings/homepage-hero');
  assert.equal(readResponse.status, 401);

  const writeResponse = await api('/api/v1/admin/settings/homepage-hero', {
    method: 'PUT',
    body: { storagePath: validPath, altText: 'Salon' },
  });
  assert.equal(writeResponse.status, 401);
});

test('admin homepage hero validates, upserts, hides metadata publicly and audits', async (t) => {
  if (!await heroReady()) {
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
  const previous = await api('/api/v1/admin/settings/homepage-hero', {
    headers: { Authorization: 'Bearer admin-token' },
  });
  assert.equal(previous.status, 200);
  assertHeroCompatibilityShape(previous.json.data);

  try {
    const missingCleared = await api('/api/v1/admin/settings/homepage-hero', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: { storagePath: null, altText: null },
    });
    assert.equal(missingCleared.status, 200);
    assert.equal(missingCleared.json.data.storagePath, null);
    assert.equal(missingCleared.json.data.altText, null);
    assertHeroCompatibilityShape(missingCleared.json.data);

    const publicMissing = await api('/api/v1/homepage/hero');
    assert.equal(publicMissing.status, 200);
    assert.equal(publicMissing.json.data.storagePath, null);
    assert.equal(publicMissing.json.data.altText, HOMEPAGE_HERO_DEFAULT_ALT);
    assert.equal(publicMissing.json.data.slides[0].heading, HOMEPAGE_HERO_SEED.heading);
    assertPublicHeroShape(publicMissing.json.data);
    assert.equal(JSON.stringify(publicMissing.json.data).includes('updatedBy'), false);
    assert.equal(JSON.stringify(publicMissing.json.data).includes(foundAdmin.user_id), false);

    const invalidUrl = await api('/api/v1/admin/settings/homepage-hero', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: { storagePath: 'https://evil.example/hero.webp', altText: 'Salon' },
    });
    assert.equal(invalidUrl.status, 400);

    const traversal = await api('/api/v1/admin/settings/homepage-hero', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: { storagePath: `settings/homepage/../hero-${heroId}.webp`, altText: 'Salon' },
    });
    assert.equal(traversal.status, 400);

    const missingId = await api('/api/v1/admin/settings/homepage-hero', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: { storagePath: 'settings/homepage/hero.webp', altText: 'Salon' },
    });
    assert.equal(missingId.status, 400);

    const unsupportedExt = await api('/api/v1/admin/settings/homepage-hero', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: { storagePath: `settings/homepage/hero-${heroId}.gif`, altText: 'Salon' },
    });
    assert.equal(unsupportedExt.status, 400);

    const htmlAlt = await api('/api/v1/admin/settings/homepage-hero', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: { storagePath: validPath, altText: '<script>x</script>' },
    });
    assert.equal(htmlAlt.status, 400);

    const longAlt = await api('/api/v1/admin/settings/homepage-hero', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: { storagePath: validPath, altText: 'x'.repeat(HOMEPAGE_HERO_ALT_MAX_LENGTH + 1) },
    });
    assert.equal(longAlt.status, 400);

    const unsafeCta = await api('/api/v1/admin/settings/homepage-hero', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: { slides: [enabledSlide({ ctaHref: '/advisory' })] },
    });
    assert.equal(unsafeCta.status, 400);

    const created = await api('/api/v1/admin/settings/homepage-hero', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: { storagePath: validPath, altText: '  Maison salon  ' },
    });
    assert.equal(created.status, 200);
    assert.equal(created.json.data.storagePath, validPath);
    assert.equal(created.json.data.altText, 'Maison salon');
    assert.ok(created.json.data.updatedAt);
    assertHeroCompatibilityShape(created.json.data);

    const publicCreated = await api('/api/v1/homepage/hero');
    assert.equal(publicCreated.status, 200);
    assert.equal(publicCreated.json.data.storagePath, validPath);
    assert.equal(publicCreated.json.data.altText, 'Maison salon');
    assert.equal(publicCreated.json.data.slides[0].heading, HOMEPAGE_HERO_SEED.heading);
    assert.ok(publicCreated.json.data.updatedAt);
    assertPublicHeroShape(publicCreated.json.data);
    assert.equal(JSON.stringify(publicCreated.json.data).includes('updatedBy'), false);
    assert.equal(JSON.stringify(publicCreated.json.data).includes(foundAdmin.user_id), false);

    const upserted = await api('/api/v1/admin/settings/homepage-hero', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: { storagePath: validPathB, altText: 'Replaced salon' },
    });
    assert.equal(upserted.status, 200);
    assert.equal(upserted.json.data.storagePath, validPathB);
    assert.equal(upserted.json.data.altText, 'Replaced salon');

    const publicUpserted = await api('/api/v1/homepage/hero');
    assert.equal(publicUpserted.status, 200);
    assert.equal(publicUpserted.json.data.storagePath, validPathB);
    assert.equal(publicUpserted.json.data.altText, 'Replaced salon');

    const withSlides = await api('/api/v1/admin/settings/homepage-hero', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        slides: [
          enabledSlide({
            enabled: false,
            heading: 'Draft slide',
            altText: 'Draft',
          }),
          enabledSlide({
            id: slideIdB,
            storagePath: validPathB,
            altText: 'Published slide',
            heading: 'Visible carousel slide',
            ctaHref: '/about',
            ctaSecondaryLabel: null,
            ctaSecondaryHref: null,
          }),
        ],
      },
    });
    assert.equal(withSlides.status, 200);
    assert.equal(withSlides.json.data.slides.length, 2);
    assert.equal(withSlides.json.data.storagePath, validPathB);
    assert.equal(withSlides.json.data.altText, 'Published slide');

    const publicSlides = await api('/api/v1/homepage/hero');
    assert.equal(publicSlides.status, 200);
    assert.equal(publicSlides.json.data.slides.length, 1);
    assert.equal(publicSlides.json.data.slides[0].heading, 'Visible carousel slide');
    assert.equal(publicSlides.json.data.storagePath, validPathB);
    assert.equal(JSON.stringify(publicSlides.json.data).includes('Draft slide'), false);

    const [last] = await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.action, 'settings.homepage_hero.update'))
      .orderBy(desc(auditLogs.createdAt))
      .limit(1);
    assert.ok(last);
    assert.equal(last.entityType, 'app_settings');
    assert.equal(last.entityId, null);
    assert.equal(last.metadata?.key, APP_SETTING_HOMEPAGE_HERO);
    assert.equal(last.metadata?.storagePath, validPathB);
    assert.equal(last.metadata?.slideCount, 2);
  } finally {
    const previousBody = previous.json.data.slides?.length
      ? {
        storagePath: previous.json.data.storagePath,
        altText: previous.json.data.altText,
        slides: previous.json.data.slides,
      }
      : {
        storagePath: previous.json.data.storagePath,
        altText: previous.json.data.altText,
      };
    await api('/api/v1/admin/settings/homepage-hero', {
      method: 'PUT',
      headers: { Authorization: 'Bearer admin-token' },
      body: previousBody,
    });
  }
});
