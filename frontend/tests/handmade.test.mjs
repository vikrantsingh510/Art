import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  HANDMADE_COPY,
  HANDMADE_PROMISES,
  HANDMADE_ROUTE,
  HANDMADE_SIGNS,
  HANDMADE_VERIFY_HREF,
  HANDMADE_VIEWING_HREF,
  clampHandmadePercent,
  handmadeDividerStyle,
  handmadePercentFromClientX,
  handmadePrintClipPath,
  selectHandmadeIllustrationArtwork,
} from '../lib/handmade.js';
import {
  BUY_WITH_CONFIDENCE_FEATURES,
  BUY_WITH_CONFIDENCE_IMAGE_DIR,
  HOMEPAGE_BUY_WITH_CONFIDENCE,
  liveBuyWithConfidenceFeatures,
  selectBuyWithConfidenceIllustration,
} from '../lib/homepage-buy-with-confidence.js';
import { HOMEPAGE_GALLERY_TECHNOLOGY } from '../lib/homepage-gallery-technology.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('handmade route is public and uses the six signs plus honest promises', () => {
  assert.equal(HANDMADE_ROUTE, '/handmade');
  assert.equal(HANDMADE_VERIFY_HREF, '/verify');
  assert.equal(HANDMADE_VIEWING_HREF, '/live-studio-viewing');
  assert.equal(fs.existsSync(path.join(frontendRoot, 'app/(gallery)/handmade/page.js')), true);

  const page = read('app/(gallery)/handmade/page.js');
  assert.match(page, /title: 'Original or print\?'/);
  assert.match(page, /SiteBreadcrumbs/);
  assert.match(page, /HandmadeCompareSlider/);
  assert.match(page, /HANDMADE_VERIFY_HREF/);
  assert.match(page, /HANDMADE_VIEWING_HREF/);
  assert.match(page, /data-testid="handmade-page"/);
  assert.doesNotMatch(page, /requireAuth|getCurrentUser|notFound\(/);
  assert.doesNotMatch(page, /refund it in full|blockchain|laboratory/);
  assert.doesNotMatch(page, /#handmade|#product-pichwai|#viewing/);

  assert.equal(HANDMADE_COPY.title, 'How to know a work is truly handmade');
  assert.equal(HANDMADE_COPY.kick, 'Buy with confidence');
  assert.match(HANDMADE_COPY.illustrationNote, /not a scientific or laboratory proof/);
  assert.match(HANDMADE_COPY.description, /does not by itself guarantee authenticity/);
  assert.deepEqual(
    HANDMADE_SIGNS.map((item) => item.title),
    [
      'A living line',
      'No dot pattern',
      'Real materials',
      'Small differences',
      'The reverse and edges',
      'Signature and paperwork',
    ],
  );
  assert.deepEqual(
    HANDMADE_PROMISES.map((item) => item.title),
    ['Signed originals', 'Certificate and ledger', 'See it before you buy', 'Authenticity information'],
  );
  assert.match(HANDMADE_PROMISES[1].body, /does not independently prove/);
  assert.match(HANDMADE_PROMISES[2].body, /on this website/);
  assert.match(HANDMADE_PROMISES[2].body, /salon confirms the request/);
  assert.doesNotMatch(HANDMADE_PROMISES[2].body, /calendar is not on this site|write to the salon/);
  assert.match(HANDMADE_PROMISES[3].body, /do not claim/);
  assert.doesNotMatch(JSON.stringify(HANDMADE_PROMISES), /refund it in full/);
  assert.doesNotMatch(read('lib/handmade.js'), /A live studio booking calendar is not on this site yet/);
  assert.doesNotMatch(page, /href=\{?['"]\/contact['"]\}?/);
});

test('comparison slider clip path follows the range and stays within 0–100', () => {
  assert.equal(clampHandmadePercent(50), 50);
  assert.equal(clampHandmadePercent(-12), 0);
  assert.equal(clampHandmadePercent(140), 100);
  assert.equal(clampHandmadePercent('not-a-number'), 50);
  assert.equal(handmadePrintClipPath(35), 'inset(0 0 0 35%)');
  assert.deepEqual(handmadeDividerStyle(35), { left: '35%' });

  const slider = read('components/handmade-compare-slider.js');
  assert.match(slider, /type="range"/);
  assert.match(slider, /aria-label=\{HANDMADE_COPY\.sliderLabel\}/);
  assert.match(slider, /handmadePrintClipPath/);
  assert.match(slider, /onKeyDown/);
  assert.match(slider, /onPointerDown/);
  assert.match(slider, /onPointerMove/);
  assert.match(slider, /role="slider"/);
  assert.match(slider, /Educational illustration/);
  assert.equal(handmadePercentFromClientX(50, { left: 0, width: 100 }), 50);
  assert.equal(handmadePercentFromClientX(-20, { left: 0, width: 100 }), 0);
  assert.equal(handmadePercentFromClientX(200, { left: 0, width: 100 }), 100);
  assert.doesNotMatch(slider, /svg|art\(P\[/);
});

test('handmade illustration uses catalogue photography when a storefront image exists', () => {
  const withImage = {
    id: '506b0baa-f6e2-4d19-9922-7979b314fa69',
    title: 'Lotus Grove',
    images: [{ storagePath: '506b0baa-f6e2-4d19-9922-7979b314fa69/1-moment.jpg', isPrimary: true }],
  };
  assert.equal(selectHandmadeIllustrationArtwork([withImage])?.id, withImage.id);
  assert.equal(selectHandmadeIllustrationArtwork([{ id: 'pichwai-0', title: 'SVG stand-in' }]), null);
  assert.equal(selectBuyWithConfidenceIllustration([withImage])?.id, withImage.id);
  assert.equal(selectHandmadeIllustrationArtwork([]), null);

  const page = read('app/(gallery)/handmade/page.js');
  assert.match(page, /selectHandmadeIllustrationArtwork/);
  assert.match(page, /listArtworks/);
  assert.doesNotMatch(page, /pichwai-0|tanjore-1|#product-/);
});

test('Buy with Confidence homepage section shows only the live tiles in product order', () => {
  assert.equal(HOMEPAGE_BUY_WITH_CONFIDENCE.kick, 'Buy with confidence');
  assert.equal(HOMEPAGE_BUY_WITH_CONFIDENCE.title, 'Technology that proves every work is handmade');
  assert.equal(
    HOMEPAGE_BUY_WITH_CONFIDENCE.description,
    'Inspect, verify and see each original for yourself, from anywhere in the world.',
  );
  assert.equal(BUY_WITH_CONFIDENCE_FEATURES.length, 8);
  assert.deepEqual(
    liveBuyWithConfidenceFeatures().map((item) => [item.id, item.href, item.cta]),
    [
      ['signs-of-the-hand', '/signs-of-the-hand', 'See the signs'],
      ['authenticity-ledger', '/authenticity-ledger', 'Inspect a ledger'],
      ['original-or-print', '/handmade', 'Learn the signs'],
    ],
  );
  assert.deepEqual(
    liveBuyWithConfidenceFeatures({ viewingRequestAvailable: true }).map((item) => [item.id, item.href, item.cta]),
    [
      ['signs-of-the-hand', '/signs-of-the-hand', 'See the signs'],
      ['authenticity-ledger', '/authenticity-ledger', 'Inspect a ledger'],
      ['live-studio-viewing', '/live-studio-viewing', 'Book a viewing'],
      ['original-or-print', '/handmade', 'Learn the signs'],
    ],
  );
  for (const feature of BUY_WITH_CONFIDENCE_FEATURES) {
    if (feature.id === 'original-or-print') {
      assert.equal(feature.href, HANDMADE_ROUTE);
    } else if (feature.id === 'signs-of-the-hand') {
      assert.equal(feature.href, '/signs-of-the-hand');
    } else if (feature.id === 'authenticity-ledger') {
      assert.equal(feature.href, '/authenticity-ledger');
    } else if (feature.id === 'live-studio-viewing') {
      assert.equal(feature.href, '/live-studio-viewing');
    } else if (feature.id === 'commission-an-artist') {
      assert.equal(feature.href, '/commission-an-artist');
    } else if (feature.id === 'art-dna') {
      assert.equal(feature.href, '/art-dna');
    } else {
      assert.equal('href' in feature, false);
    }
  }

  const section = read('components/homepage-buy-with-confidence.js');
  const data = read('lib/homepage-buy-with-confidence.js');
  const home = read('app/(gallery)/(salon)/page.js');
  const gallery = read('components/homepage-gallery-technology.js');
  assert.match(section, /liveBuyWithConfidenceFeatures\(\{/);
  assert.match(section, /data-count=\{features\.length\}/);
  assert.match(section, /data-confidence-feature=\{feature\.id\}/);
  assert.match(section, /Proof of the hand/);
  assert.match(section, /\{feature\.cta\}/);
  assert.match(data, /cta: 'Learn the signs'/);
  assert.match(data, /href: HANDMADE_ROUTE/);
  assert.doesNotMatch(section, /Signs of the hand|Art DNA|Raking light/);
  assert.match(home, /HomepageBuyWithConfidence/);
  assert.match(home, /HomepageGalleryTechnology/);
  assert.doesNotMatch(home, /selectBuyWithConfidenceIllustration|illustrationArtwork/);
  const illustrationSrcs = BUY_WITH_CONFIDENCE_FEATURES.map((feature) => feature.imageSrc);
  assert.equal(new Set(illustrationSrcs).size, BUY_WITH_CONFIDENCE_FEATURES.length);
  for (const feature of BUY_WITH_CONFIDENCE_FEATURES) {
    assert.match(feature.imageSrc, new RegExp(`^${BUY_WITH_CONFIDENCE_IMAGE_DIR}/${feature.id}\\.png$`));
    assert.ok(feature.imageAlt);
    assert.ok(
      fs.existsSync(path.join(frontendRoot, 'public', feature.imageSrc.replace(/^\//, ''))),
      `missing ${feature.imageSrc}`,
    );
  }
  assert.match(section, /feature\.imageSrc/);
  assert.doesNotMatch(section, /illustrationArtwork|artworkStorefrontImageUrl/);
  const buyIndex = home.indexOf('<HomepageBuyWithConfidence');
  const toolsIndex = home.indexOf('<HomepageGalleryTechnology');
  const houseIndex = home.indexOf('The house');
  assert.ok(houseIndex > 0 && buyIndex > houseIndex && buyIndex < toolsIndex);
  assert.equal(HOMEPAGE_GALLERY_TECHNOLOGY.kick, 'Gallery technology');
  assert.doesNotMatch(gallery, /Buy with confidence|original-or-print|HANDMADE_ROUTE/);
  assert.doesNotMatch(home, /#handmade|#product-tanjore|#certificate-/);
});

test('handmade and confidence styles cover slider, dark cards and reduced motion', () => {
  const styles = read('app/globals.css');
  const prototype = fs.readFileSync(
    path.resolve(frontendRoot, '../design-reference/art-nzuri/index.html'),
    'utf8',
  );
  assert.match(styles, /\.home-confidence-card \{/);
  assert.match(styles, /\.handmade-compare-stage \{/);
  assert.match(styles, /\.handmade-compare-dots \{/);
  assert.match(styles, /accent-color: var\(--color-gold\)/);
  assert.match(styles, /prefers-reduced-motion: reduce[\s\S]*\.home-confidence-card/);
  assert.match(styles, /prefers-reduced-motion: reduce[\s\S]*\.handmade-compare-photo/);
  assert.match(styles, /\.home-confidence-grid \{\s*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/);
  assert.match(prototype, /function handmade\(/);
  assert.match(prototype, /const onlyBand=/);
});
