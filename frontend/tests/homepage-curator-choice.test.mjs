import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { listingAvailabilityLabel } from '../lib/format.js';
import { takeHomepageCuratorArtwork } from '../lib/homepage-artworks.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('HomepageCuratorChoice uses physical fit without covering or cropping the painting', () => {
  const curator = read('components/homepage-curator-choice.js');
  const image = read('components/artwork-image.js');

  assert.match(curator, /<ArtworkImage artwork=\{artwork\} fit="physical"/);
  assert.match(curator, /hover=\{false\}/);
  assert.doesNotMatch(curator, /object-cover/);
  assert.doesNotMatch(curator, /fit="stage"|fit="salon"|variant="detail"/);
  assert.match(image, /object-contain/);
  assert.doesNotMatch(image, /object-cover/);
});

test('featured artwork remains dynamically selected and omitted when none is eligible', () => {
  const page = read('app/(gallery)/(salon)/page.js');
  const curator = read('components/homepage-curator-choice.js');

  assert.match(page, /const curatorArtwork = takeHomepageCuratorArtwork\(artworks\)/);
  assert.match(page, /<HomepageCuratorChoice artwork=\{curatorArtwork\} \/>/);
  assert.match(curator, /if \(!artwork\?\.id\) \{\s*return null;/);
  assert.doesNotMatch(curator, /A Moment of Innocence|featuredArtworkId|90\s*[×x]\s*120/);
  assert.equal(takeHomepageCuratorArtwork([]), null);
  assert.equal(takeHomepageCuratorArtwork(null), null);
  assert.equal(takeHomepageCuratorArtwork([{ id: 'lot-1', title: 'Lotus' }]).id, 'lot-1');
});

test('curator CTAs keep artwork detail and contact destinations and the wishlist control', () => {
  const curator = read('components/homepage-curator-choice.js');

  assert.match(curator, /href=\{`\/artwork\/\$\{artwork\.id\}`\}/);
  assert.match(curator, /<Button href=\{`\/artwork\/\$\{artwork\.id\}`\}>View the work<\/Button>/);
  assert.match(curator, /<Button href="\/contact" variant="secondary">Enquire<\/Button>/);
  assert.match(curator, /<ArtworkFavouriteButton artworkId=\{artwork\.id\} saved=\{saved\} \/>/);
  assert.match(curator, /loadArtworkFavouriteSaved\(artwork\.id\)/);
});

test('purchasable featured works omit AVAILABLE while unavailable works keep a truthful status', () => {
  const curator = read('components/homepage-curator-choice.js');

  assert.equal(listingAvailabilityLabel({ isPurchasable: true }), null);
  assert.equal(listingAvailabilityLabel({ isPurchasable: true, status: 'published' }), null);
  assert.equal(listingAvailabilityLabel({ isPurchasable: false, status: 'sold' }), 'Acquired');
  assert.equal(listingAvailabilityLabel({ isPurchasable: false, status: 'archived' }), 'Archived');
  assert.equal(listingAvailabilityLabel({ isPurchasable: false, availableQuantity: 0 }), 'Reserved');
  assert.equal(listingAvailabilityLabel({ isPurchasable: false }), 'Unavailable');

  assert.match(curator, /listingAvailabilityLabel\(artwork\)/);
  assert.match(curator, /\{status \? <p className="label-sm text-patina">\{status\}<\/p> : null\}/);
  assert.doesNotMatch(curator, /availabilityLabel\(artwork\)/);
});

test('curator CSS caps image height in the section only and stacks below 1024px', () => {
  const css = read('app/globals.css');
  const curator = read('components/homepage-curator-choice.js');
  const image = read('components/artwork-image.js');
  const gallery = read('components/artwork-gallery.js');
  const cardView = read('components/artwork-card-view.js');

  assert.match(
    css,
    /\.home-curator-stage \.artwork-image-frame \{[\s\S]*?max-height:\s*var\(--curator-max-h\)/,
  );
  assert.match(
    css,
    /\.home-curator-stage \.artwork-image-frame \{[\s\S]*?width:\s*min\(100%, calc\(var\(--curator-max-h\) \* var\(--artwork-aspect/,
  );
  assert.match(css, /--curator-max-h:\s*calc\(100svh - var\(--curator-header\) - var\(--curator-gutter\)\)/);
  assert.match(
    css,
    /\.home-curator-stage \.artwork-image-frame img \{[\s\S]*?object-fit:\s*contain/,
  );
  assert.doesNotMatch(css, /\.home-curator-stage[\s\S]{0,400}object-fit:\s*cover/);

  const globalFrame = css.match(/^\.artwork-image-frame \{[^}]+\}/m);
  assert.ok(globalFrame, 'global artwork-image-frame rule is present');
  assert.doesNotMatch(globalFrame[0], /max-height/);

  assert.match(css, /\.home-curator \{[\s\S]*?grid-template-columns:\s*1fr;/);
  assert.match(
    css,
    /@media \(min-width: 1024px\) \{[\s\S]*?\.home-curator \{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(0,\s*1fr\)/,
  );
  assert.equal((css.match(/@media \(min-width: 768px\) \{[^@]*\.home-curator\s*\{/g) || []).length, 0);

  assert.match(css, /\.artwork-detail-frame \{[\s\S]*?max-height:\s*var\(--artwork-stage-max-height\)/);
  assert.doesNotMatch(curator, /artwork-detail-frame/);
  assert.match(gallery, /variant="detail"/);
  assert.match(gallery, /fit="physical"/);
  assert.match(cardView, /fit = 'stage'/);
  assert.match(image, /fit = 'salon'/);
  assert.match(image, /fit === 'physical'\s*\?\s*previewAspectRatio\(artwork\)/);
});
