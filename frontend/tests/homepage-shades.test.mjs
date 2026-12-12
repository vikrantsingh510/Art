import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ARTWORK_COLOUR_IDS,
  ARTWORK_COLOUR_LABELS,
  ARTWORK_COLOUR_SWATCHES,
  parseColourQueryIds,
} from '../lib/artwork-classification.js';
import { exploreHref, parseExploreQuery } from '../lib/explore-query.js';
import { colourExploreHref } from '../lib/storefront-nav.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

test('canonical shade order and swatches stay the production colour vocabulary', () => {
  assert.deepEqual(ARTWORK_COLOUR_IDS, [
    'vermilion',
    'indigo',
    'emerald',
    'gold',
    'earth',
    'ivory',
    'noir',
  ]);
  assert.deepEqual(
    ARTWORK_COLOUR_IDS.map((id) => ARTWORK_COLOUR_LABELS[id]),
    ['Vermilion', 'Indigo', 'Emerald', 'Gold', 'Earth', 'Ivory', 'Noir'],
  );
  assert.equal(ARTWORK_COLOUR_SWATCHES.vermilion, '#a8242f');
  assert.equal(ARTWORK_COLOUR_SWATCHES.indigo, '#1f3566');
  assert.equal(ARTWORK_COLOUR_SWATCHES.emerald, '#1f5a3a');
  assert.equal(ARTWORK_COLOUR_SWATCHES.gold, '#c9973a');
  assert.equal(ARTWORK_COLOUR_SWATCHES.earth, '#8a4a2a');
  assert.equal(ARTWORK_COLOUR_SWATCHES.ivory, '#efe6d2');
  assert.equal(ARTWORK_COLOUR_SWATCHES.noir, '#1d1416');
});

test('homepage shade swatches sit below Explore by Artform and use canonical colour ids', () => {
  const page = read('app/(gallery)/(salon)/page.js');
  const swatches = read('components/homepage-shade-swatches.js');
  const styles = read('app/globals.css');
  const knowIndex = page.indexOf('<ArtistsToKnow');
  const artformIndex = page.indexOf('<HomepageArtformTiles');
  const shadeIndex = page.indexOf('<HomepageShadeSwatches');
  const categoryIndex = page.indexOf('<HomepageCategoryTiles');

  assert.match(page, /<HomepageShadeSwatches \/>/);
  assert.ok(knowIndex > 0 && knowIndex < artformIndex);
  assert.ok(artformIndex > 0 && artformIndex < shadeIndex);
  assert.ok(shadeIndex > 0 && shadeIndex < categoryIndex);

  assert.match(swatches, /Begin with colour/);
  assert.match(swatches, /Shop by shade/);
  assert.match(swatches, /Match a palette you already love\./);
  assert.match(swatches, /ARTWORK_COLOUR_IDS\.map/);
  assert.match(swatches, /colourExploreHref\(id\)/);
  assert.match(swatches, /ARTWORK_COLOUR_SWATCHES\[id\]/);
  assert.doesNotMatch(swatches, /red|green|black|#shop-col/);
  assert.doesNotMatch(swatches, /linear-gradient/);
  assert.doesNotMatch(page, /listArtworks\(\{ colour/);

  assert.match(styles, /\.home-shade-grid \{[\s\S]*repeat\(7, minmax\(0, 1fr\)\)/);
  assert.match(styles, /\.home-shade-swatch:focus-visible/);
  assert.match(styles, /@media \(hover: hover\) and \(pointer: fine\)/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce[\s\S]*\.home-shade-swatch i/);
  assert.match(styles, /--home-band-space:\s*clamp\(/);
  assert.match(
    styles,
    /\.home-band:not\(\.home-band-soft\):not\(\.home-band-dark\)\s*\+\s*\.home-band:not\(\.home-band-soft\):not\(\.home-band-dark\)[\s\S]*padding-top:\s*0/,
  );
});

test('shade cards navigate with canonical colour query params and map prototype aliases', () => {
  assert.equal(colourExploreHref('vermilion'), '/explore?colour=vermilion');
  assert.equal(colourExploreHref('indigo'), '/explore?colour=indigo');
  assert.equal(colourExploreHref('emerald'), '/explore?colour=emerald');
  assert.equal(colourExploreHref('gold'), '/explore?colour=gold');
  assert.equal(colourExploreHref('earth'), '/explore?colour=earth');
  assert.equal(colourExploreHref('ivory'), '/explore?colour=ivory');
  assert.equal(colourExploreHref('noir'), '/explore?colour=noir');
  assert.equal(colourExploreHref('red'), '/explore?colour=vermilion');
  assert.equal(colourExploreHref('green'), '/explore?colour=emerald');
  assert.equal(colourExploreHref('black'), '/explore?colour=noir');
  assert.equal(colourExploreHref('not-a-colour'), '/explore');
  assert.doesNotMatch(colourExploreHref('red'), /colour=red/);

  const parsed = parseExploreQuery(
    Object.fromEntries(new URL('https://example.test/explore?colour=vermilion').searchParams),
  );
  assert.equal(parsed.colour, 'vermilion');
  assert.equal(exploreHref(parsed, 1), '/explore?colour=vermilion&page=1&limit=18');
  assert.deepEqual(parseColourQueryIds('red,pichwai,gold'), ['vermilion', 'gold']);
});
