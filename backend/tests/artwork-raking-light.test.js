import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'url';
import {
  adminRakingLight,
  assertRakingLightStoragePath,
  isCatalogueRakingLightPath,
  isCompleteRakingLightSet,
  isRakingLightEnabled,
  isRakingLightStoragePath,
  publicRakingLight,
  wouldCompleteRakingLightSet,
} from '../src/lib/artwork-raking-light.js';
import { assertCatalogueImageStoragePath } from '../src/lib/artwork-images.js';
import {
  artworkListQuery,
  artworkRakingLightBody,
  artworkRakingLightEnabledBody,
  artworkRakingLightParam,
} from '../src/validators/artwork.validators.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import {
  resetStorageConstraintsDependencies,
  setStorageConstraintsDependencies,
} from '../src/services/storage-constraints.service.js';
import { client } from '../src/config/database.js';
import { ApiError } from '../src/utils/ApiError.js';
import { api, stopTestServer } from './helpers/http.js';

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

function rakingRow(angle, suffix = angle) {
  return {
    id: `${angle}-id`,
    lightingAngle: angle,
    storagePath: `${artworkId}/raking/${angle}-${suffix}.jpg`,
    altText: `${angle} photograph`,
  };
}

afterEach(() => {
  resetAuthDependencies();
  resetStorageConstraintsDependencies();
});

after(async () => {
  await stopTestServer();
});

test('raking-light migration is forward-only and does not seed photographs', () => {
  const sql = fs.readFileSync(path.join(backendRoot, 'src/db/migrations/0019_artwork_raking_images.sql'), 'utf8');
  const journal = JSON.parse(
    fs.readFileSync(path.join(backendRoot, 'src/db/migrations/meta/_journal.json'), 'utf8'),
  );
  assert.match(sql, /CREATE TABLE "artwork_raking_images"/);
  assert.match(sql, /lighting_angle.*IN \('left', 'center', 'right'\)/);
  assert.match(sql, /artwork_raking_images_artwork_angle_unique/);
  assert.match(sql, /ON DELETE cascade/);
  assert.match(sql, /GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "artwork_raking_images" TO maison_app/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  assert.doesNotMatch(sql, /INSERT INTO "artwork_raking_images"/);
  assert.doesNotMatch(sql, /miniature-0|Moonlit Pavilion/);
  assert.equal(journal.entries[19]?.tag, '0019_artwork_raking_images');
  assert.equal(journal.entries[20]?.tag, '0020_artwork_raking_light_enabled');
  assert.equal(journal.entries[21]?.tag, '0021_artwork_masterpiece_stories');
  assert.equal(journal.entries.at(-1).tag, '0029_storage_admin_private_buckets');
});

test('raking-light enable toggle migration is forward-only and defaults existing artworks off', () => {
  const sql = fs.readFileSync(path.join(backendRoot, 'src/db/migrations/0020_artwork_raking_light_enabled.sql'), 'utf8');
  const previous = fs.readFileSync(path.join(backendRoot, 'src/db/migrations/0019_artwork_raking_images.sql'), 'utf8');
  const journal = JSON.parse(
    fs.readFileSync(path.join(backendRoot, 'src/db/migrations/meta/_journal.json'), 'utf8'),
  );
  assert.match(sql, /ALTER TABLE "artworks" ADD COLUMN "raking_light_enabled"/);
  assert.match(sql, /boolean DEFAULT false NOT NULL/);
  assert.doesNotMatch(sql, /DROP TABLE "artwork_raking_images"/);
  assert.doesNotMatch(sql, /UPDATE "artworks"/);
  assert.doesNotMatch(sql, /INSERT INTO "artwork_raking_images"/);
  assert.doesNotMatch(previous, /raking_light_enabled/);
  assert.equal(journal.entries.at(-1).tag, '0029_storage_admin_private_buckets');
});

test('raking-light paths stay under the artwork raking folder and reject URLs', () => {
  assert.equal(isRakingLightStoragePath(artworkId, 'left', `${artworkId}/raking/left-studio.jpg`), true);
  assert.equal(isRakingLightStoragePath(artworkId, 'left', `${artworkId}/hero.jpg`), false);
  assert.equal(isRakingLightStoragePath(artworkId, 'left', `${artworkId}/raking/right-studio.jpg`), false);
  assert.equal(isRakingLightStoragePath(artworkId, 'left', 'https://cdn.example/left.jpg'), false);
  assert.equal(isCatalogueRakingLightPath(`${artworkId}/raking/left-studio.jpg`), true);
  assert.equal(isCatalogueRakingLightPath(`${artworkId}/hero.jpg`), false);
  assert.throws(
    () => assertRakingLightStoragePath(artworkId, 'left', 'https://cdn.example/left.jpg'),
    (error) => error.statusCode === 400,
  );
  assert.throws(
    () => assertCatalogueImageStoragePath(artworkId, `${artworkId}/raking/left-studio.jpg`),
    (error) => error.statusCode === 400,
  );
  assert.doesNotThrow(() => assertCatalogueImageStoragePath(artworkId, `${artworkId}/hero.jpg`));
});

test('public payload appears only when the artwork is enabled and left, centre and right photographs are all present', () => {
  const complete = [rakingRow('left'), rakingRow('center'), rakingRow('right')];
  assert.equal(isCompleteRakingLightSet(complete), true);
  assert.equal(isRakingLightEnabled(undefined), false);
  assert.equal(publicRakingLight(complete), null);
  assert.equal(publicRakingLight(complete, { enabled: false }), null);
  assert.equal(publicRakingLight(complete, { enabled: true })?.available, true);
  assert.equal(publicRakingLight(complete, { enabled: true })?.enabled, true);
  assert.equal(publicRakingLight(complete, { enabled: true }).images.center.storagePath.endsWith('center-center.jpg'), true);
  assert.equal(publicRakingLight([rakingRow('left'), rakingRow('right')], { enabled: true }), null);
  assert.equal(publicRakingLight([], { enabled: true }), null);
  assert.equal(wouldCompleteRakingLightSet([rakingRow('left'), rakingRow('center')], 'right'), true);
  assert.equal(wouldCompleteRakingLightSet([rakingRow('left')], 'right'), false);
  const adminOff = adminRakingLight(complete, { enabled: false });
  assert.equal(adminOff.enabled, false);
  assert.equal(adminOff.available, true);
  assert.equal('remainingPilotSlots' in adminOff, false);
  assert.equal('completeSetCount' in adminOff, false);
  const admin = adminRakingLight([rakingRow('left')], { enabled: true });
  assert.equal(admin.enabled, true);
  assert.equal(admin.available, false);
  assert.equal(admin.images.left.storagePath.includes('/raking/left-'), true);
  assert.equal(admin.images.center, null);
});

test('more than ten artworks can each have a complete raking-light set', () => {
  const lots = Array.from({ length: 11 }, (_, index) => {
    const id = `aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa${String(index).padStart(2, '0')}`;
    const rows = ['left', 'center', 'right'].map((angle) => ({
      lightingAngle: angle,
      storagePath: `${id}/raking/${angle}-studio.jpg`,
    }));
    return publicRakingLight(rows, { enabled: true });
  });
  assert.equal(lots.length, 11);
  assert.equal(lots.every((payload) => payload?.available === true), true);
  const lib = fs.readFileSync(path.join(backendRoot, 'src/lib/artwork-raking-light.js'), 'utf8');
  const service = fs.readFileSync(path.join(backendRoot, 'src/services/artwork.service.js'), 'utf8');
  assert.doesNotMatch(lib, /MAX_RAKING_LIGHT_SETS|assertPilotAllowsCompletion|remainingPilotSlots/);
  assert.doesNotMatch(service, /pg_advisory_xact_lock|countCompleteRakingLightSets|assertPilotAllowsCompletion/);
  assert.doesNotMatch(service, /limited to 10 complete artwork sets/);
});

test('raking-light validators reject URLs, unknown angles and non-boolean enable flags', () => {
  assert.equal(artworkRakingLightParam.safeParse({ id: artworkId, angle: 'left' }).success, true);
  assert.equal(artworkRakingLightParam.safeParse({ id: artworkId, angle: 'centre' }).success, false);
  assert.equal(artworkRakingLightBody.safeParse({
    storagePath: `${artworkId}/raking/left-studio.jpg`,
    mimeType: 'image/jpeg',
    fileSizeBytes: 2048,
  }).success, true);
  assert.equal(artworkRakingLightBody.safeParse({
    storagePath: 'https://example.com/left.jpg',
  }).success, false);
  assert.equal(artworkRakingLightEnabledBody.safeParse({ enabled: true }).success, true);
  assert.equal(artworkRakingLightEnabledBody.safeParse({ enabled: false }).success, true);
  assert.equal(artworkRakingLightEnabledBody.safeParse({ enabled: 'true' }).success, false);
  assert.equal(artworkRakingLightEnabledBody.safeParse({}).success, false);
  assert.equal(artworkListQuery.safeParse({ rakingLight: 'available' }).success, true);
  assert.equal(artworkListQuery.safeParse({ rakingLight: 'incomplete' }).success, false);
});

test('anonymous and customer callers cannot mutate raking-light photographs or the enable toggle', async () => {
  const anonymous = await api(`/api/v1/admin/artworks/${artworkId}/raking-light/left`, {
    method: 'PUT',
    body: { storagePath: `${artworkId}/raking/left-studio.jpg` },
  });
  const anonymousToggle = await api(`/api/v1/admin/artworks/${artworkId}/raking-light`, {
    method: 'PATCH',
    body: { enabled: true },
  });
  mockIdentity();
  const customer = await api(`/api/v1/admin/artworks/${artworkId}/raking-light/left`, {
    method: 'PUT',
    headers: { Authorization: 'Bearer customer-token' },
    body: { storagePath: `${artworkId}/raking/left-studio.jpg` },
  });
  const customerToggle = await api(`/api/v1/admin/artworks/${artworkId}/raking-light`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer customer-token' },
    body: { enabled: true },
  });
  assert.equal(anonymous.status, 401);
  assert.equal(anonymousToggle.status, 401);
  assert.equal(customer.status, 403);
  assert.equal(customerToggle.status, 403);
});

test('admins receive validation errors for raking-light URLs and unknown angles', async () => {
  mockIdentity();
  const signedUrl = await api(`/api/v1/admin/artworks/${artworkId}/raking-light/left`, {
    method: 'PUT',
    headers: { Authorization: 'Bearer admin-token' },
    body: { storagePath: 'https://cdn.example/left.jpg' },
  });
  const unknownAngle = await api(`/api/v1/admin/artworks/${artworkId}/raking-light/up`, {
    method: 'PUT',
    headers: { Authorization: 'Bearer admin-token' },
    body: { storagePath: `${artworkId}/raking/left-studio.jpg` },
  });
  assert.equal(signedUrl.status, 400);
  assert.equal(unknownAngle.status, 400);
});

test('catalogue image register rejects a raking-light storage path', async () => {
  mockIdentity();
  const response = await api(`/api/v1/admin/artworks/${artworkId}/images`, {
    method: 'POST',
    headers: { Authorization: 'Bearer admin-token' },
    body: {
      storagePath: `${artworkId}/raking/left-studio.jpg`,
      mimeType: 'image/jpeg',
      fileSizeBytes: 2048,
    },
  });
  assert.equal(response.status, 400);
});

test('admin can register a complete raking-light set and incomplete sets stay off the public payload', async (t) => {
  setStorageConstraintsDependencies({
    loadArtworkImagesBucket: async () => bucketConstraints,
  });
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    t.skip('database is not reachable from this environment');
    return;
  }
  try {
    await client`SELECT 1 FROM public.artwork_raking_images LIMIT 1`;
  } catch {
    t.skip('artwork_raking_images is not migrated in this environment');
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

  const stamp = Date.now();
  const created = await api('/api/v1/admin/artworks', {
    method: 'POST',
    headers: { Authorization: 'Bearer admin-token' },
    body: {
      title: `Raking light verification ${stamp}`,
      slug: `raking-light-verification-${stamp}`,
      artistName: 'Verification Atelier',
      pricePaise: 1000,
      status: 'draft',
    },
  });
  assert.equal(created.status, 201, created.json?.error?.message || 'artwork create failed');
  const lotId = created.json.data.id;
  assert.equal(created.json.data.rakingLightEnabled, false);
  assert.equal(created.json.data.rakingLight.enabled, false);
  const headers = { Authorization: 'Bearer admin-token' };

  try {
    const left = await api(`/api/v1/admin/artworks/${lotId}/raking-light/left`, {
      method: 'PUT',
      headers,
      body: {
        storagePath: `${lotId}/raking/left-studio.jpg`,
        mimeType: 'image/jpeg',
        fileSizeBytes: 2048,
      },
    });
    assert.equal(left.status, 200, left.json?.error?.message || 'left raking register failed');
    assert.equal(left.json.data.rakingLight.available, false);
    assert.equal(left.json.data.rakingLight.images.right, null);

    const adminIncomplete = await api(`/api/v1/artworks/${lotId}`, { headers });
    assert.equal(adminIncomplete.status, 200);
    assert.equal(adminIncomplete.json.data.rakingLight.available, false);

    const center = await api(`/api/v1/admin/artworks/${lotId}/raking-light/center`, {
      method: 'PUT',
      headers,
      body: {
        storagePath: `${lotId}/raking/center-studio.jpg`,
        mimeType: 'image/jpeg',
        fileSizeBytes: 2048,
      },
    });
    const right = await api(`/api/v1/admin/artworks/${lotId}/raking-light/right`, {
      method: 'PUT',
      headers,
      body: {
        storagePath: `${lotId}/raking/right-studio.jpg`,
        mimeType: 'image/jpeg',
        fileSizeBytes: 2048,
      },
    });
    assert.equal(center.status, 200, center.json?.error?.message || 'center raking register failed');
    assert.equal(right.status, 200, right.json?.error?.message || 'right raking register failed');
    assert.equal(right.json.data.rakingLight.available, true);
    assert.equal(right.json.data.rakingLight.enabled, false);
    assert.equal(right.json.data.rakingLight.images.left.storagePath, `${lotId}/raking/left-studio.jpg`);

    const removed = await api(`/api/v1/admin/artworks/${lotId}/raking-light/center`, {
      method: 'DELETE',
      headers,
    });
    assert.equal(removed.status, 200);
    assert.equal(removed.json.data.rakingLight.available, false);
  } finally {
    for (const angle of ['left', 'center', 'right']) {
      await api(`/api/v1/admin/artworks/${lotId}/raking-light/${angle}`, {
        method: 'DELETE',
        headers,
      });
    }
    await api(`/api/v1/admin/artworks/${lotId}`, {
      method: 'DELETE',
      headers,
    });
  }
});

test('raking-light enable toggle persists per artwork, hides the storefront when off or incomplete, and keeps photographs', async (t) => {
  setStorageConstraintsDependencies({
    loadArtworkImagesBucket: async () => bucketConstraints,
  });
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    t.skip('database is not reachable from this environment');
    return;
  }
  try {
    await client`SELECT raking_light_enabled FROM public.artworks LIMIT 1`;
  } catch {
    t.skip('raking_light_enabled is not migrated in this environment');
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

  const stamp = Date.now();
  const headers = { Authorization: 'Bearer admin-token' };
  const lotIds = [];

  async function createLot(label) {
    const created = await api('/api/v1/admin/artworks', {
      method: 'POST',
      headers,
      body: {
        title: `Raking light toggle ${label} ${stamp}`,
        slug: `raking-light-toggle-${label}-${stamp}`,
        artistName: 'Verification Atelier',
        pricePaise: 1000,
        status: 'draft',
      },
    });
    assert.equal(created.status, 201, created.json?.error?.message || `create ${label} failed`);
    lotIds.push(created.json.data.id);
    return created.json.data;
  }

  async function registerAngles(lotId, angles) {
    let last = null;
    for (const angle of angles) {
      last = await api(`/api/v1/admin/artworks/${lotId}/raking-light/${angle}`, {
        method: 'PUT',
        headers,
        body: {
          storagePath: `${lotId}/raking/${angle}-studio.jpg`,
          mimeType: 'image/jpeg',
          fileSizeBytes: 2048,
        },
      });
      assert.equal(last.status, 200, last.json?.error?.message || `${angle} register failed`);
    }
    return last;
  }

  async function publishLot(lotId) {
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
  }

  try {
    const lotA = await createLot('a');
    const lotB = await createLot('b');
    assert.equal(lotA.rakingLightEnabled, false);
    assert.equal(lotB.rakingLightEnabled, false);

    const [storedA] = await client`
      SELECT raking_light_enabled
      FROM public.artworks
      WHERE id = ${lotA.id}
    `;
    assert.equal(storedA.raking_light_enabled, false);

    await registerAngles(lotA.id, ['left', 'center']);
    const enabledIncomplete = await api(`/api/v1/admin/artworks/${lotA.id}/raking-light`, {
      method: 'PATCH',
      headers,
      body: { enabled: true },
    });
    assert.equal(enabledIncomplete.status, 200, enabledIncomplete.json?.error?.message || 'enable A failed');
    assert.equal(enabledIncomplete.json.data.rakingLightEnabled, true);
    assert.equal(enabledIncomplete.json.data.rakingLight.enabled, true);
    assert.equal(enabledIncomplete.json.data.rakingLight.available, false);

    await publishLot(lotA.id);
    const publicIncomplete = await api(`/api/v1/artworks/${lotA.id}`);
    assert.equal(publicIncomplete.status, 200);
    assert.equal(publicIncomplete.json.data.rakingLight, null);
    assert.equal(Object.hasOwn(publicIncomplete.json.data, 'rakingLightEnabled'), false);

    await registerAngles(lotA.id, ['right']);
    const publicCompleteOn = await api(`/api/v1/artworks/${lotA.id}`);
    assert.equal(publicCompleteOn.json.data.rakingLight?.available, true);
    assert.equal(publicCompleteOn.json.data.rakingLight?.enabled, true);

    await registerAngles(lotB.id, ['left', 'center', 'right']);
    await publishLot(lotB.id);
    const publicBOff = await api(`/api/v1/artworks/${lotB.id}`);
    assert.equal(publicBOff.status, 200);
    assert.equal(publicBOff.json.data.rakingLight, null);

    const adminB = await api(`/api/v1/artworks/${lotB.id}`, { headers });
    assert.equal(adminB.json.data.rakingLight.enabled, false);
    assert.equal(adminB.json.data.rakingLight.available, true);
    assert.equal(adminB.json.data.rakingLight.images.left.storagePath, `${lotB.id}/raking/left-studio.jpg`);

    const disabled = await api(`/api/v1/admin/artworks/${lotA.id}/raking-light`, {
      method: 'PATCH',
      headers,
      body: { enabled: false },
    });
    assert.equal(disabled.status, 200);
    assert.equal(disabled.json.data.rakingLightEnabled, false);
    assert.equal(disabled.json.data.rakingLight.enabled, false);
    assert.equal(disabled.json.data.rakingLight.available, true);
    assert.equal(disabled.json.data.rakingLight.images.center.storagePath, `${lotA.id}/raking/center-studio.jpg`);

    const [storedDisabled] = await client`
      SELECT raking_light_enabled
      FROM public.artworks
      WHERE id = ${lotA.id}
    `;
    assert.equal(storedDisabled.raking_light_enabled, false);

    const publicAfterOff = await api(`/api/v1/artworks/${lotA.id}`);
    assert.equal(publicAfterOff.json.data.rakingLight, null);

    const reloaded = await api(`/api/v1/artworks/${lotA.id}`, { headers });
    assert.equal(reloaded.json.data.rakingLightEnabled, false);
    assert.equal(reloaded.json.data.rakingLight.images.right.storagePath, `${lotA.id}/raking/right-studio.jpg`);

    const enabledB = await api(`/api/v1/admin/artworks/${lotB.id}/raking-light`, {
      method: 'PATCH',
      headers,
      body: { enabled: true },
    });
    assert.equal(enabledB.json.data.rakingLight.enabled, true);
    const publicBOn = await api(`/api/v1/artworks/${lotB.id}`);
    assert.equal(publicBOn.json.data.rakingLight?.available, true);

    const stillOff = await api(`/api/v1/artworks/${lotA.id}`, { headers });
    assert.equal(stillOff.json.data.rakingLightEnabled, false);
  } finally {
    for (const lotId of lotIds) {
      for (const angle of ['left', 'center', 'right']) {
        await api(`/api/v1/admin/artworks/${lotId}/raking-light/${angle}`, {
          method: 'DELETE',
          headers,
        });
      }
    await api(`/api/v1/admin/artworks/${lotId}`, {
      method: 'DELETE',
      headers,
    });
    }
  }
});

test('admins can register complete raking-light sets on more than ten artworks', async (t) => {
  setStorageConstraintsDependencies({
    loadArtworkImagesBucket: async () => bucketConstraints,
  });
  const health = await api('/api/v1/health/db');
  if (health.status !== 200) {
    t.skip('database is not reachable from this environment');
    return;
  }
  try {
    await client`SELECT 1 FROM public.artwork_raking_images LIMIT 1`;
  } catch {
    t.skip('artwork_raking_images is not migrated in this environment');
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

  const stamp = Date.now();
  const headers = { Authorization: 'Bearer admin-token' };
  const lotIds = [];

  try {
    for (let index = 0; index < 11; index += 1) {
      const created = await api('/api/v1/admin/artworks', {
        method: 'POST',
        headers,
        body: {
          title: `Raking light unlimited ${index} ${stamp}`,
          slug: `raking-light-unlimited-${index}-${stamp}`,
          artistName: 'Verification Atelier',
          pricePaise: 1000,
          status: 'draft',
        },
      });
      assert.equal(created.status, 201, created.json?.error?.message || `create ${index} failed`);
      const lotId = created.json.data.id;
      lotIds.push(lotId);

      for (const angle of ['left', 'center', 'right']) {
        const registered = await api(`/api/v1/admin/artworks/${lotId}/raking-light/${angle}`, {
          method: 'PUT',
          headers,
          body: {
            storagePath: `${lotId}/raking/${angle}-studio.jpg`,
            mimeType: 'image/jpeg',
            fileSizeBytes: 2048,
          },
        });
        assert.equal(registered.status, 200, registered.json?.error?.message || `${angle} register failed on ${index}`);
      }

      const enabled = await api(`/api/v1/admin/artworks/${lotId}/raking-light`, {
        method: 'PATCH',
        headers,
        body: { enabled: true },
      });
      assert.equal(enabled.status, 200, enabled.json?.error?.message || `enable ${index} failed`);
      assert.equal(enabled.json.data.rakingLight.available, true);
      assert.equal(enabled.json.data.rakingLight.enabled, true);
      assert.equal('remainingPilotSlots' in enabled.json.data.rakingLight, false);
    }

    assert.equal(lotIds.length, 11);
  } finally {
    for (const lotId of lotIds) {
      for (const angle of ['left', 'center', 'right']) {
        await api(`/api/v1/admin/artworks/${lotId}/raking-light/${angle}`, {
          method: 'DELETE',
          headers,
        });
      }
      await api(`/api/v1/admin/artworks/${lotId}`, {
        method: 'DELETE',
        headers,
      });
    }
  }
});
