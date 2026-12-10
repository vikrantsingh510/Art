import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  ARTWORK_COLOUR_IDS,
  ARTWORK_COLOUR_LABELS,
  ARTWORK_COLOUR_OPTIONS,
  canonicalColourId,
  parseColourQueryIds,
  ARTWORK_MEDIUM_OPTIONS,
  ARTWORK_MEDIUM_OTHER,
  addArtformId,
  addColourTag,
  canSelectArtform,
  canSelectColour,
  filterSelectOptions,
  initialArtformIds,
  initialColourTags,
  mergeArtformOptions,
  removeArtformId,
  removeColourTag,
  resolveMediumSelection,
  serializeMedium,
  slugifyArtformName,
  uniqueArtformIds,
  uniqueColourTags,
  validateArtworkClassification,
  validateNewArtform,
} from '../lib/artwork-classification.js';

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(frontendRoot, relativePath), 'utf8');
}

const ARTFORMS = [
  { id: 'a1', label: 'Pichwai', slug: 'pichwai' },
  { id: 'a2', label: 'Tanjore', slug: 'tanjore' },
  { id: 'a3', label: 'Gond', slug: 'gond' },
  { id: 'a4', label: 'Other', slug: 'other' },
];

test('artform multi-select helpers add, reject duplicates and remove selections', () => {
  assert.deepEqual(uniqueArtformIds(['a1', 'a1', '', 'a2']), ['a1', 'a2']);
  assert.equal(canSelectArtform(['a1'], 'a1'), false);
  assert.deepEqual(addArtformId(['a1'], 'a1'), ['a1']);
  assert.deepEqual(addArtformId(['a1'], 'a2'), ['a1', 'a2']);
  assert.deepEqual(removeArtformId(['a1', 'a2'], 'a1'), ['a2']);
  assert.deepEqual(
    filterSelectOptions(ARTFORMS, 'tan', ['a1']).map((item) => item.slug),
    ['tanjore'],
  );
  assert.deepEqual(initialArtformIds({ artforms: [{ id: 'a3' }] }), ['a3']);
  assert.deepEqual(
    mergeArtformOptions([{ id: 'a1', name: 'Pichwai', slug: 'pichwai' }], {
      artforms: [{ id: 'legacy', name: 'Legacy', slug: 'legacy' }],
    }).map((item) => item.id),
    ['a1', 'legacy'],
  );
});

test('medium dropdown serialises listed values and Other custom text', () => {
  assert.ok(ARTWORK_MEDIUM_OPTIONS.includes('Natural Pigments'));
  assert.ok(ARTWORK_MEDIUM_OPTIONS.includes(ARTWORK_MEDIUM_OTHER));
  assert.deepEqual(resolveMediumSelection('Oil on Canvas'), { option: 'Oil on Canvas', custom: '' });
  assert.deepEqual(resolveMediumSelection('Oil painting'), {
    option: ARTWORK_MEDIUM_OTHER,
    custom: 'Oil painting',
  });
  assert.equal(serializeMedium('Natural Pigments', 'ignored'), 'Natural Pigments');
  assert.equal(serializeMedium(ARTWORK_MEDIUM_OTHER, '  Walnut ink  '), 'Walnut ink');
  assert.deepEqual(
    validateArtworkClassification({ mediumOption: ARTWORK_MEDIUM_OTHER, mediumCustom: '' }),
    { medium: 'Enter a custom medium, or choose another option.' },
  );
  assert.deepEqual(
    validateArtworkClassification({ mediumOption: 'Tempera', mediumCustom: '' }),
    {},
  );
});

test('new artform helper generates slugs and validates name and exhibition', () => {
  assert.equal(slugifyArtformName('  Banithani  '), 'banithani');
  const ok = validateNewArtform({ name: 'Banithani', exhibition: 'gilded-edit' });
  assert.deepEqual(ok.errors, {});
  assert.equal(ok.slug, 'banithani');
  assert.equal(ok.exhibition, 'gilded-edit');

  const missing = validateNewArtform({ name: '  ', exhibition: '' });
  assert.equal(missing.errors.name, 'Artform name is required.');
  assert.equal(missing.exhibition, null);

  const badRoom = validateNewArtform({ name: 'Banithani', exhibition: 'the-salon' });
  assert.equal(badRoom.errors.exhibition, 'Choose a valid exhibition, or No Exhibition.');
});

test('artwork colour helpers add, reject duplicates, remove and hydrate selections', () => {
  assert.deepEqual(ARTWORK_COLOUR_IDS, [
    'vermilion',
    'indigo',
    'emerald',
    'gold',
    'earth',
    'ivory',
    'noir',
  ]);
  assert.equal(ARTWORK_COLOUR_OPTIONS.length, 7);
  assert.deepEqual(
    ARTWORK_COLOUR_OPTIONS.map((item) => item.label),
    ['Vermilion', 'Indigo', 'Emerald', 'Gold', 'Earth', 'Ivory', 'Noir'],
  );
  assert.equal(ARTWORK_COLOUR_LABELS.noir, 'Noir');
  assert.deepEqual(uniqueColourTags(['gold', 'gold', 'vermilion', 'blue']), ['vermilion', 'gold']);
  assert.equal(canSelectColour(['vermilion'], 'vermilion'), false);
  assert.equal(canSelectColour(['vermilion'], 'indigo'), true);
  assert.deepEqual(addColourTag(['vermilion'], 'vermilion'), ['vermilion']);
  assert.deepEqual(addColourTag(['vermilion'], 'indigo'), ['vermilion', 'indigo']);
  assert.deepEqual(removeColourTag(['vermilion', 'indigo'], 'vermilion'), ['indigo']);
  assert.deepEqual(initialColourTags({ colourTags: ['noir', 'ivory'] }), ['ivory', 'noir']);
  assert.deepEqual(initialColourTags({}), []);
  assert.equal(canonicalColourId('red'), 'vermilion');
  assert.equal(canonicalColourId('green'), 'emerald');
  assert.equal(canonicalColourId('black'), 'noir');
  assert.equal(canonicalColourId('vermilion'), 'vermilion');
  assert.equal(canonicalColourId('cerulean'), null);
  assert.deepEqual(parseColourQueryIds('red,indigo,green,black,vermilion'), [
    'vermilion',
    'indigo',
    'emerald',
    'noir',
  ]);
  assert.deepEqual(parseColourQueryIds(['gold', 'not-a-colour', 'GOLD']), ['gold']);
});

test('admin create/edit form saves classification from searchable dropdowns', () => {
  const form = read('components/artwork-form.js');
  const fields = read('components/artwork-classification-fields.js');
  const createPage = read('app/admin/artworks/new/page.js');
  const editPage = read('app/admin/artworks/[id]/edit/page.js');
  const client = read('lib/api-client.js');

  assert.match(form, /Artwork Classification/);
  assert.match(form, /ArtformMultiSelect/);
  assert.match(form, /MediumSelect/);
  assert.match(form, /ColourMultiSelect/);
  assert.match(form, /label="Technique"/);
  assert.match(form, /label="Category"/);
  assert.match(form, /artformIds: uniqueArtformIds\(selectedArtformIds\)/);
  assert.match(form, /colourTags: uniqueColourTags\(selectedColourTags\)/);
  assert.match(form, /serializeMedium\(mediumSelection.option, mediumSelection.custom\)/);
  assert.match(form, /initialArtformIds\(artwork\)/);
  assert.match(form, /initialColourTags\(artwork\)/);
  assert.match(form, /resolveMediumSelection\(artwork\?\.medium\)/);
  assert.doesNotMatch(form, /name="medium"/);

  assert.match(fields, /Search artforms/);
  assert.match(fields, /Remove \$\{item.label\}/);
  assert.match(fields, /\+ Add New Artform/);
  assert.match(fields, /data-testid="artform-composer"/);
  assert.match(fields, /createArtform/);
  assert.match(fields, /No Exhibition/);
  assert.match(fields, /data-testid="medium-custom"/);
  assert.match(fields, /role="combobox"/);
  assert.match(fields, /Artwork Colours/);
  assert.match(fields, /Search colours/);
  assert.match(fields, /ARTWORK_COLOUR_OPTIONS/);
  assert.match(fields, /data-testid="colour-chips"/);
  assert.match(fields, /data-testid="colour-menu"/);
  assert.match(fields, /data-testid="colour-clear"/);
  assert.match(fields, /ARTWORK_COLOUR_SWATCHES/);
  assert.match(fields, /class-chip-swatch/);
  assert.match(fields, /Clear colours/);
  assert.match(fields, /No colours selected yet/);
  assert.match(fields, /addColourTag/);
  assert.match(fields, /removeColourTag/);
  assert.doesNotMatch(fields, /Add New Colour/);
  assert.match(read('lib/artwork-classification.js'), /Vermilion/);
  assert.match(read('lib/artwork-classification.js'), /Indigo/);
  assert.match(read('lib/artwork-classification.js'), /Emerald/);
  assert.match(read('lib/artwork-classification.js'), /'Noir'/);
  assert.match(read('lib/artwork-classification.js'), /ARTWORK_COLOUR_SWATCHES/);
  assert.match(form, /onArtformCreated/);
  assert.match(form, /createdArtforms/);

  assert.match(createPage, /listArtforms/);
  assert.match(editPage, /listArtforms/);
  assert.match(createPage, /artforms=\{/);
  assert.match(editPage, /artforms=\{/);
  assert.match(client, /listArtforms: \(options\) => client.get\('\/artforms'/);
  assert.match(client, /createArtform: \(body, options\) => client.post\('\/admin\/artforms'/);
});

test('admin artwork list filters classified and unclassified colour tags', () => {
  const list = read('app/admin/artworks/page.js');
  assert.match(list, /colourClassification/);
  assert.match(list, /admin-colour-classification-filter/);
  assert.match(list, /Unclassified/);
  assert.match(list, /Classified/);
  assert.match(list, /admin-artwork-colours/);
  assert.match(list, /ARTWORK_COLOUR_LABELS/);
  assert.doesNotMatch(list, /infer|auto-tag|chatgpt/i);
});
