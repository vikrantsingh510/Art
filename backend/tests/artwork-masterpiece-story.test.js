import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'url';
import {
  MASTERPIECE_STORY_MAX_STEPS,
  MASTERPIECE_STORY_MIN_REGION,
  assertMasterpieceRegion,
  emptyMasterpieceStory,
  isMasterpieceStoryPubliclyAvailable,
  mapAdminMasterpieceStory,
  mapPublicMasterpieceStory,
  masterpiecePublishErrors,
  masterpieceRegionError,
} from '../src/lib/artwork-masterpiece-story.js';
import { artworkListQuery } from '../src/validators/artwork.validators.js';
import {
  masterpieceStoryPutBody,
  masterpieceStoryStepBody,
} from '../src/validators/artwork-masterpiece-story.validators.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import { resetStorageConstraintsDependencies, setStorageConstraintsDependencies } from '../src/services/storage-constraints.service.js';
import { client } from '../src/config/database.js';
import { ApiError } from '../src/utils/ApiError.js';
import { api, stopTestServer } from './helpers/http.js';
import {
  LOTUS_IN_MOONLIGHT_ARTWORK_ID,
  LOTUS_IN_MOONLIGHT_MASTERPIECE_STORY,
  lotusInMoonlightStoryPutBody,
} from '../../frontend/lib/lotus-in-moonlight-masterpiece-story.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const customerId = '11111111-1111-4111-8111-111111111111';
const adminId = '22222222-2222-4222-8222-222222222222';
const artworkId = '33333333-3333-4333-8333-333333333333';

const bucketConstraints = {
  id: 'artwork-images',
  file_size_limit: 10_485_760,
  allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp', 'image/avif'],
};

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

const validRegion = { x: 0.18, y: 0.12, width: 0.42, height: 0.35 };
const validStep = {
  heading: 'The Emerald Arch',
  description: 'A Tanjore panel in the tradition of Thanjavur.',
  region: validRegion,
};

afterEach(() => {
  resetAuthDependencies();
  resetStorageConstraintsDependencies();
});

after(async () => {
  await stopTestServer();
});

test('masterpiece migration is forward-only and does not seed story content', () => {
  const sql = fs.readFileSync(
    path.join(backendRoot, 'src/db/migrations/0021_artwork_masterpiece_stories.sql'),
    'utf8',
  );
  const journal = fs.readFileSync(
    path.join(backendRoot, 'src/db/migrations/meta/_journal.json'),
    'utf8',
  );
  assert.match(sql, /CREATE TABLE "artwork_masterpiece_stories"/);
  assert.match(sql, /CREATE TABLE "artwork_masterpiece_story_steps"/);
  assert.match(sql, /region_x/);
  assert.match(sql, /0\.04/);
  assert.doesNotMatch(sql, /INSERT INTO "artwork_masterpiece/);
  assert.doesNotMatch(sql, /raking_light/);
  assert.doesNotMatch(sql, /guided_look/);
  assert.match(journal, /0021_artwork_masterpiece_stories/);
});

test('normalised regions reject zero, overflow, and tiny selections without rewriting them', () => {
  assert.equal(masterpieceRegionError(validRegion), null);
  assert.deepEqual(assertMasterpieceRegion(validRegion), validRegion);
  assert.match(masterpieceRegionError({ x: 0.5, y: 0.5, width: 0, height: 0.2 }), /required|greater|at least/i);
  assert.match(masterpieceRegionError({ x: 0.8, y: 0.1, width: 0.3, height: 0.2 }), /inside/);
  assert.match(masterpieceRegionError({ x: 0.1, y: 0.1, width: 0.02, height: 0.2 }), /at least/);
  assert.equal(MASTERPIECE_STORY_MIN_REGION, 0.04);
  const tiny = { x: 0.1, y: 0.1, width: 0.02, height: 0.2 };
  assert.ok(masterpieceRegionError(tiny));
  assert.equal(tiny.width, 0.02);
});

test('a story cannot be published without intro copy and at least one valid step', () => {
  const empty = emptyMasterpieceStory(artworkId);
  assert.ok(masterpiecePublishErrors(empty).length >= 3);
  assert.equal(isMasterpieceStoryPubliclyAvailable({
    ...empty,
    enabled: true,
  }, { artworkPublished: true }), false);

  const complete = {
    enabled: true,
    introHeading: 'Step inside The Golden Lotus',
    introDescription: 'A scroll-driven journey into a single work.',
    steps: [validStep],
  };
  assert.deepEqual(masterpiecePublishErrors(complete), []);
  assert.equal(isMasterpieceStoryPubliclyAvailable(complete, { artworkPublished: true }), true);
  assert.equal(isMasterpieceStoryPubliclyAvailable(complete, { artworkPublished: false }), false);
  assert.equal(isMasterpieceStoryPubliclyAvailable({ ...complete, enabled: false }, { artworkPublished: true }), false);
});

test('public mapping omits admin ids and unpublished stories', () => {
  const storyRow = {
    id: 'story-id',
    artworkId,
    enabled: true,
    introLabel: 'Inside a masterpiece',
    introHeading: 'Step inside',
    introDescription: 'Look closer.',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const stepRow = {
    id: 'step-id',
    heading: validStep.heading,
    description: validStep.description,
    regionX: String(validRegion.x),
    regionY: String(validRegion.y),
    regionWidth: String(validRegion.width),
    regionHeight: String(validRegion.height),
    displayOrder: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const admin = mapAdminMasterpieceStory(storyRow, [stepRow]);
  assert.equal(admin.steps[0].id, 'step-id');
  const published = mapPublicMasterpieceStory(storyRow, [stepRow], { artworkPublished: true });
  assert.equal(published.heading, 'Step inside');
  assert.equal(published.steps[0].order, 1);
  assert.equal(Object.hasOwn(published.steps[0], 'id'), false);
  assert.deepEqual(published.steps[0].region, validRegion);
  assert.equal(mapPublicMasterpieceStory({ ...storyRow, enabled: false }, [stepRow], { artworkPublished: true }), null);
});

test('validators cap step count and require a bounded region', () => {
  assert.equal(artworkListQuery.safeParse({ masterpieceStory: 'available' }).success, true);
  assert.equal(artworkListQuery.safeParse({ masterpieceStory: 'draft' }).success, false);
  assert.equal(masterpieceStoryStepBody.safeParse(validStep).success, true);
  assert.equal(masterpieceStoryStepBody.safeParse({
    ...validStep,
    region: { x: 0.1, y: 0.1, width: 0.01, height: 0.2 },
  }).success, false);
  const tooMany = masterpieceStoryPutBody.safeParse({
    enabled: false,
    steps: Array.from({ length: MASTERPIECE_STORY_MAX_STEPS + 1 }, () => validStep),
  });
  assert.equal(tooMany.success, false);
});

test('customers cannot mutate masterpiece stories and unpublished stories stay private', async (t) => {
  setStorageConstraintsDependencies({
    loadArtworkImagesBucket: async () => bucketConstraints,
  });
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    t.skip('database is not reachable from this environment');
    return;
  }
  try {
    await client`SELECT enabled FROM public.artwork_masterpiece_stories LIMIT 1`;
  } catch {
    t.skip('artwork_masterpiece_stories is not migrated in this environment');
    return;
  }

  mockIdentity();
  const denied = await api(`/api/v1/admin/artworks/${artworkId}/masterpiece-story`, {
    method: 'PUT',
    headers: { Authorization: 'Bearer customer-token' },
    body: { enabled: true, steps: [validStep] },
  });
  assert.equal(denied.status, 403);

  const missing = await api(`/api/v1/artworks/${artworkId}/masterpiece-story`);
  assert.ok([404, 400].includes(missing.status));
});

test('admin story CRUD, reorder, publish rules, and public retrieval stay consistent', async (t) => {
  setStorageConstraintsDependencies({
    loadArtworkImagesBucket: async () => bucketConstraints,
  });
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    t.skip('database is not reachable from this environment');
    return;
  }
  try {
    await client`SELECT enabled FROM public.artwork_masterpiece_stories LIMIT 1`;
  } catch {
    t.skip('artwork_masterpiece_stories is not migrated in this environment');
    return;
  }

  const [adminRow] = await client`
    SELECT user_id
    FROM public.user_roles
    WHERE role = 'admin'
    LIMIT 1
  `;
  if (!adminRow?.user_id) {
    t.skip('no admin profile exists in this database');
    return;
  }
  mockIdentity(adminRow.user_id);
  const headers = { Authorization: 'Bearer admin-token' };
  const stamp = Date.now();
  let lotId;

  try {
    const created = await api('/api/v1/admin/artworks', {
      method: 'POST',
      headers,
      body: {
        title: `Masterpiece story ${stamp}`,
        slug: `masterpiece-story-${stamp}`,
        artistName: 'Verification Atelier',
        pricePaise: 1000,
        status: 'draft',
      },
    });
    assert.equal(created.status, 201, created.json?.error?.message || 'create failed');
    lotId = created.json.data.id;
    assert.equal(created.json.data.masterpieceStoryAvailable, false);

    const empty = await api(`/api/v1/admin/artworks/${lotId}/masterpiece-story`, { headers });
    assert.equal(empty.status, 200);
    assert.equal(empty.json.data.enabled, false);
    assert.equal(empty.json.data.steps.length, 0);

    const invalidPublish = await api(`/api/v1/admin/artworks/${lotId}/masterpiece-story`, {
      method: 'PUT',
      headers,
      body: {
        enabled: true,
        introHeading: 'Step inside',
        introDescription: 'Look closer.',
        steps: [],
      },
    });
    assert.equal(invalidPublish.status, 400);

    const invalidRegion = await api(`/api/v1/admin/artworks/${lotId}/masterpiece-story/steps`, {
      method: 'POST',
      headers,
      body: {
        heading: 'Too small',
        description: 'This region is not viewable.',
        region: { x: 0.1, y: 0.1, width: 0.01, height: 0.2 },
      },
    });
    assert.equal(invalidRegion.status, 400);

    const saved = await api(`/api/v1/admin/artworks/${lotId}/masterpiece-story`, {
      method: 'PUT',
      headers,
      body: {
        enabled: false,
        introLabel: 'Inside a masterpiece',
        introHeading: 'Step inside The Golden Lotus',
        introDescription: 'A scroll-driven journey into a single work.',
        steps: [
          validStep,
          {
            heading: 'The Arch',
            description: 'Raised in relief with a chalk paste.',
            region: { x: 0.2, y: 0.1, width: 0.5, height: 0.5 },
          },
          {
            heading: 'Step Back',
            description: 'Seen whole, every element leads to the centre.',
            region: { x: 0, y: 0, width: 1, height: 1 },
          },
        ],
      },
    });
    assert.equal(saved.status, 200, saved.json?.error?.message || 'save failed');
    assert.equal(saved.json.data.enabled, false);
    assert.equal(saved.json.data.steps.length, 3);
    assert.equal(saved.json.data.canPublish, true);
    const firstId = saved.json.data.steps[0].id;
    const secondId = saved.json.data.steps[1].id;
    const thirdId = saved.json.data.steps[2].id;

    const publicHidden = await api(`/api/v1/artworks/${lotId}/masterpiece-story`);
    assert.equal(publicHidden.status, 404);

    const reordered = await api(`/api/v1/admin/artworks/${lotId}/masterpiece-story/steps/order`, {
      method: 'PUT',
      headers,
      body: { stepIds: [thirdId, firstId, secondId] },
    });
    assert.equal(reordered.status, 200, reordered.json?.error?.message || 'reorder failed');
    assert.deepEqual(reordered.json.data.steps.map((step) => step.heading), [
      'Step Back',
      'The Emerald Arch',
      'The Arch',
    ]);

    const patched = await api(`/api/v1/admin/artworks/${lotId}/masterpiece-story/steps/${firstId}`, {
      method: 'PATCH',
      headers,
      body: { heading: 'The Emerald Arch, revised' },
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.json.data.steps.find((step) => step.id === firstId).heading, 'The Emerald Arch, revised');

    const enabledDraft = await api(`/api/v1/admin/artworks/${lotId}/masterpiece-story`, {
      method: 'PATCH',
      headers,
      body: { enabled: true },
    });
    assert.equal(enabledDraft.status, 200);
    assert.equal(enabledDraft.json.data.enabled, true);

    const stillHidden = await api(`/api/v1/artworks/${lotId}/masterpiece-story`);
    assert.equal(stillHidden.status, 404);

    const image = await api(`/api/v1/admin/artworks/${lotId}/images`, {
      method: 'POST',
      headers,
      body: {
        storagePath: `${lotId}/hero.jpg`,
        mimeType: 'image/jpeg',
        fileSizeBytes: 2048,
      },
    });
    assert.equal(image.status, 201, image.json?.error?.message || 'catalogue image failed');
    const published = await api(`/api/v1/admin/artworks/${lotId}`, {
      method: 'PATCH',
      headers,
      body: { status: 'published' },
    });
    assert.equal(published.status, 200, published.json?.error?.message || 'publish failed');
    assert.equal(published.json.data.masterpieceStoryAvailable, true);

    const publicStory = await api(`/api/v1/artworks/${lotId}/masterpiece-story`);
    assert.equal(publicStory.status, 200);
    assert.equal(publicStory.json.data.heading, 'Step inside The Golden Lotus');
    assert.equal(publicStory.json.data.steps.length, 3);
    assert.equal(Object.hasOwn(publicStory.json.data.steps[0], 'id'), false);
    assert.deepEqual(publicStory.json.data.steps[1].region, {
      x: 0.18,
      y: 0.12,
      width: 0.42,
      height: 0.35,
    });

    const listed = await api('/api/v1/artworks?masterpieceStory=available&limit=100');
    assert.equal(listed.status, 200);
    assert.ok(listed.json.data.items.some((item) => item.id === lotId));

    const deleted = await api(`/api/v1/admin/artworks/${lotId}/masterpiece-story/steps/${thirdId}`, {
      method: 'DELETE',
      headers,
    });
    assert.equal(deleted.status, 200);
    assert.equal(deleted.json.data.steps.length, 2);

    const disabled = await api(`/api/v1/admin/artworks/${lotId}/masterpiece-story`, {
      method: 'PATCH',
      headers,
      body: { enabled: false },
    });
    assert.equal(disabled.status, 200);
    const publicOff = await api(`/api/v1/artworks/${lotId}/masterpiece-story`);
    assert.equal(publicOff.status, 404);
    const lot = await api(`/api/v1/artworks/${lotId}`);
    assert.equal(lot.status, 200);
    assert.equal(lot.json.data.masterpieceStoryAvailable, false);
    assert.equal(Object.hasOwn(lot.json.data, 'guidedLook'), true);
  } finally {
    if (lotId) {
      await api(`/api/v1/admin/artworks/${lotId}/permanent`, {
        method: 'DELETE',
        headers,
      });
    }
  }
});

test('Lotus in Moonlight fixture is a complete seven-stop story with bounded regions', () => {
  const body = lotusInMoonlightStoryPutBody({ enabled: false });
  assert.equal(LOTUS_IN_MOONLIGHT_ARTWORK_ID, '8f3171f4-acbf-4024-a8d8-c7471b3644d5');
  assert.equal(body.steps.length, 7);
  assert.equal(body.enabled, false);
  assert.deepEqual(masterpiecePublishErrors({
    introHeading: body.introHeading,
    introDescription: body.introDescription,
    steps: body.steps,
  }), []);
  for (const step of body.steps) {
    assert.equal(masterpieceRegionError(step.region), null, step.heading);
  }
  assert.deepEqual(body.steps[0].region, { x: 0, y: 0, width: 1, height: 1 });
  assert.deepEqual(body.steps[6].region, { x: 0, y: 0, width: 1, height: 1 });
  assert.equal(masterpieceStoryPutBody.safeParse(body).success, true);
  assert.doesNotMatch(JSON.stringify(body), /Tanjore|Thanjavur|peacock|gold foil|Emerald Arch/i);
  assert.equal(LOTUS_IN_MOONLIGHT_MASTERPIECE_STORY.steps.length, 7);
});

test('published Lotus in Moonlight story is public, unpublished stories stay 404', async (t) => {
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    t.skip('database is not reachable from this environment');
    return;
  }

  const publicStory = await api(`/api/v1/artworks/${LOTUS_IN_MOONLIGHT_ARTWORK_ID}/masterpiece-story`);
  if (publicStory.status === 404) {
    t.skip('Lotus in Moonlight story is not published in this environment');
    return;
  }

  assert.equal(publicStory.status, 200);
  assert.equal(publicStory.json.data.heading, LOTUS_IN_MOONLIGHT_MASTERPIECE_STORY.introHeading);
  assert.equal(publicStory.json.data.steps.length, 7);
  assert.deepEqual(
    publicStory.json.data.steps.map((step) => step.heading),
    LOTUS_IN_MOONLIGHT_MASTERPIECE_STORY.steps.map((step) => step.heading),
  );
  assert.equal(Object.hasOwn(publicStory.json.data.steps[0], 'id'), false);
  assert.deepEqual(publicStory.json.data.steps[0].region, { x: 0, y: 0, width: 1, height: 1 });
  assert.deepEqual(
    publicStory.json.data.steps[1].region,
    LOTUS_IN_MOONLIGHT_MASTERPIECE_STORY.steps[1].region,
  );

  const listed = await api('/api/v1/artworks?masterpieceStory=available&limit=20');
  assert.equal(listed.status, 200);
  const match = listed.json.data.items.find((item) => item.id === LOTUS_IN_MOONLIGHT_ARTWORK_ID);
  assert.ok(match);
  assert.equal(match.masterpieceStoryAvailable, true);
  assert.equal(match.title, 'Lotus in Moonlight');
});
