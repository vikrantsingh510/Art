import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  BUY_WITH_CONFIDENCE_FEATURES,
  handSignsHomepageHref,
  liveBuyWithConfidenceFeatures,
} from '../lib/homepage-buy-with-confidence.js';
import { HANDMADE_ROUTE } from '../lib/handmade.js';
import {
  GUIDED_LOOK_FULL_REGION,
  clampGuidedLookRegion,
} from '../lib/guided-look.js';
import {
  SIGNS_EDITORIAL_POSITIONS,
  SIGNS_FOCUS_SPAN,
  SIGNS_FOCUS_ZOOM,
  SIGNS_OF_THE_HAND_COPY,
  SIGNS_OF_THE_HAND_ROUTE,
  clampSignsIndex,
  clampSignsPercent,
  hotspotToSignsRegion,
  selectSignsOfTheHandArtwork,
  signsArtworkHref,
  signsLightboxFocus,
  signsOfTheHandAnnotations,
  signsRegionForIndex,
  wrapSignsIndex,
} from '../lib/signs-of-the-hand.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

const publishedArtwork = {
  id: '506b0baa-f6e2-4d19-9922-7979b314fa69',
  title: 'Lotus Grove',
  medium: 'Oil on canvas',
  images: [{ storagePath: '506b0baa-f6e2-4d19-9922-7979b314fa69/1-moment.jpg', isPrimary: true }],
  handSigns: {
    available: true,
    points: [{
      id: 'point-1',
      key: 'living-line',
      x: 30,
      y: 52,
      title: 'A living line',
      body: 'Outlines swell with the brush on this original. This marker does not prove a specific brushstroke.',
    }],
  },
};

test('signs of the hand route is public and educational', () => {
  assert.equal(SIGNS_OF_THE_HAND_ROUTE, '/signs-of-the-hand');
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/signs-of-the-hand/page.js')), true);
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/signs-of-the-hand/loading.js')), true);

  const page = read('app/(gallery)/signs-of-the-hand/page.js');
  assert.match(page, /title: 'Signs of the hand'/);
  assert.match(page, /SiteBreadcrumbs/);
  assert.match(page, /SignsOfTheHandStage/);
  assert.match(page, /EmptyState/);
  assert.match(page, /ErrorState/);
  assert.match(page, /data-testid="signs-of-the-hand-page"/);
  assert.doesNotMatch(page, /requireAuth|getCurrentUser|notFound\(/);
  assert.doesNotMatch(page, /refund it in full|blockchain|laboratory authentication/);
  assert.doesNotMatch(page, /#product-tanjore|#handmade|pichwai-0|art\(P\[/);
  assert.match(SIGNS_OF_THE_HAND_COPY.description, /not automated scientific authentication/);
  assert.match(SIGNS_OF_THE_HAND_COPY.illustrationNote, /artwork-specific/);
});

test('editorial hotspot coordinates stay documented percentages within 0–100', () => {
  assert.equal(SIGNS_EDITORIAL_POSITIONS.length, 5);
  assert.equal(clampSignsPercent(-4), 0);
  assert.equal(clampSignsPercent(140), 100);
  assert.equal(clampSignsPercent('nope'), 50);
  assert.equal(clampSignsIndex(2, 5), 2);
  assert.equal(clampSignsIndex(9, 5), 4);
  assert.equal(wrapSignsIndex(-1, 5), 4);
  const region = hotspotToSignsRegion(30, 52, SIGNS_FOCUS_SPAN);
  assert.deepEqual(region, clampGuidedLookRegion({
    x: 0.3 - SIGNS_FOCUS_SPAN / 2,
    y: 0.52 - SIGNS_FOCUS_SPAN / 2,
    width: SIGNS_FOCUS_SPAN,
    height: SIGNS_FOCUS_SPAN,
  }));
  assert.equal(signsRegionForIndex([], 0).width, GUIDED_LOOK_FULL_REGION.width);
  assert.equal(SIGNS_FOCUS_ZOOM, 3.2);
  assert.deepEqual(signsLightboxFocus({ x: 30, y: 52 }), { x: 30, y: 52, factor: 3.2 });
  assert.equal(signsLightboxFocus(null), null);
});

test('annotations use published artwork-specific points and stay empty without them', () => {
  assert.equal(selectSignsOfTheHandArtwork([publishedArtwork])?.id, publishedArtwork.id);
  assert.equal(selectSignsOfTheHandArtwork([{ id: 'tanjore-1', title: 'SVG stand-in' }]), null);
  assert.equal(selectSignsOfTheHandArtwork([{ ...publishedArtwork, handSigns: null }]), null);
  assert.equal(signsArtworkHref(publishedArtwork), `/artwork/${publishedArtwork.id}`);
  assert.equal(signsArtworkHref({ id: 'tanjore-1' }), null);
  assert.equal(handSignsHomepageHref(publishedArtwork), `/artwork/${publishedArtwork.id}#signs-of-the-hand`);
  assert.equal(handSignsHomepageHref({ ...publishedArtwork, handSigns: null }), null);

  const generic = signsOfTheHandAnnotations({ title: 'Untitled' });
  assert.deepEqual(generic, []);
  assert.doesNotMatch(JSON.stringify(generic), /gold leaf|gesso|signature matches/i);

  const oil = signsOfTheHandAnnotations(publishedArtwork);
  assert.equal(oil.length, 1);
  assert.equal(oil[0].title, 'A living line');
  assert.equal(oil[0].source, 'artwork');
  assert.equal(oil[0].x, 30);
  assert.match(oil[0].body, /does not prove a specific brushstroke/);

  const draftOnly = signsOfTheHandAnnotations({
    ...publishedArtwork,
    handSigns: { available: false, points: [{ title: 'Draft', body: 'Hidden', x: 10, y: 10 }] },
  });
  assert.deepEqual(draftOnly, []);
});

test('stage opens a zoom lightbox on click and has no hover magnifier', () => {
  const stage = read('components/signs-of-the-hand-stage.js');
  const zoom = read('components/artwork-lightbox-zoom.js');
  assert.doesNotMatch(stage, /ArtworkMagnifier/);
  assert.match(stage, /ArtworkLightboxZoom/);
  assert.match(stage, /createPortal/);
  assert.match(stage, /focusPercent/);
  assert.match(stage, /role="dialog"/);
  assert.match(stage, /aria-modal="true"/);
  assert.match(stage, /data-testid="signs-of-the-hand-lightbox"/);
  assert.match(stage, /onKeyDown/);
  assert.match(stage, /ArrowRight/);
  assert.match(stage, /role="listbox"/);
  assert.match(stage, /aria-pressed/);
  assert.match(stage, /aria-haspopup="dialog"/);
  assert.match(stage, /SIGNS_OF_THE_HAND_COPY\.hotspotLabelPrefix/);
  assert.match(zoom, /focusPercent = null/);
  assert.match(read('app/globals.css'), /\.signs-lightbox-caption/);
  assert.match(read('app/globals.css'), /\.signs-lightbox \{[\s\S]*background:\s*#0d070fef/);
  assert.doesNotMatch(stage, /guidedLookTransformStyle|ArtworkMagnifier|Show the whole work/);
  assert.doesNotMatch(stage, /className="hands"|className=\{\`hands/);
  assert.doesNotMatch(stage, /svg|art\(P\[/);
});

test('homepage publishes Signs of the Hand with the other live Buy with Confidence tiles', () => {
  assert.deepEqual(
    liveBuyWithConfidenceFeatures().map((item) => [item.id, item.href]),
    [
      ['signs-of-the-hand', SIGNS_OF_THE_HAND_ROUTE],
      ['authenticity-ledger', '/authenticity-ledger'],
      ['original-or-print', HANDMADE_ROUTE],
    ],
  );
  assert.deepEqual(
    liveBuyWithConfidenceFeatures({
      viewingRequestAvailable: true,
      handSignsArtworkHref: `/artwork/${publishedArtwork.id}#signs-of-the-hand`,
    }).map((item) => [item.id, item.href]),
    [
      ['signs-of-the-hand', `/artwork/${publishedArtwork.id}#signs-of-the-hand`],
      ['authenticity-ledger', '/authenticity-ledger'],
      ['live-studio-viewing', '/live-studio-viewing'],
      ['original-or-print', HANDMADE_ROUTE],
    ],
  );
  assert.equal(
    BUY_WITH_CONFIDENCE_FEATURES.find((item) => item.id === 'signs-of-the-hand').href,
    SIGNS_OF_THE_HAND_ROUTE,
  );
  assert.equal(
    BUY_WITH_CONFIDENCE_FEATURES.find((item) => item.id === 'original-or-print').href,
    HANDMADE_ROUTE,
  );
  for (const feature of BUY_WITH_CONFIDENCE_FEATURES) {
    if (
      feature.id === 'signs-of-the-hand'
      || feature.id === 'authenticity-ledger'
      || feature.id === 'live-studio-viewing'
      || feature.id === 'original-or-print'
      || feature.id === 'commission-an-artist'
      || feature.id === 'art-dna'
    ) {
      continue;
    }
    assert.equal('href' in feature, false);
  }

  const home = read('app/(gallery)/(salon)/page.js');
  const data = read('lib/homepage-buy-with-confidence.js');
  const handmade = read('app/(gallery)/handmade/page.js');
  const gallery = read('components/homepage-gallery-technology.js');
  const zoom = read('lib/artwork-zoom.js');
  const finder = read('components/art-finder-modal.js');
  const verify = read('app/(gallery)/verify/page.js');
  const prototype = fs.readFileSync(
    path.resolve(frontendRoot, '../design-reference/art-nzuri/index.html'),
    'utf8',
  );
  assert.match(data, /href: SIGNS_OF_THE_HAND_ROUTE/);
  assert.match(home, /handSigns: 'available'/);
  assert.match(home, /handSignsArtworkHref/);
  assert.match(home, /HomepageBuyWithConfidence/);
  assert.match(handmade, /HandmadeCompareSlider/);
  assert.doesNotMatch(gallery, /signs-of-the-hand|SIGNS_OF_THE_HAND_ROUTE/);
  assert.match(zoom, /'\.hands'/);
  assert.match(finder, /ArtFinder/);
  assert.match(verify, /CertificateVerifyPanel/);
  assert.match(prototype, /data-act="handsgo"|act=='handsgo'/);
  assert.match(prototype, /function hands\(/);
  assert.match(read('app/globals.css'), /prefers-reduced-motion: reduce[\s\S]*\.signs-hotspot/);
  assert.match(read('app/globals.css'), /\.home-confidence-grid\[data-count="2"\]/);
  const pdp = read('app/(gallery)/artwork/[id]/page.js');
  const manager = read('components/artwork-hand-signs-manager.js');
  assert.match(pdp, /ArtworkHandSigns/);
  assert.match(manager, /replaceArtworkHandSigns/);
  assert.match(read('components/signs-of-the-hand-stage.js'), /signs-of-the-hand-empty/);
});
