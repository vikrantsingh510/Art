import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  PDP_CARE_COPY,
  PDP_CERTIFICATE_COPY,
  PDP_EDITION_COPY,
  PDP_FRAMING_INCLUDED_ID,
  PDP_FRAMING_NOTE,
  PDP_RELATED_LIMIT,
  PDP_SHIPPING_COPY,
  PDP_WALL_FRAGMENT,
  galleryThumbLabel,
  isStorefrontRelatedCandidate,
  pdpAboutText,
  pdpArtistExperience,
  pdpArtistName,
  pdpArtistSlug,
  pdpArtistSubtitle,
  pdpArtformHref,
  pdpArtformLabel,
  pdpDetailRows,
  pdpDispatchCopy,
  pdpEyebrow,
  pdpFramingOptions,
  pdpListenText,
  pdpRegionLabel,
  pdpTrustItems,
  selectRelatedArtworks,
} from '../lib/artwork-pdp.js';
import { HANDMADE_ROUTE, HANDMADE_VERIFY_HREF } from '../lib/handmade.js';
import { AUTHENTICITY_LEDGER_ROUTE } from '../lib/authenticity-ledger.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

function artworkFixture(overrides = {}) {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    title: 'Lotus Pond',
    status: 'published',
    isPurchasable: true,
    artistName: 'Meera',
    artist: { slug: 'meera', name: 'Meera' },
    artforms: [{ slug: 'pichwai', name: 'Pichwai' }],
    medium: 'Natural pigments',
    yearCreated: 2020,
    width: 90,
    height: 120,
    dimensionUnit: 'cm',
    story: 'Painted in Nathdwara.',
    moodTags: ['serene'],
    suitableRooms: ['Living room'],
    pricePaise: 12500000,
    ...overrides,
  };
}

test('PDP helpers use catalogued fields and do not invent provenance', () => {
  const artwork = artworkFixture();
  const artist = { name: 'Meera', slug: 'meera', location: 'Nathdwara' };

  assert.equal(pdpArtformLabel(artwork), 'Pichwai');
  assert.equal(pdpArtformHref(artwork), '/explore?artform=pichwai');
  assert.equal(pdpEyebrow(artwork, artist), 'Pichwai · Nathdwara');
  assert.equal(pdpArtistName(artwork, artist), 'Meera');
  assert.equal(pdpArtistSlug(artwork), 'meera');
  assert.equal(pdpRegionLabel({}), null);
  assert.equal(pdpAboutText(artwork), 'Painted in Nathdwara.');
  assert.equal(pdpAboutText({}), null);
  assert.match(pdpListenText(artwork, artist), /Lotus Pond/);
  assert.match(pdpListenText(artwork, artist), /Painted in Nathdwara/);
  assert.match(pdpDispatchCopy(artwork), /Available/);
  assert.match(pdpDispatchCopy({ isPurchasable: false, status: 'sold' }), /Acquired/);
  assert.equal(pdpArtistExperience(artist), null);
  assert.equal(pdpArtistExperience({ yearsOfPractice: 18 }), '18 years of practice');
  assert.equal(pdpArtistSubtitle(artwork, artist), 'Pichwai');
  assert.equal(pdpFramingOptions()[0].id, PDP_FRAMING_INCLUDED_ID);
  assert.equal(pdpFramingOptions().length, 1);
  assert.match(PDP_FRAMING_NOTE, /does not attach a frame SKU/);

  const rows = pdpDetailRows(artwork);
  assert.equal(rows.find((row) => row.label === 'Size')?.value, '90 × 120 cm');
  assert.equal(rows.find((row) => row.label === 'Medium')?.value, 'Natural pigments');
  assert.equal(rows.find((row) => row.label === 'Year')?.value, '2020');
  assert.equal(rows.find((row) => row.label === 'Edition')?.value, PDP_EDITION_COPY);
  assert.equal(rows.find((row) => row.label === 'Certificate')?.href, HANDMADE_VERIFY_HREF);
  assert.equal(rows.find((row) => row.label === 'Suitable rooms')?.value, 'Living room');
  assert.ok(rows.find((row) => row.label === 'Themes')?.value);
  assert.equal(pdpDetailRows({}).find((row) => row.label === 'Size'), undefined);
  assert.equal(pdpDetailRows({}).find((row) => row.label === 'Ideal wall'), undefined);

  const trust = pdpTrustItems();
  assert.deepEqual(trust.map((item) => item.href), [
    HANDMADE_ROUTE,
    HANDMADE_VERIFY_HREF,
    AUTHENTICITY_LEDGER_ROUTE,
  ]);
  assert.equal(galleryThumbLabel({ altText: 'Border detail' }, 1), 'Border detail');
  assert.equal(galleryThumbLabel({}, 0), 'Catalogue view');
  assert.equal(galleryThumbLabel({}, 1), 'Catalogue photograph 2');
});

test('related artworks prefer matching published purchasable artform and exclude the source', () => {
  const source = artworkFixture();
  const related = selectRelatedArtworks(source, [
    artworkFixture({ id: 'unpublished', status: 'draft', artforms: [{ slug: 'pichwai', name: 'Pichwai' }] }),
    artworkFixture({ id: 'sold', isPurchasable: false, artforms: [{ slug: 'pichwai', name: 'Pichwai' }] }),
    artworkFixture({
      id: '22222222-2222-4222-8222-222222222222',
      title: 'Other artform',
      artforms: [{ slug: 'gond', name: 'Gond' }],
    }),
    artworkFixture({
      id: '33333333-3333-4333-8333-333333333333',
      title: 'Same artform',
      artforms: [{ slug: 'pichwai', name: 'Pichwai' }],
    }),
    source,
  ]);

  assert.equal(related.length, 2);
  assert.equal(related[0].id, '33333333-3333-4333-8333-333333333333');
  assert.equal(related[1].id, '22222222-2222-4222-8222-222222222222');
  assert.equal(related.some((item) => item.id === source.id), false);
  assert.equal(isStorefrontRelatedCandidate({ id: 'x', status: 'published', isPurchasable: false }, 'y'), false);
  assert.equal(selectRelatedArtworks(source, Array.from({ length: 20 }, (_, index) => artworkFixture({
    id: `33333333-3333-4333-8333-3333333333${String(index).padStart(2, '0')}`,
    artforms: [{ slug: 'pichwai', name: 'Pichwai' }],
  }))).length, PDP_RELATED_LIMIT);
});

test('production PDP layout reuses live gallery, cart, wishlist and collector tools', () => {
  const page = read('app/(gallery)/artwork/[id]/page.js');
  const gallery = read('components/artwork-gallery.js');
  const zoom = read('components/artwork-lightbox-zoom.js');
  const magnifier = read('components/artwork-magnifier.js');
  const actions = read('components/collection-actions.js');
  const css = read('app/globals.css');
  const loaders = read('lib/gallery-entity-loaders.js');

  assert.match(page, /className="pdp"/);
  assert.match(page, /pdp-gallery/);
  assert.match(page, /pdp-info/);
  assert.match(page, /pdp-specs/);
  assert.match(page, /pdp-mini/);
  assert.match(page, /You may also love/);
  assert.match(page, /ArtworkGallery/);
  assert.match(page, /ArtworkMagnifier|ArtworkGallery/);
  assert.match(page, /ArtworkRakingLight/);
  assert.match(page, /ArtworkHandSigns/);
  assert.match(page, /AddToCartButton artworkId=\{artwork\.id\}/);
  assert.match(page, /AddToWishlistButton artworkId=\{artwork\.id\} saved=\{saved\} nextPath=\{`\/artwork\/\$\{artwork\.id\}`\}/);
  assert.match(page, /<GuidedLookLauncher artwork=\{artwork\}/);
  assert.match(page, /MasterpieceStoryLauncher/);
  assert.match(page, /LIVE_STUDIO_VIEWING_ROUTE\}\?artwork=/);
  assert.match(page, /Book a live viewing/);
  assert.match(page, /ArtworkPdpListen/);
  assert.match(page, /ArtworkPdpShare/);
  assert.match(page, /#\$\{PDP_WALL_FRAGMENT\}/);
  assert.match(page, /Digital certificate/);
  assert.match(page, /loadRelatedArtworks\(artwork\)/);
  assert.match(page, /loadArtistBySlug/);
  assert.match(page, /ArtworkCard/);
  assert.match(page, /href="\/verify"/);

  assert.doesNotMatch(page, /Make an offer|Reserve for 48|Ask Nzuri AI|Add to compare/);
  assert.doesNotMatch(page, /years of practice/);
  assert.doesNotMatch(page, /dispatched in 3–5 days|3-4 weeks/);
  assert.doesNotMatch(page, /Teak float|Gilded teak|NZ-[A-Z0-9]+/);
  assert.doesNotMatch(page, /From the studio|Ground prepared|Gold work/);
  assert.doesNotMatch(page, /data-act="tod"|Dawn|Dusk|Night/);
  assert.doesNotMatch(page, /design-reference/);

  assert.match(gallery, /ArtworkMagnifier/);
  assert.match(gallery, /ArtworkLightboxZoom/);
  assert.match(gallery, /pdp-stage/);
  assert.match(gallery, /pdp-thumbs/);
  assert.match(zoom, /ZOOM_MAX/);
  assert.match(zoom, /data-artwork-zoom-control="fit"/);
  assert.match(magnifier, /useArtworkOriginalUrl/);
  assert.match(actions, /addCartItem\(artworkId\)/);
  assert.doesNotMatch(actions, /framing|frameSku|frameId/);
  assert.match(loaders, /selectRelatedArtworks/);
  assert.match(css, /minmax\(0,\s*1\.15fr\) minmax\(0,\s*1fr\)/);
  assert.match(css, /@media \(max-width: 900px\)[\s\S]*\.pdp/);
  assert.match(css, /flex: 0 0 84px/);
  assert.match(css, /\.pdp \{[\s\S]*overflow-x:\s*clip/);
  assert.match(css, /\.pdp-thumbs \{[\s\S]*overflow-x:\s*auto/);
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]*\.pdp-stage/);
  assert.match(css, /\.pdp-info \{[\s\S]*padding-bottom: calc\(var\(--pdp-purchase-bar-height\)/);
  assert.equal(PDP_WALL_FRAGMENT, 'pdp-wall');
  assert.match(PDP_SHIPPING_COPY.body, /not as a flat promise/);
  assert.match(PDP_CARE_COPY.body, /Do not wipe/);
  assert.match(PDP_CERTIFICATE_COPY, /not laboratory authentication/);
});

test('PDP listen and share controls stay honest when browser APIs are missing', () => {
  const listen = read('components/artwork-pdp-listen.js');
  const share = read('components/artwork-pdp-share.js');
  assert.match(listen, /canSpeakGuidedLook/);
  assert.match(listen, /speakGuidedLookLine/);
  assert.match(listen, /Spoken audio is not available in this browser/);
  assert.doesNotMatch(listen, /tanpura|elevenlabs|paid TTS/i);
  assert.match(share, /navigator\.clipboard/);
  assert.match(share, /Link copied/);
});
