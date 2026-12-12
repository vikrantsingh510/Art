import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { previewAspectRatio } from '../lib/ar-assets/storefront.js';
import { listingAvailabilityLabel } from '../lib/format.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('landscape 3:2 portrait 3:4 and square frames use admin physical ratios', () => {
  const landscape = previewAspectRatio({ width: 91.44, height: 60.96, dimensionUnit: 'cm' });
  assert.equal(landscape.source, 'admin');
  assert.equal(landscape.width / landscape.height, 91.44 / 60.96);
  assert.equal(Number((landscape.width / landscape.height).toFixed(2)), 1.5);

  const portrait = previewAspectRatio({ width: 90, height: 120, dimensionUnit: 'cm' });
  assert.equal(portrait.source, 'admin');
  assert.equal(portrait.width / portrait.height, 90 / 120);
  assert.equal(Number((portrait.width / portrait.height).toFixed(2)), 0.75);

  const square = previewAspectRatio({ width: 100, height: 100, dimensionUnit: 'cm' });
  assert.equal(square.source, 'admin');
  assert.equal(square.width / square.height, 1);
});

test('missing or invalid physical dimensions fall back to 4:5', () => {
  assert.deepEqual(previewAspectRatio({ width: 90, height: 120 }), {
    width: 4,
    height: 5,
    source: 'fallback',
  });
  assert.deepEqual(previewAspectRatio({ width: 90, height: 120, dimensionUnit: 'yd' }), {
    width: 4,
    height: 5,
    source: 'fallback',
  });
  assert.deepEqual(previewAspectRatio({}), {
    width: 4,
    height: 5,
    source: 'fallback',
  });
});

test('listing cards use a 4:5 stage with contained artwork and never cover the painting', () => {
  const card = read('components/artwork-card.js');
  const view = read('components/artwork-card-view.js');
  const image = read('components/artwork-image.js');
  const loading = read('components/loading.js');

  assert.match(card, /fit = 'stage'/);
  assert.match(card, /ArtworkCardView/);
  assert.doesNotMatch(card, /previewAspectRatio/);
  assert.doesNotMatch(card, /object-cover/);

  assert.match(view, /fit = 'stage'/);
  assert.match(view, /<ArtworkImage artwork=\{artwork\} fit=\{fit\} hover=\{false\} sizes=\{sizes\} \/>/);
  assert.match(view, /href=\{`\/artwork\/\$\{artwork\.id\}`\}/);
  assert.doesNotMatch(view, /previewAspectRatio/);
  assert.doesNotMatch(view, /object-cover/);
  assert.doesNotMatch(view, /italic/);

  assert.match(image, /previewAspectRatio\(artwork\)/);
  assert.match(image, /fit === 'physical'\s*\?\s*previewAspectRatio\(artwork\)/);
  assert.match(image, /source: fit === 'stage' \? 'stage' : 'salon'/);
  assert.match(image, /object-contain/);
  assert.doesNotMatch(image, /object-cover/);
  assert.match(image, /aspectRatio=\{frameStyle\.aspectRatio\}/);
  assert.match(image, /width: 4, height: 5/);

  assert.doesNotMatch(loading, /previewAspectRatio/);
  assert.match(loading, /aspectRatio="4 \/ 5"/);
  assert.match(loading, /ArtworkCardSkeleton\(\{ artwork \}/);
  assert.match(loading, /artworks/);
  assert.match(loading, /artwork-listing-grid/);
  assert.doesNotMatch(loading, /object-cover/);
});

test('listing availability is omitted when the work is purchasable', () => {
  assert.equal(listingAvailabilityLabel({ isPurchasable: true }), null);
  assert.equal(listingAvailabilityLabel({ isPurchasable: false, status: 'sold' }), 'Acquired');
  assert.equal(listingAvailabilityLabel({ isPurchasable: false, status: 'archived' }), 'Archived');
  assert.equal(listingAvailabilityLabel({ isPurchasable: false, availableQuantity: 0 }), 'Reserved');
  assert.equal(listingAvailabilityLabel({ isPurchasable: false }), 'Unavailable');
  assert.equal(listingAvailabilityLabel(null), null);

  const view = read('components/artwork-card-view.js');
  assert.match(view, /listingAvailabilityLabel\(artwork\)/);
  assert.match(view, /artistName\.trim\(\)/);
  assert.match(view, /\{artistName \? \(/);
  assert.doesNotMatch(view, /availabilityLabel\(artwork\)/);
});

test('wishlist homepage explore collection and journal keep the shared ArtworkCard', () => {
  const wishlist = read('app/(gallery)/account/wishlist/page.js');
  const home = read('app/(gallery)/(salon)/page.js');
  const explore = read('app/(gallery)/explore/page.js');
  const collection = read('app/(gallery)/collections/[id]/page.js');
  const journal = read('app/(gallery)/journal/[slug]/page.js');
  const related = read('app/(gallery)/artwork/[id]/page.js');

  for (const source of [wishlist, home, explore, collection, journal, related]) {
    assert.match(source, /ArtworkCard/);
    assert.match(source, /artwork-listing-grid/);
    assert.doesNotMatch(source, /<ArtworkImage[\s\S]*object-cover/);
  }

  assert.match(wishlist, /showFavourite=\{false\}/);
  assert.match(wishlist, /WishlistItemActions/);
});

test('storefront artwork cards do not scale the painting beyond its frame', () => {
  const card = read('components/artwork-card.js');
  const view = read('components/artwork-card-view.js');
  const image = read('components/artwork-image.js');
  const gallery = read('components/artwork-gallery.js');
  const styles = read('app/globals.css');

  assert.match(view, /hover=\{false\}/);
  assert.doesNotMatch(card, /artwork-image-hover/);
  assert.doesNotMatch(view, /artwork-image-hover/);
  assert.doesNotMatch(card, /scale\(/);
  assert.doesNotMatch(view, /scale\(/);
  assert.match(image, /hover = true/);
  assert.match(image, /object-contain/);
  assert.match(image, /hover \? ' artwork-image-hover'/);
  assert.doesNotMatch(gallery, /hover=\{false\}/);
  assert.match(styles, /\.artwork-image-frame[\s\S]*overflow:\s*hidden/);
  assert.match(styles, /\.artwork-image-hover:hover\s*\{[^}]*transform:\s*scale\(1\.02\)/);
  assert.match(styles, /\.artwork-favourite-button:hover:not\(:disabled\) \.artwork-favourite-icon[\s\S]*transform:\s*scale/);
});

test('artwork card hover polish never crops or scales the painting', () => {
  const card = read('components/artwork-card.js');
  const view = read('components/artwork-card-view.js');
  const image = read('components/artwork-image.js');
  const styles = read('app/globals.css');

  assert.match(card, /fit = 'stage'/);
  assert.match(view, /fit = 'stage'/);
  assert.match(view, /<ArtworkImage artwork=\{artwork\} fit=\{fit\} hover=\{false\} sizes=\{sizes\} \/>/);
  assert.match(view, /artwork-card-media/);
  assert.match(view, /ArtworkFavouriteButton/);
  assert.doesNotMatch(card, /object-cover/);
  assert.doesNotMatch(view, /object-cover/);
  assert.doesNotMatch(view, /scale\(/);
  assert.match(image, /object-contain/);
  assert.doesNotMatch(image, /object-cover/);
  assert.match(styles, /@media \(hover: hover\)[\s\S]*\.artwork-card-media:hover \.artwork-image-frame/);
  assert.match(styles, /\.artwork-card-media:hover \.artwork-image-frame img[\s\S]*filter:\s*brightness/);
  assert.match(styles, /\.artwork-contain-hover:hover img[\s\S]*filter:\s*brightness/);
  assert.doesNotMatch(styles, /\.artwork-card-media[^{]*\{[^}]*scale\(/);
  assert.doesNotMatch(styles, /\.artwork-card-media:hover[^{]*\{[^}]*scale\(/);
  assert.doesNotMatch(styles, /\.artwork-card-media:hover \.artwork-image-frame img\s*\{[^}]*scale\(/);
  assert.match(styles, /\.artwork-card-media \.artwork-image-frame[\s\S]*box-shadow/);
  assert.match(styles, /\.artwork-listing-grid[\s\S]*minmax\(0, 1fr\)/);
  assert.match(styles, /@media \(min-width: 1280px\)[\s\S]*\.artwork-listing-grid[\s\S]*repeat\(3, minmax\(0, 1fr\)\)/);
});

test('artwork detail gallery still uses physical fit on the stage and salon thumbs', () => {
  const gallery = read('components/artwork-gallery.js');
  const curator = read('components/homepage-curator-choice.js');
  const spotlight = read('components/artist-in-focus.js');
  const blocks = [...gallery.matchAll(/<ArtworkImage[\s\S]*?\/>/g)].map((match) => match[0]);
  const detailBlocks = blocks.filter((block) => /variant="detail"/.test(block));
  const lightboxBlocks = blocks.filter((block) => /variant="lightbox"/.test(block));
  const thumbBlocks = blocks.filter((block) => /sizes="120px"/.test(block));

  assert.equal(detailBlocks.length, 2);
  assert.equal(lightboxBlocks.length, 1);
  assert.equal(thumbBlocks.length, 1);
  assert.match(detailBlocks[0], /fit="physical"/);
  assert.match(detailBlocks[1], /fit="physical"/);
  assert.match(lightboxBlocks[0], /fit="physical"/);
  assert.doesNotMatch(thumbBlocks[0], /fit="physical"/);
  assert.doesNotMatch(thumbBlocks[0], /variant="detail"|variant="lightbox"/);
  assert.match(curator, /fit="physical"/);
  assert.match(spotlight, /fit=\{singleWork \? 'physical' : 'salon'\}/);
});

test('Art Finder and Match My Room reuse listing cards without cropping', () => {
  const finder = read('components/art-finder-modal.js');
  const matchCard = read('components/match-room-recommendation-card.js');
  const matchList = read('components/match-room-recommendations.js');
  const view = read('components/artwork-card-view.js');

  assert.match(finder, /ArtworkCardView/);
  assert.match(finder, /artwork-listing-grid/);
  assert.match(finder, /showFavourite=\{false\}/);
  assert.match(matchCard, /ArtworkCardView/);
  assert.match(matchCard, /testId="match-room-artwork-card"/);
  assert.match(matchCard, /showFavourite=\{false\}/);
  assert.match(matchList, /artwork-listing-grid/);
  assert.match(view, /href=\{`\/artwork\/\$\{artwork\.id\}`\}/);
});

test('DNA recommendations and commission past works contain artwork instead of cropping', () => {
  const dna = read('components/art-dna-quiz.js');
  const commission = read('components/commission-an-artist-form.js');
  const styles = read('app/globals.css');

  const recBlock = dna.split('Chosen for your DNA')[1].split('Retake')[0];
  assert.match(recBlock, /className="object-contain"/);
  assert.doesNotMatch(recBlock, /object-cover/);

  const worksBlock = commission.split('Past works by')[1].split('How your commission is made')[0];
  assert.match(worksBlock, /className="object-contain"/);
  assert.doesNotMatch(worksBlock, /object-cover/);
  assert.match(commission, /commission-artist-pic[\s\S]*object-cover/);

  assert.match(styles, /\.dna-rec-art[\s\S]*object-fit:\s*contain/);
  assert.match(styles, /\.commission-work-art[\s\S]*object-fit:\s*contain/);
  assert.match(styles, /\.dna-rec-art[\s\S]*var\(--color-surface-container-low\)/);
  assert.match(styles, /\.commission-work-art[\s\S]*var\(--color-surface-container-low\)/);
});
