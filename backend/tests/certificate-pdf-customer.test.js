import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCertificatePdf, extractCertificatePdfText } from '../src/lib/certificate-pdf.js';
import { qrModulesForPayload } from '../src/lib/qr-code.js';
import {
  certificateVerificationOrigin,
  certificateVerificationUrl,
} from '../src/lib/certificate-verify-url.js';

const number = 'ANZ-AAAAA-AAAAA-AAAAA-AAAAA-AAAAAA';
const productionOrigin = 'https://www.artnzuri.com';
const uuid = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function extracted(pdf) {
  return extractCertificatePdfText(pdf).replace(/\s+/g, ' ');
}

async function makePdf({
  frontendUrl = 'http://localhost:3000',
  payload = {},
} = {}) {
  const url = certificateVerificationUrl(number, frontendUrl);
  assert.ok(url);
  return {
    url,
    pdf: buildCertificatePdf({
      payload: {
        title: 'Lotus Grove',
        artistName: 'Studio',
        medium: 'Natural Pigments',
        certificateNumber: number,
        issuedAt: '2026-04-01T10:00:00.000Z',
        dimensions: { width: '30', height: '40', unit: 'cm' },
        ...payload,
      },
      verifyUrl: url,
      qrModules: await qrModulesForPayload(url),
    }),
  };
}

test('production verification origins must be public HTTPS and never localhost', () => {
  const options = { nodeEnv: 'production' };
  assert.equal(certificateVerificationOrigin('http://localhost:3000', options), null);
  assert.equal(certificateVerificationOrigin('https://localhost', options), null);
  assert.equal(certificateVerificationOrigin('https://127.0.0.1', options), null);
  assert.equal(certificateVerificationOrigin('http://www.artnzuri.com', options), null);
  assert.equal(certificateVerificationOrigin('https://192.168.1.20', options), null);
  assert.equal(certificateVerificationOrigin('https://artnzuri.local', options), null);
  assert.equal(certificateVerificationUrl(number, 'http://localhost:3000', options), null);
  assert.equal(
    certificateVerificationUrl(number, productionOrigin, options),
    `${productionOrigin}/verify/${number}`,
  );
});

test('development still allows localhost verification URLs for local tests', () => {
  assert.equal(
    certificateVerificationUrl(number, 'http://localhost:3000', { nodeEnv: 'test' }),
    `http://localhost:3000/verify/${number}`,
  );
});

test('customer PDF omits fingerprint, UUIDs, storage paths and keeps A4 geometry', async () => {
  const { url, pdf } = await makePdf({
    payload: {
      artworkId: uuid,
      certificateId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      documentStoragePath: 'artwork-documents/secret/path.pdf',
      fingerprintSha256: 'ab'.repeat(32),
    },
  });
  const text = extracted(pdf);
  const raw = pdf.toString('latin1');
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.match(raw, /%%EOF/);
  assert.match(raw, /\/MediaBox \[0 0 595.28 841.89\]/);
  assert.match(text, /ART NZURI/);
  assert.match(text, /CERTIFICATE OF AUTHENTICITY/);
  assert.match(text, /Lotus Grove/);
  assert.match(text, /Studio/);
  assert.match(text, /Natural Pigments/);
  assert.match(text, /30 x 40 cm/);
  assert.match(text, /ANZ-AAAAA-AAAAA-AAAAA-AAAAA-AAAAAA/);
  assert.match(text, /1 April 2026/);
  assert.match(text, /authenticity registry/);
  assert.match(text, /does not independently prove/);
  assert.equal(text.includes(url), true);
  assert.doesNotMatch(text, /SHA-256|fingerprint|REGISTRY FINGERPRINT/i);
  assert.doesNotMatch(raw.slice(0, raw.indexOf('/FontFile2')), /SHA-256|REGISTRY FINGERPRINT/i);
  assert.doesNotMatch(text, /aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/);
  assert.doesNotMatch(text, /bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/);
  assert.doesNotMatch(text, /artwork-documents|secret\/path\.pdf/);
  assert.doesNotMatch(text, /[0-9a-f]{64}/i);
});

test('production PDFs print the canonical HTTPS URL and never localhost', async () => {
  const { url, pdf } = await makePdf({ frontendUrl: productionOrigin });
  const text = extracted(pdf);
  assert.equal(url, `${productionOrigin}/verify/${number}`);
  assert.equal(text.includes(url), true);
  assert.doesNotMatch(text, /localhost|127\.0\.0\.1/);
  assert.match(pdf.toString('latin1'), /https:\/\/www\.artnzuri\.com\/verify\/ANZ-AAAAA-AAAAA-AAAAA-AAAAA-AAAAAA/);
});

test('QR payload matches the printed verification URL', async () => {
  const url = certificateVerificationUrl(number, productionOrigin);
  const modules = await qrModulesForPayload(url);
  const pdf = buildCertificatePdf({
    payload: {
      title: 'Lotus Grove',
      artistName: 'Studio',
      certificateNumber: number,
      issuedAt: '2026-04-01T10:00:00.000Z',
    },
    verifyUrl: url,
    qrModules: modules,
  });
  assert.equal(url, `${productionOrigin}/verify/${number}`);
  assert.equal(extracted(pdf).includes(url), true);
  assert.equal(modules.length > 20, true);
});

test('optional technique, medium and dimensions are omitted when absent', async () => {
  const { pdf } = await makePdf({
    payload: {
      title: 'Lotus Grove',
      artistName: 'Studio',
      medium: '',
      technique: '',
      dimensions: { width: null, height: null, unit: 'cm' },
      certificateNumber: number,
    },
  });
  const text = extracted(pdf);
  assert.match(text, /Lotus Grove/);
  assert.match(text, /Studio/);
  assert.doesNotMatch(text, /MEDIUM|TECHNIQUE|DIMENSIONS/);
  assert.doesNotMatch(text, /not recorded at issuance/i);
});

test('technique is printed only when present', async () => {
  const { pdf } = await makePdf({
    payload: { technique: 'Natural pigment wash' },
  });
  const text = extracted(pdf);
  assert.match(text, /TECHNIQUE/);
  assert.match(text, /Natural pigment wash/);
});
