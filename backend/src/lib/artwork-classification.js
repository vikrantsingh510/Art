export const ARTWORK_MEDIUM_OPTIONS = [
  'Oil on Canvas',
  'Acrylic on Canvas',
  'Watercolour on Paper',
  'Gouache on Paper',
  'Natural Pigments',
  'Gold Foil',
  'Mixed Media',
  'Tempera',
  'Ink on Paper',
  'Other',
];

export const ARTWORK_MEDIUM_OTHER = 'Other';
export const ARTWORK_MEDIUM_MAX_LENGTH = 150;

export const ARTFORM_EXHIBITION_IDS = [
  'gilded-edit',
  'songs-of-the-forest',
  'temple-and-scroll',
];

export const SEEDED_ARTFORM_SLUGS = [
  'pichwai',
  'tanjore',
  'thanjavur',
  'miniature',
  'nathdwara',
  'gond',
  'warli',
  'madhubani',
  'mithila',
  'kalighat',
  'mural',
  'pattachitra',
  'phad',
  'kalamkari',
  'lippan',
  'other',
];

export const ARTWORK_COLOUR_IDS = [
  'vermilion',
  'indigo',
  'emerald',
  'gold',
  'earth',
  'ivory',
  'noir',
];

export function uniqueArtformIds(ids) {
  return [...new Set((Array.isArray(ids) ? ids : []).filter(Boolean))];
}

export function isArtworkColourId(value) {
  return ARTWORK_COLOUR_IDS.includes(value);
}

export function uniqueColourTags(tags) {
  const seen = new Set();
  for (const tag of Array.isArray(tags) ? tags : []) {
    if (isArtworkColourId(tag)) {
      seen.add(tag);
    }
  }
  return ARTWORK_COLOUR_IDS.filter((id) => seen.has(id));
}

export function mapPublicArtform(row) {
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    exhibition: row.exhibition ?? null,
  };
}
