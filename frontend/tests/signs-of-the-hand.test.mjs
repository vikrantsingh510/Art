import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  BUY_WITH_CONFIDENCE_FEATURES,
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
  assert.match(SIGNS_OF_THE_HAND_COPY.illustrationNote, /editorially/);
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

test('annotations use catalogue photography and do not invent gold leaf or signatures', () => {
  assert.equal(selectSignsOfTheHandArtwork([publishedArtwork])?.id, publishedArtwork.id);
  assert.equal(selectSignsOfTheHandArtwork([{ id: 'tanjore-1', title: 'SVG stand-in' }]), null);
  assert.equal(signsArtworkHref(publishedArtwork), `/artwork/${publishedArtwork.id}`);
  assert.equal(signsArtworkHref({ id: 'tanjore-1' }), null);

  const generic = signsOfTheHandAnnotations({ title: 'Untitled' });
  assert.deepEqual(
    generic.map((item) => item.title),
    ['A living line', 'Small differences', 'Continuous pigment', 'The painted surface', 'Edges and paperwork'],
  );
  assert.equal(generic.every((item) => item.source === 'editorial'), true);
  assert.doesNotMatch(JSON.stringify(generic), /gold leaf|gesso|signature matches/i);
  assert.match(generic[4].body, /does not claim a signature is visible/);

  const oil = signsOfTheHandAnnotations(publishedArtwork);
  assert.equal(oil[3].title, 'Catalogued materials');
  assert.match(oil[3].body, /Oil on canvas/);
  assert.match(oil[3].body, /do not claim laboratory identification/);

  const gilt = signsOfTheHandAnnotations({ medium: 'Gold leaf on gesso' });
  assert.equal(gilt[3].title, 'Catalogued gold or relief');
  assert.match(gilt[3].body, /does not confirm gold leaf/);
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
    liveBuyWithConfidenceFeatures().map((item) => item.id),
    ['signs-of-the-hand', 'authenticity-ledger', 'original-or-print'],
  );
  assert.deepEqual(
    liveBuyWithConfidenceFeatures({ viewingRequestAvailable: true }).map((item) => item.id),
    ['signs-of-the-hand', 'authenticity-ledger', 'live-studio-viewing', 'original-or-print'],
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
});
