import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { eq } from 'drizzle-orm';
import { client, db } from '../src/config/database.js';
import { artworkImages, artworks, certificates } from '../src/db/schema/index.js';
import { evaluateCertificateEligibility } from '../src/lib/certificate-eligibility.js';
import {
  buildCertificateFingerprintPayload,
  fingerprintCertificatePayload,
  serializeCertificateFingerprintPayload,
  sha256Hex,
} from '../src/lib/certificate-fingerprint.js';
import {
  generateCertificatePublicNumber,
  isCertificatePublicNumber,
} from '../src/lib/certificate-number.js';
import { buildCertificatePdf } from '../src/lib/certificate-pdf.js';
import { mapPublicCertificate } from '../src/lib/certificate-public.js';
import { qrModulesForPayload } from '../src/lib/qr-code.js';
import { certificateVerificationUrl } from '../src/lib/certificate-verify-url.js';
import { resetAuthDependencies, setAuthDependencies } from '../src/middlewares/auth.middleware.js';
import {
  resetCertificateDependencies,
  setCertificateDependencies,
} from '../src/services/certificate.service.js';
import { ApiError } from '../src/utils/ApiError.js';
import { uniqueSlug } from '../src/utils/slug.js';
import { certificatePublicNumberParam, certificateRevokeBody } from '../src/validators/certificate.validators.js';
import { clearCertificateVerifyAttempts, deleteCertificateRowsForArtworks } from './helpers/certificate-cleanup.js';
import { api, stopTestServer } from './helpers/http.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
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

async function databaseReady() {
  const health = await api('/api/v1/health/db');
  return health.status === 200;
}

async function certificatesReady() {
  if (!await databaseReady()) {
    return false;
  }
  try {
    await client`select 1 from certificates limit 1`;
    return true;
  } catch {
    return false;
  }
}

function mockStorage(uploadImpl) {
  setCertificateDependencies({
    downloadOriginalImageBytes: async () => Buffer.from('original-artwork-bytes'),
    uploadCertificatePdf: uploadImpl || (async () => {}),
    downloadCertificatePdf: async () => Buffer.from('%PDF-1.4 test'),
  });
}

afterEach(() => {
  resetAuthDependencies();
  resetCertificateDependencies();
});

after(async () => {
  await stopTestServer();
});

test('certificate migration is forward-only and does not seed records', () => {
  const sql = fs.readFileSync(path.join(backendRoot, 'src/db/migrations/0018_certificates.sql'), 'utf8');
  const journal = JSON.parse(
    fs.readFileSync(path.join(backendRoot, 'src/db/migrations/meta/_journal.json'), 'utf8'),
  );
  assert.match(sql, /CREATE TABLE "certificates"/);
  assert.match(sql, /CREATE TABLE "certificate_events"/);
  assert.match(sql, /CREATE UNIQUE INDEX "certificates_one_issued_per_artwork"/);
  assert.match(sql, /ON DELETE restrict/);
  assert.match(sql, /GRANT SELECT, INSERT, UPDATE ON TABLE "certificates" TO maison_app/);
  assert.match(sql, /GRANT SELECT, INSERT ON TABLE "certificate_events" TO maison_app/);
  assert.doesNotMatch(sql, /GRANT DELETE ON TABLE "certificates"/);
  assert.doesNotMatch(sql, /INSERT INTO "certificates"/);
  assert.equal(journal.entries[18]?.tag, '0018_certificates');
  assert.equal(journal.entries.at(-1).tag, '0029_storage_admin_private_buckets');
});

test('certificate numbers are high-entropy grouped Crockford Base32', () => {
  const numbers = new Set();
  for (let index = 0; index < 50; index += 1) {
    const number = generateCertificatePublicNumber();
    assert.equal(isCertificatePublicNumber(number), true);
    assert.doesNotMatch(number, /[ILOU]/);
    numbers.add(number);
  }
  assert.equal(numbers.size, 50);
  assert.equal(generateCertificatePublicNumber(() => Buffer.alloc(16, 1)).startsWith('ANZ-'), true);
});

test('fingerprint serialization is deterministic and hashes original bytes', () => {
  const issuedAt = new Date('2026-04-01T10:00:00.000Z');
  const artwork = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    title: 'Lotus Grove',
    artistName: 'Studio',
    artistId: null,
    medium: 'Natural Pigments',
    technique: 'Hand painted',
    width: '30.00',
    height: '40.00',
    depth: null,
    dimensionUnit: 'cm',
  };
  const imageSha256 = sha256Hex(Buffer.from('original-artwork-bytes'));
  const payload = buildCertificateFingerprintPayload({
    artwork,
    certificateNumber: 'ANZ-AAAAA-AAAAA-AAAAA-AAAAA-AAAAAA',
    imageSha256,
    issuedAt,
  });
  assert.equal(
    serializeCertificateFingerprintPayload(payload),
    serializeCertificateFingerprintPayload({ ...payload }),
  );
  assert.equal(
    fingerprintCertificatePayload(payload).sha256,
    fingerprintCertificatePayload({ ...payload }).sha256,
  );
  assert.notEqual(imageSha256, sha256Hex(Buffer.from('display-webp-bytes')));
});

test('draft and reserved artworks are ineligible and missing primary images are rejected', () => {
  const base = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    status: 'published',
    images: [{ storagePath: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/cover.jpg', isPrimary: true, displayOrder: 0 }],
  };
  assert.equal(evaluateCertificateEligibility({ ...base, status: 'draft' }).eligible, false);
  assert.equal(evaluateCertificateEligibility({ ...base, status: 'reserved' }).eligible, false);
  assert.equal(evaluateCertificateEligibility({ ...base, images: [] }).eligible, false);
  assert.equal(evaluateCertificateEligibility(base, { activeCertificate: { id: 'c' } }).eligible, false);
  assert.equal(evaluateCertificateEligibility(base).eligible, true);
  assert.equal(evaluateCertificateEligibility({ ...base, status: 'sold' }).eligible, true);
  assert.equal(evaluateCertificateEligibility({ ...base, status: 'archived' }).eligible, false);
});

test('public verification payload omits private fields', () => {
  const mapped = mapPublicCertificate({
    publicNumber: 'ANZ-AAAAA-AAAAA-AAAAA-AAAAA-AAAAAA',
    status: 'issued',
    issuedAt: new Date('2026-04-01T10:00:00.000Z'),
    revokedAt: null,
    fingerprintPayload: {
      title: 'Lotus Grove',
      artistName: 'Studio',
      medium: 'Natural Pigments',
      dimensions: { width: '30', height: '40', depth: null, unit: 'cm' },
    },
    issuedByUserId: adminId,
    fingerprintSha256: 'a'.repeat(64),
    documentStoragePath: 'secret/path.pdf',
  });
  assert.equal(mapped.verificationStatus, 'VALID');
  assert.equal(mapped.artworkTitle, 'Lotus Grove');
  assert.equal(Object.prototype.hasOwnProperty.call(mapped, 'issuedByUserId'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(mapped, 'fingerprintSha256'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(mapped, 'documentStoragePath'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(mapped, 'revocationReason'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(mapped, 'artworkId'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(mapped, 'ownershipChain'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(mapped, 'status'), false);
});

test('QR payload is only the public verification URL and PDFs are genuine', async () => {
  const number = 'ANZ-AAAAA-AAAAA-AAAAA-AAAAA-AAAAAA';
  const url = certificateVerificationUrl(number, 'http://localhost:3000');
  assert.equal(url, `http://localhost:3000/verify/${number}`);
  const modules = await qrModulesForPayload(url);
  assert.equal(modules.length > 20, true);
  const pdf = buildCertificatePdf({
    payload: {
      title: 'Lotus Grove',
      artistName: 'Studio',
      medium: 'Natural Pigments',
      certificateNumber: number,
      issuedAt: '2026-04-01T10:00:00.000Z',
      dimensions: { width: '30', height: '40', unit: 'cm' },
    },
    verifyUrl: url,
    qrModules: modules,
  });
  const raw = pdf.toString('latin1');
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.match(raw, /CERTIFICATE OF AUTHENTICITY/);
  assert.match(raw, /Lotus Grove/);
  assert.match(raw, /\/MediaBox \[0 0 595.28 841.89\]/);
  assert.match(raw, /%%EOF/);
  assert.doesNotMatch(raw, /SHA-256|fingerprint|REGISTRY FINGERPRINT/i);
});

test('revocation validator requires a reason and public numbers are validated', () => {
  assert.equal(certificateRevokeBody.safeParse({ reason: 'short' }).success, false);
  assert.equal(certificateRevokeBody.safeParse({ reason: 'Image replaced after sale' }).success, true);
  assert.equal(certificatePublicNumberParam.safeParse({ publicNumber: 'AN-1' }).success, false);
  assert.equal(
    certificatePublicNumberParam.safeParse({ publicNumber: 'anz-00000-00000-00000-00000-000000' }).success,
    true,
  );
});

test('anonymous and customer actors cannot issue or revoke certificates', async () => {
  mockIdentity();
  const artworkId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const anonymousIssue = await api(`/api/v1/admin/artworks/${artworkId}/certificate`, { method: 'POST' });
  assert.equal(anonymousIssue.status, 401);
  const customerIssue = await api(`/api/v1/admin/artworks/${artworkId}/certificate`, {
    method: 'POST',
    headers: { Authorization: 'Bearer customer-token' },
  });
  assert.equal(customerIssue.status, 403);
  const anonymousRevoke = await api(`/api/v1/admin/certificates/${artworkId}/revoke`, {
    method: 'POST',
    body: { reason: 'Needs replacement after conservation' },
  });
  assert.equal(anonymousRevoke.status, 401);
  const customerRevoke = await api(`/api/v1/admin/certificates/${artworkId}/revoke`, {
    method: 'POST',
    headers: { Authorization: 'Bearer customer-token' },
    body: { reason: 'Needs replacement after conservation' },
  });
  assert.equal(customerRevoke.status, 403);
});

test('certificate lifecycle issues, blocks duplicates, revokes, reissues and recovers documents', async (t) => {
  if (!await certificatesReady()) {
    t.skip('certificate tables are not available in this environment');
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
  mockStorage();
  const suffix = uniqueSlug('certificate');
  async function createLot({ title, status = 'draft' }) {
    const created = await api('/api/v1/admin/artworks', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        title,
        artistName: 'Registry Studio',
        pricePaise: 2500000,
        status: 'draft',
        medium: 'Natural Pigments',
        technique: 'Hand painted',
        width: 30,
        height: 40,
        dimensionUnit: 'cm',
      },
    });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    await db.insert(artworkImages).values({
      artworkId: created.json.data.id,
      storagePath: `${created.json.data.id}/original.jpg`,
      altText: 'Original',
      isPrimary: true,
      displayOrder: 0,
    });
    if (status !== 'draft') {
      const patched = await api(`/api/v1/admin/artworks/${created.json.data.id}`, {
        method: 'PATCH',
        headers: { Authorization: 'Bearer admin-token' },
        body: { status },
      });
      assert.equal(patched.status, 200, JSON.stringify(patched.json));
    }
    return created.json.data.id;
  }

  const artworkIds = [];
  try {
    const artworkId = await createLot({ title: `Certificate Lot ${suffix}`, status: 'draft' });
    artworkIds.push(artworkId);
    const draftIssue = await api(`/api/v1/admin/artworks/${artworkId}/certificate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(draftIssue.status, 400);

    const reservedId = await createLot({ title: `Reserved ${suffix}`, status: 'reserved' });
    artworkIds.push(reservedId);
    const reservedIssue = await api(`/api/v1/admin/artworks/${reservedId}/certificate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(reservedIssue.status, 400);

    const noImage = await api('/api/v1/admin/artworks', {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: {
        title: `No Image ${suffix}`,
        artistName: 'Registry Studio',
        pricePaise: 1000,
        status: 'draft',
      },
    });
    artworkIds.push(noImage.json.data.id);
    await api(`/api/v1/admin/artworks/${noImage.json.data.id}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer admin-token' },
      body: { status: 'sold' },
    });
    const noImageIssue = await api(`/api/v1/admin/artworks/${noImage.json.data.id}/certificate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(noImageIssue.status, 400);

    const published = await api(`/api/v1/admin/artworks/${artworkId}`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer admin-token' },
      body: { status: 'published' },
    });
    assert.equal(published.status, 200, JSON.stringify(published.json));

    const issued = await api(`/api/v1/admin/artworks/${artworkId}/certificate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(issued.status, 201, JSON.stringify(issued.json));
    assert.equal(issued.json.data.status, 'issued');
    assert.equal(isCertificatePublicNumber(issued.json.data.publicNumber), true);
    const certificateId = issued.json.data.id;
    const publicNumber = issued.json.data.publicNumber;

    const duplicate = await api(`/api/v1/admin/artworks/${artworkId}/certificate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(duplicate.status, 409);

    const concurrentId = await createLot({ title: `Concurrent ${suffix}`, status: 'published' });
    artworkIds.push(concurrentId);
    const [firstConcurrent, secondConcurrent] = await Promise.all([
      api(`/api/v1/admin/artworks/${concurrentId}/certificate`, {
        method: 'POST',
        headers: { Authorization: 'Bearer admin-token' },
      }),
      api(`/api/v1/admin/artworks/${concurrentId}/certificate`, {
        method: 'POST',
        headers: { Authorization: 'Bearer admin-token' },
      }),
    ]);
    const concurrentStatuses = [firstConcurrent.status, secondConcurrent.status].sort();
    assert.equal(concurrentStatuses.includes(201), true);
    assert.equal(concurrentStatuses.includes(409), true);

    await db.update(artworks).set({ status: 'sold' }).where(eq(artworks.id, artworkId));
    await clearCertificateVerifyAttempts();
    const verifiedSold = await api(`/api/v1/certificates/${publicNumber}`);
    assert.equal(verifiedSold.status, 200, JSON.stringify(verifiedSold.json));
    assert.equal(verifiedSold.json.data.verificationStatus, 'VALID');
    assert.equal(Object.prototype.hasOwnProperty.call(verifiedSold.json.data, 'fingerprintPayload'), false);
    assert.equal(Object.prototype.hasOwnProperty.call(verifiedSold.json.data, 'documentStoragePath'), false);

    const missingReason = await api(`/api/v1/admin/certificates/${certificateId}/revoke`, {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: { reason: '' },
    });
    assert.equal(missingReason.status, 400);

    const revoked = await api(`/api/v1/admin/certificates/${certificateId}/revoke`, {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: { reason: 'Primary image replaced after conservation' },
    });
    assert.equal(revoked.status, 200, JSON.stringify(revoked.json));
    const verifiedRevoked = await api(`/api/v1/certificates/${publicNumber}`);
    assert.equal(verifiedRevoked.json.data.verificationStatus, 'REVOKED');
    assert.equal(Object.prototype.hasOwnProperty.call(verifiedRevoked.json.data, 'revocationReason'), false);

    const reissued = await api(`/api/v1/admin/certificates/${certificateId}/reissue`, {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(reissued.status, 201, JSON.stringify(reissued.json));
    assert.notEqual(reissued.json.data.publicNumber, publicNumber);
    const originalStillPresent = await api(`/api/v1/certificates/${publicNumber}`);
    assert.equal(originalStillPresent.json.data.verificationStatus, 'REVOKED');

    const history = await api(`/api/v1/admin/certificates/${certificateId}/events`, {
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(history.status, 200);
    const types = (history.json.data || []).map((item) => item.eventType);
    assert.equal(types.includes('issued'), true);
    assert.equal(types.includes('revoked'), true);

    mockStorage(async () => {
      throw new Error('certificate-pdf-upload-failed');
    });
    await db.update(artworks).set({ status: 'published' }).where(eq(artworks.id, artworkId));
    await api(`/api/v1/admin/certificates/${reissued.json.data.id}/revoke`, {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
      body: { reason: 'Preparing a recoverable document retry' },
    });
    const failed = await api(`/api/v1/admin/artworks/${artworkId}/certificate`, {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(failed.status, 201, JSON.stringify(failed.json));
    assert.equal(failed.json.data.documentStatus, 'failed');
    mockStorage();
    const retried = await api(`/api/v1/admin/certificates/${failed.json.data.id}/document`, {
      method: 'POST',
      headers: { Authorization: 'Bearer admin-token' },
    });
    assert.equal(retried.status, 200, JSON.stringify(retried.json));
    assert.equal(retried.json.data.documentStatus, 'ready');

    const unauthorizedPdf = await api(`/api/v1/admin/certificates/${failed.json.data.id}/document`);
    assert.equal(unauthorizedPdf.status, 401);
    const customerPdf = await api(`/api/v1/admin/certificates/${failed.json.data.id}/document`, {
      headers: { Authorization: 'Bearer customer-token' },
    });
    assert.equal(customerPdf.status, 403);
  } finally {
    if (artworkIds.length) {
      await deleteCertificateRowsForArtworks(artworkIds);
      for (const id of artworkIds) {
        await db.delete(artworkImages).where(eq(artworkImages.artworkId, id));
        await db.delete(artworks).where(eq(artworks.id, id));
      }
    }
  }
});

test('unknown certificate numbers are generic not-found and public traffic is throttled', async (t) => {
  if (!await certificatesReady()) {
    t.skip('certificate tables are not available in this environment');
    return;
  }
  await clearCertificateVerifyAttempts();
  const missing = generateCertificatePublicNumber();
  const response = await api(`/api/v1/certificates/${missing}`);
  assert.equal(response.status, 404);
  assert.match(String(response.json?.error?.message || ''), /not found/i);

  const previousLimit = process.env.CERTIFICATE_VERIFY_MAX_ATTEMPTS;
  process.env.CERTIFICATE_VERIFY_MAX_ATTEMPTS = '5';
  let limited = false;
  try {
    for (let index = 0; index < 12; index += 1) {
      const hit = await api(`/api/v1/certificates/${generateCertificatePublicNumber()}`);
      if (hit.status === 429) {
        limited = true;
        break;
      }
    }
  } finally {
    if (previousLimit === undefined) {
      delete process.env.CERTIFICATE_VERIFY_MAX_ATTEMPTS;
    } else {
      process.env.CERTIFICATE_VERIFY_MAX_ATTEMPTS = previousLimit;
    }
  }
  assert.equal(limited, true);
});
