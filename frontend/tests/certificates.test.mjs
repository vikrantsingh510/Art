import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  isCertificateNumber,
  normalizeCertificateNumber,
  VERIFICATION_DISCLAIMER,
  verificationStateFromError,
} from '../lib/certificate-verify.js';
import { HOMEPAGE_GALLERY_TECHNOLOGY_FEATURES } from '../lib/homepage-gallery-technology.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('homepage verify tile links to the public verification route', () => {
  const feature = HOMEPAGE_GALLERY_TECHNOLOGY_FEATURES.find((item) => item.id === 'verify-certificate');
  assert.equal(feature.href, '/verify');
  assert.match(read('components/homepage-gallery-technology.js'), /href=\{href\}/);
});

test('public verification pages cover valid, revoked, not-found and unavailable states', () => {
  const page = read('app/(gallery)/verify/page.js');
  const destination = read('app/(gallery)/verify/[certificateNumber]/page.js');
  const panel = read('components/certificate-verify-panel.js');
  const loading = read('app/(gallery)/verify/[certificateNumber]/loading.js');
  const field = read('components/ui.js');
  const styles = read('app/globals.css');
  assert.match(page, /Verify a certificate/);
  assert.match(page, /Art Nzuri/);
  assert.match(destination, /verifyCertificate/);
  assert.match(loading, /Checking the registry/);
  assert.match(panel, /Certificate number/);
  assert.match(panel, /htmlFor=\{fieldId\}/);
  assert.match(panel, /id=\{fieldId\}/);
  assert.match(panel, /name="certificateNumber"/);
  assert.match(panel, /className="certificate-verify-number-input"/);
  assert.match(panel, /value=\{value\}/);
  assert.match(panel, /onSubmit=\{onSubmit\}/);
  assert.match(panel, /type="submit"/);
  assert.match(panel, /Enter a complete Art Nzuri certificate number/);
  assert.match(panel, /Valid registry record/);
  assert.match(panel, /Revoked certificate/);
  assert.match(panel, /Certificate not found/);
  assert.match(panel, /Verification unavailable/);
  assert.match(panel, /VERIFICATION_DISCLAIMER/);
  assert.doesNotMatch(panel, /className="input"/);
  assert.doesNotMatch(panel, /prove the physical/);
  assert.match(field, /htmlFor/);
  assert.match(styles, /\.certificate-verify-number-input \{/);
  assert.match(styles, /border: 1px solid var\(--line\)/);
  assert.match(styles, /background: var\(--paper\)/);
  assert.match(styles, /min-height: 3rem/);
  assert.match(VERIFICATION_DISCLAIMER, /does not independently prove/);
  assert.match(VERIFICATION_DISCLAIMER, /does not publish a complete ownership chain/);
});

test('certificate numbers are normalised and invalid API errors map to public states', () => {
  assert.equal(
    normalizeCertificateNumber(' anz-00000-00000-00000-00000-000000 '),
    'ANZ-00000-00000-00000-00000-000000',
  );
  assert.equal(isCertificateNumber('ANZ-00000-00000-00000-00000-000000'), true);
  assert.equal(isCertificateNumber('AN-1'), false);
  assert.equal(verificationStateFromError({ status: 404 }), 'NOT_FOUND');
  assert.equal(verificationStateFromError({ status: 503 }), 'UNAVAILABLE');
  assert.equal(verificationStateFromError({ status: 429 }), 'UNAVAILABLE');
});

test('admin certificate panel can issue, revoke, show history and download through authorized APIs', () => {
  const panel = read('components/artwork-certificate-panel.js');
  const edit = read('app/admin/artworks/[id]/edit/page.js');
  const apiClient = read('lib/api-client.js');
  assert.match(edit, /ArtworkCertificatePanel/);
  assert.match(edit, /adminArtworkCertificate/);
  assert.match(panel, /Issue certificate/);
  assert.match(panel, /Revoke certificate/);
  assert.match(panel, /Reissue certificate/);
  assert.match(panel, /Download PDF/);
  assert.match(panel, /pendingButtonProps/);
  assert.match(panel, /certificate-admin-history/);
  assert.match(panel, /certificate-admin-reason/);
  assert.match(panel, /htmlFor="certificate-revocation-reason"/);
  assert.match(panel, /className="field-input"/);
  assert.match(panel, /Why is this certificate being revoked\?/);
  assert.doesNotMatch(panel, /className="input"/);
  assert.match(apiClient, /adminIssueArtworkCertificate/);
  assert.match(apiClient, /adminRevokeCertificate/);
  assert.match(apiClient, /adminDownloadCertificateDocument/);
  assert.match(apiClient, /requestBlob/);
  assert.doesNotMatch(panel, /service_role|SERVICE_ROLE|NEXT_PUBLIC_.*SERVICE/);
  assert.doesNotMatch(apiClient, /service_role|SERVICE_ROLE/);
});

test('Phase 1 zoom, Phase 2 Art Finder and prototype HTML remain untouched by certificates', () => {
  const gallery = read('components/artwork-gallery.js');
  const styles = read('app/globals.css');
  const finder = read('lib/art-finder.js');
  const prototype = fs.readFileSync(
    path.resolve(frontendRoot, '../design-reference/art-nzuri/index.html'),
    'utf8',
  );
  assert.match(gallery, /ArtworkMagnifier/);
  assert.match(styles, /artwork-lightbox-backdrop[\s\S]*#1f1519/);
  assert.match(finder, /ART_FINDER_BUDGET_OPTIONS|budget/);
  assert.match(prototype, /function verify\(/);
});
