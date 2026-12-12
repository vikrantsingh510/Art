import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  AUTHENTICITY_LEDGER_CAPABILITIES,
  AUTHENTICITY_LEDGER_COPY,
  AUTHENTICITY_LEDGER_EXPLAINERS,
  AUTHENTICITY_LEDGER_ROUTE,
  AUTHENTICITY_LEDGER_VERIFY_HREF,
  SAMPLE_LEDGER_ENTRIES,
  SAMPLE_LEDGER_GENESIS,
  SAMPLE_LEDGER_TAMPER_BY,
  abbreviateSampleFingerprint,
  buildSampleLedgerChain,
  sampleLedgerStatusCopy,
  serializeSampleLedgerEntry,
  sha256HexUtf8,
  tamperSampleLedgerChain,
  verifySampleLedgerChain,
} from '../lib/authenticity-ledger.js';
import {
  BUY_WITH_CONFIDENCE_FEATURES,
  liveBuyWithConfidenceFeatures,
} from '../lib/homepage-buy-with-confidence.js';
import { HANDMADE_ROUTE } from '../lib/handmade.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('authenticity ledger route is public and honest about the house registry', () => {
  assert.equal(AUTHENTICITY_LEDGER_ROUTE, '/authenticity-ledger');
  assert.equal(AUTHENTICITY_LEDGER_VERIFY_HREF, '/verify');
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/authenticity-ledger/page.js')), true);
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/authenticity-ledger/loading.js')), true);

  const page = read('app/(gallery)/authenticity-ledger/page.js');
  assert.match(page, /title: 'Authenticity ledger'/);
  assert.match(page, /SiteBreadcrumbs/);
  assert.match(page, /AuthenticityLedgerDemo/);
  assert.match(page, /CertificateVerifyPanel/);
  assert.match(page, /AUTHENTICITY_LEDGER_VERIFY_HREF/);
  assert.match(page, /data-testid="authenticity-ledger-page"/);
  assert.doesNotMatch(page, /requireAuth|getCurrentUser|notFound\(/);
  assert.match(AUTHENTICITY_LEDGER_COPY.description, /not blockchain/);
  assert.match(AUTHENTICITY_LEDGER_EXPLAINERS[0].body, /not a public blockchain/);
  assert.doesNotMatch(AUTHENTICITY_LEDGER_COPY.description, /on-chain|smart contract|NFT/);
  assert.match(AUTHENTICITY_LEDGER_COPY.demoDisclosure, /not actual artwork history/);
  assert.match(AUTHENTICITY_LEDGER_COPY.lookupNote, /does not publish an ownership chain/);
  assert.equal(AUTHENTICITY_LEDGER_EXPLAINERS.length, 6);
  assert.equal(AUTHENTICITY_LEDGER_CAPABILITIES.length, 4);
  assert.match(AUTHENTICITY_LEDGER_CAPABILITIES[3].body, /not internal fingerprints/);
});

test('sample hash chain verifies, fails after tamper, and restores', async () => {
  assert.equal(SAMPLE_LEDGER_GENESIS, '0'.repeat(64));
  assert.equal(SAMPLE_LEDGER_ENTRIES.length, 4);
  assert.equal(serializeSampleLedgerEntry(SAMPLE_LEDGER_ENTRIES[0]), serializeSampleLedgerEntry({
    ...SAMPLE_LEDGER_ENTRIES[0],
  }));
  const digest = await sha256HexUtf8('art-nzuri-sample');
  assert.match(digest, /^[0-9a-f]{64}$/);
  assert.equal(abbreviateSampleFingerprint(digest), `${digest.slice(0, 10)}…${digest.slice(-6)}`);

  const chain = await buildSampleLedgerChain();
  assert.equal(chain.length, 4);
  assert.equal(chain[0].prev, SAMPLE_LEDGER_GENESIS);
  assert.equal(chain[1].prev, chain[0].hash);
  const passed = await verifySampleLedgerChain(chain);
  assert.deepEqual(passed, { ok: true, badIndex: null });
  assert.match(sampleLedgerStatusCopy(passed), /Nothing in this illustration has been altered/);

  const tampered = tamperSampleLedgerChain(chain);
  assert.equal(tampered[0].by, SAMPLE_LEDGER_TAMPER_BY);
  assert.equal(tampered[0].hash, chain[0].hash);
  assert.notEqual(tampered[0].by, chain[0].by);
  const failed = await verifySampleLedgerChain(tampered);
  assert.equal(failed.ok, false);
  assert.equal(failed.badIndex, 0);
  assert.match(sampleLedgerStatusCopy(failed), /Sample record 1/);

  const restored = await buildSampleLedgerChain();
  assert.equal((await verifySampleLedgerChain(restored)).ok, true);
  assert.equal(restored[0].by, SAMPLE_LEDGER_ENTRIES[0].by);
});

test('demo stays in the browser and never touches the certificate API', () => {
  const demo = read('components/authenticity-ledger-demo.js');
  const page = read('app/(gallery)/authenticity-ledger/page.js');
  const lib = read('lib/authenticity-ledger.js');
  assert.match(demo, /buildSampleLedgerChain/);
  assert.match(demo, /tamperSampleLedgerChain/);
  assert.match(demo, /verifySampleLedgerChain/);
  assert.match(lib, /crypto\.subtle/);
  assert.match(demo, /data-testid="authenticity-ledger-demo"/);
  assert.match(demo, /data-testid="authenticity-ledger-status"/);
  assert.match(demo, /AUTHENTICITY_LEDGER_COPY\.demoDisclosure/);
  assert.match(demo, /role="note"/);
  assert.match(demo, /aria-live="polite"/);
  assert.doesNotMatch(demo, /createBrowserArtApi|api\.|fetch\(|verifyCertificate|adminCertificate|fingerprintSha256/);
  assert.doesNotMatch(page, /listArtworks|issueCertificate|revokeCertificate/);
  assert.doesNotMatch(lib, /\/api\/v1\/certificates|fingerprintPayload|storagePath/);
  assert.doesNotMatch(lib, /tanjore-1|pichwai-0|#certificate-/);
  assert.match(lib, /not the production certificate verification algorithm/);
});

test('homepage publishes Buy with Confidence tiles in product order', () => {
  assert.deepEqual(
    liveBuyWithConfidenceFeatures().map((item) => [item.id, item.href, item.cta]),
    [
      ['signs-of-the-hand', '/signs-of-the-hand', 'See the signs'],
      ['authenticity-ledger', AUTHENTICITY_LEDGER_ROUTE, 'Inspect a ledger'],
      ['original-or-print', HANDMADE_ROUTE, 'Learn the signs'],
    ],
  );
  assert.deepEqual(
    liveBuyWithConfidenceFeatures({ viewingRequestAvailable: true }).map((item) => [item.id, item.href, item.cta]),
    [
      ['signs-of-the-hand', '/signs-of-the-hand', 'See the signs'],
      ['authenticity-ledger', AUTHENTICITY_LEDGER_ROUTE, 'Inspect a ledger'],
      ['live-studio-viewing', '/live-studio-viewing', 'Book a viewing'],
      ['original-or-print', HANDMADE_ROUTE, 'Learn the signs'],
    ],
  );
  for (const feature of BUY_WITH_CONFIDENCE_FEATURES) {
    if (feature.id === 'signs-of-the-hand' || feature.id === 'authenticity-ledger' || feature.id === 'live-studio-viewing' || feature.id === 'original-or-print' || feature.id === 'commission-an-artist' || feature.id === 'art-dna') {
      continue;
    }
    assert.equal('href' in feature, false);
  }

  const data = read('lib/homepage-buy-with-confidence.js');
  const home = read('app/(gallery)/(salon)/page.js');
  const gallery = read('components/homepage-gallery-technology.js');
  const zoom = read('lib/artwork-zoom.js');
  const finder = read('components/art-finder-modal.js');
  const verify = read('app/(gallery)/verify/page.js');
  const prototype = fs.readFileSync(
    path.resolve(frontendRoot, '../design-reference/art-nzuri/index.html'),
    'utf8',
  );
  const ledgerCard = BUY_WITH_CONFIDENCE_FEATURES.find((item) => item.id === 'authenticity-ledger');
  assert.match(ledgerCard.description, /numbered certificate/);
  assert.match(ledgerCard.description, /illustration/);
  assert.doesNotMatch(ledgerCard.description, /digital fingerprints|ownership|provenance chain|the chain shows it/);
  assert.equal(AUTHENTICITY_LEDGER_VERIFY_HREF, '/verify');
  assert.match(AUTHENTICITY_LEDGER_COPY.demoKick, /Illustrative demonstration/);
  assert.match(AUTHENTICITY_LEDGER_COPY.demoModelNote, /not the production certificate verification algorithm/);
  assert.match(data, /href: AUTHENTICITY_LEDGER_ROUTE/);
  assert.match(home, /HomepageBuyWithConfidence/);
  assert.doesNotMatch(gallery, /authenticity-ledger|AUTHENTICITY_LEDGER_ROUTE/);
  assert.match(zoom, /'\.hands'/);
  assert.match(finder, /ArtFinder/);
  assert.match(verify, /CertificateVerifyPanel/);
  assert.match(prototype, /function ledgerChain\(/);
  assert.match(prototype, /function ledgerTamper\(/);
  assert.match(read('app/globals.css'), /\.home-confidence-grid\[data-count="3"\]/);
  assert.match(read('app/globals.css'), /\.home-confidence-grid\[data-count="4"\]/);
  assert.match(read('app/globals.css'), /prefers-reduced-motion: reduce[\s\S]*\.ledger-demo-list/);
});
