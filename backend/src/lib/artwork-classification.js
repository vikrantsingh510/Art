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

export const PROTOTYPE_COLOUR_ALIASES = {
  red: 'vermilion',
  green: 'emerald',
  black: 'noir',
};

export function canonicalColourId(value) {
  const raw = String(value ?? '').trim().toLowerCase();
  if (!raw) {
    return null;
  }
  if (ARTWORK_COLOUR_IDS.includes(raw)) {
    return raw;
  }
  return PROTOTYPE_COLOUR_ALIASES[raw] || null;
}

export function parseColourQueryIds(value) {
  const seen = new Set();
  const values = Array.isArray(value) ? value : [value];
  for (const item of values) {
    if (item == null || item === '') {
      continue;
    }
    for (const part of String(item).split(',')) {
      const id = canonicalColourId(part);
      if (id) {
        seen.add(id);
      }
    }
  }
  return ARTWORK_COLOUR_IDS.filter((id) => seen.has(id));
}

export function uniqueArtformIds(ids) {
  return [...new Set((Array.isArray(ids) ? ids : []).filter(Boolean))];
}

const ARTFORM_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function parseArtformQuerySlugs(value) {
  const slugs = [];
  const values = Array.isArray(value) ? value : [value];
  for (const item of values) {
    if (item == null || item === '') {
      continue;
    }
    for (const part of String(item).split(',')) {
      const slug = part.trim().toLowerCase();
      if (slug && ARTFORM_SLUG_PATTERN.test(slug) && !slugs.includes(slug)) {
        slugs.push(slug);
      }
    }
  }
  return slugs.slice(0, 20);
}

export function assignArtformCoverImages(artformIds, candidates) {
  const covers = new Map();
  const ids = Array.isArray(artformIds) ? artformIds.filter(Boolean) : [];
  const unique = [];
  const seenPair = new Set();
  for (const row of Array.isArray(candidates) ? candidates : []) {
    if (!row?.artformId || !row?.artworkId || !row?.storagePath) {
      continue;
    }
    const key = `${row.artformId}:${row.artworkId}`;
    if (seenPair.has(key)) {
      continue;
    }
    seenPair.add(key);
    unique.push(row);
  }

  const byArtform = new Map(ids.map((id) => [id, []]));
  for (const row of unique) {
    byArtform.get(row.artformId)?.push(row);
  }

  const usedArtworkIds = new Set();
  for (const id of ids) {
    const chosen = (byArtform.get(id) || []).find((row) => !usedArtworkIds.has(row.artworkId));
    if (chosen) {
      usedArtworkIds.add(chosen.artworkId);
      covers.set(id, {
        storagePath: chosen.storagePath,
        altText: chosen.altText ?? null,
        artworkId: chosen.artworkId,
      });
    }
  }

  for (const id of ids) {
    if (covers.has(id)) {
      continue;
    }
    const fallback = (byArtform.get(id) || [])[0];
    if (fallback) {
      covers.set(id, {
        storagePath: fallback.storagePath,
        altText: fallback.altText ?? null,
        artworkId: fallback.artworkId,
      });
    }
  }

  return covers;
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
    coverImagePath: row.coverImagePath ?? null,
    updatedAt: row.updatedAt ?? null,
  };
}

export function mapAdminArtform(row) {
  const mapped = mapPublicArtform(row);
  if (!mapped) {
    return null;
  }
  return {
    ...mapped,
    isActive: row.isActive,
    sortOrder: row.sortOrder,
  };
}
