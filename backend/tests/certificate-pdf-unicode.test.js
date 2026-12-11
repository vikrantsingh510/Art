import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildCertificatePdf, extractCertificatePdfText } from '../src/lib/certificate-pdf.js';
import {
  certificateUnicodeFontPath,
  layoutUnicodeGlyphs,
  loadCertificateUnicodeFont,
} from '../src/lib/pdf-unicode-font.js';
import { qrModulesForPayload } from '../src/lib/qr-code.js';
import { certificateVerificationUrl } from '../src/lib/certificate-verify-url.js';

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const number = 'ANZ-AAAAA-AAAAA-AAAAA-AAAAA-AAAAAA';
const fingerprint = 'ab'.repeat(32);

async function makePdf(payload) {
  const url = certificateVerificationUrl(number, 'http://localhost:3000');
  return buildCertificatePdf({
    payload: {
      certificateNumber: number,
      issuedAt: '2026-04-01T10:00:00.000Z',
      dimensions: { width: '30', height: '40', unit: 'cm' },
      ...payload,
    },
    fingerprintSha256: fingerprint,
    verifyUrl: url,
    qrModules: await qrModulesForPayload(url),
  });
}

test('Noto Sans Devanagari Regular is present under the SIL Open Font License', () => {
  const fontPath = certificateUnicodeFontPath();
  const license = fs.readFileSync(path.join(backendRoot, 'assets/fonts/OFL.txt'), 'utf8');
  const font = loadCertificateUnicodeFont();
  assert.equal(fs.existsSync(fontPath), true);
  assert.equal(fs.readFileSync(fontPath).readUInt32BE(0), 0x00010000);
  assert.match(license, /SIL OPEN FONT LICENSE Version 1\.1/);
  assert.match(license, /Noto Project Authors/);
  assert.equal(font.license, 'SIL Open Font License 1.1');
  assert.equal(font.cmap.has(0x0930), true);
  assert.equal(font.cmap.has(0x0915), true);
  assert.equal(font.cmap.has(0x0041), false);
  const ku = layoutUnicodeGlyphs('कुमार', font);
  const uMatra = ku.find((glyph) => glyph.codePoint === 0x0941);
  assert.equal(uMatra?.isMark, true);
  assert.equal(uMatra.xOffset > 0, true);
});

test('Devanagari names survive PDF generation and text extraction', async () => {
  const pdf = await makePdf({
    title: 'कमल वन',
    artistName: 'राम कुमार',
    medium: 'Natural pigments on handmade paper',
  });
  const text = extractCertificatePdfText(pdf).replace(/\s+/g, ' ');
  const raw = pdf.toString('latin1');
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.match(raw, /%%EOF/);
  assert.match(raw, /\/MediaBox \[0 0 595.28 841.89\]/);
  assert.match(text, /कमल वन/);
  assert.match(text, /राम कुमार/);
  assert.match(text, /Natural pigments on handmade paper/);
  assert.match(text, /Certificate of Authenticity/);
  assert.match(text, /ANZ-AAAAA-AAAAA-AAAAA-AAAAA-AAAAAA/);
  assert.match(text, /http:\/\/localhost:3000\/verify\/ANZ-AAAAA-AAAAA-AAAAA-AAAAA-AAAAAA/);
  assert.match(raw, /ANZCRT\+NotoSansDevanagari/);
  assert.match(raw, /\/Subtype \/Type0/);
  assert.match(raw, /\/Encoding \/Identity-H/);
  assert.doesNotMatch(text, /\?{2,}/);
  assert.equal(text.includes('?'), false);
});

test('mixed Hindi and English text stays selectable without ASCII substitution', async () => {
  const pdf = await makePdf({
    title: 'Lotus Grove कमल वन',
    artistName: 'Studio राम कुमार',
    medium: 'Ink and natural pigments',
  });
  const text = extractCertificatePdfText(pdf).replace(/\s+/g, ' ');
  assert.match(text, /Lotus Grove/);
  assert.match(text, /कमल वन/);
  assert.match(text, /Studio/);
  assert.match(text, /राम कुमार/);
  assert.match(text, /Ink and natural pigments/);
  assert.equal(text.includes('राम कुमार'), true);
  assert.doesNotMatch(pdf.toString('latin1').slice(0, pdf.indexOf('/FontFile2')), /\(राम|\(कमल/);
});

test('Latin-only names, QR URL and A4 geometry remain intact', async () => {
  const pdf = await makePdf({
    title: 'Lotus Grove',
    artistName: 'Studio',
    medium: 'Natural Pigments',
  });
  const text = extractCertificatePdfText(pdf);
  const raw = pdf.toString('latin1');
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.match(raw, /%%EOF/);
  assert.match(raw, /\/MediaBox \[0 0 595.28 841.89\]/);
  assert.match(text, /Lotus Grove/);
  assert.match(text, /Studio/);
  assert.match(text, /Natural Pigments/);
  assert.match(text, /Certificate of Authenticity/);
  assert.match(text, /ANZ-AAAAA-AAAAA-AAAAA-AAAAA-AAAAAA/);
  assert.match(raw, /http:\/\/localhost:3000\/verify\/ANZ-AAAAA-AAAAA-AAAAA-AAAAA-AAAAAA/);
  assert.match(raw, /does not/);
  assert.match(raw, /independently prove the physical history/);
});

test('long Devanagari titles wrap instead of overflowing the A4 content width', async () => {
  const title = 'कमल वन कमल वन कमल वन कमल वन कमल वन कमल वन कमल वन कमल वन';
  const pdf = await makePdf({ title, artistName: 'राम कुमार' });
  const text = extractCertificatePdfText(pdf).replace(/\s+/g, ' ');
  const occurrences = text.split('कमल वन').length - 1;
  assert.equal(occurrences >= 8, true);
  assert.match(text, /राम कुमार/);
});

test('unsupported glyphs stay in ActualText and are not replaced with question marks', async () => {
  const pdf = await makePdf({
    title: 'कमल वन 漢字',
    artistName: 'राम कुमार',
  });
  const text = extractCertificatePdfText(pdf).replace(/\s+/g, ' ');
  const glyphs = layoutUnicodeGlyphs('漢字');
  assert.equal(glyphs.every((glyph) => glyph.missing), true);
  assert.match(text, /कमल वन/);
  assert.match(text, /漢字/);
  assert.doesNotMatch(text, /कमल वन\?/);
});
