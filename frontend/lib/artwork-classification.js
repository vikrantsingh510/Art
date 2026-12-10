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
export const ARTFORM_NAME_MAX_LENGTH = 150;

export const ARTFORM_EXHIBITIONS = [
  { id: 'gilded-edit', name: 'The Gilded Edit' },
  { id: 'songs-of-the-forest', name: 'Songs of the Forest' },
  { id: 'temple-and-scroll', name: 'Temple and Scroll' },
];

export function slugifyArtformName(value) {
  const slug = String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return slug;
}

export function validateNewArtform({ name, exhibition } = {}) {
  const errors = {};
  const trimmed = String(name || '').trim();
  if (!trimmed) {
    errors.name = 'Artform name is required.';
  } else if (trimmed.length > ARTFORM_NAME_MAX_LENGTH) {
    errors.name = `Artform name must be ${ARTFORM_NAME_MAX_LENGTH} characters or fewer.`;
  }
  const exhibitionId = exhibition || null;
  if (exhibitionId && !ARTFORM_EXHIBITIONS.some((item) => item.id === exhibitionId)) {
    errors.exhibition = 'Choose a valid exhibition, or No Exhibition.';
  }
  return {
    errors,
    name: trimmed,
    slug: slugifyArtformName(trimmed),
    exhibition: exhibitionId,
  };
}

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

export const ARTWORK_COLOUR_LABELS = {
  vermilion: 'Vermilion',
  indigo: 'Indigo',
  emerald: 'Emerald',
  gold: 'Gold',
  earth: 'Earth',
  ivory: 'Ivory',
  noir: 'Noir',
};

export const ARTWORK_COLOUR_SWATCHES = {
  vermilion: '#a8242f',
  indigo: '#1f3566',
  emerald: '#1f5a3a',
  gold: '#c9973a',
  earth: '#8a4a2a',
  ivory: '#efe6d2',
  noir: '#1d1416',
};

export const ARTWORK_COLOUR_OPTIONS = ARTWORK_COLOUR_IDS.map((id) => ({
  id,
  label: ARTWORK_COLOUR_LABELS[id],
  slug: id,
  name: ARTWORK_COLOUR_LABELS[id],
}));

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

export function canSelectColour(selectedIds, id) {
  return isArtworkColourId(id) && !uniqueColourTags(selectedIds).includes(id);
}

export function addColourTag(selectedIds, id) {
  if (!canSelectColour(selectedIds, id)) {
    return uniqueColourTags(selectedIds);
  }
  return uniqueColourTags([...selectedIds, id]);
}

export function removeColourTag(selectedIds, id) {
  return uniqueColourTags(selectedIds).filter((item) => item !== id);
}

export function initialColourTags(artwork) {
  return uniqueColourTags(artwork?.colourTags);
}

export function colourOptionLabel(id) {
  return ARTWORK_COLOUR_LABELS[id] || id;
}

export function initialArtformIds(artwork) {
  if (Array.isArray(artwork?.artformIds) && artwork.artformIds.length > 0) {
    return uniqueArtformIds(artwork.artformIds);
  }
  return uniqueArtformIds((artwork?.artforms || []).map((item) => item?.id));
}

export function canSelectArtform(selectedIds, id) {
  return Boolean(id) && !uniqueArtformIds(selectedIds).includes(id);
}

export function addArtformId(selectedIds, id) {
  if (!canSelectArtform(selectedIds, id)) {
    return uniqueArtformIds(selectedIds);
  }
  return [...uniqueArtformIds(selectedIds), id];
}

export function removeArtformId(selectedIds, id) {
  return uniqueArtformIds(selectedIds).filter((item) => item !== id);
}

export function artformOptionLabel(option) {
  return String(option?.name || option?.label || '').trim();
}

export function mergeArtformOptions(artforms, artwork) {
  const byId = new Map();
  for (const item of [...(artforms || []), ...(artwork?.artforms || [])]) {
    if (!item?.id || byId.has(item.id)) {
      continue;
    }
    byId.set(item.id, {
      id: item.id,
      label: artformOptionLabel(item),
      slug: item.slug || '',
      name: artformOptionLabel(item),
      exhibition: item.exhibition ?? null,
    });
  }
  return [...byId.values()];
}

export function filterSelectOptions(options, query, excludeIds = []) {
  const needle = String(query || '').trim().toLowerCase();
  const excluded = new Set(excludeIds);
  return (options || []).filter((option) => {
    if (!option?.id || excluded.has(option.id)) {
      return false;
    }
    if (!needle) {
      return true;
    }
    const hay = `${option.label || ''} ${option.slug || ''}`.toLowerCase();
    return hay.includes(needle);
  });
}

export function resolveMediumSelection(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) {
    return { option: '', custom: '' };
  }
  if (ARTWORK_MEDIUM_OPTIONS.includes(trimmed) && trimmed !== ARTWORK_MEDIUM_OTHER) {
    return { option: trimmed, custom: '' };
  }
  return { option: ARTWORK_MEDIUM_OTHER, custom: trimmed };
}

export function serializeMedium(option, custom) {
  if (!option) {
    return '';
  }
  if (option === ARTWORK_MEDIUM_OTHER) {
    return String(custom || '').trim();
  }
  return option;
}

export function validateArtworkClassification({ mediumOption, mediumCustom } = {}) {
  const errors = {};
  const medium = serializeMedium(mediumOption, mediumCustom);
  if (mediumOption === ARTWORK_MEDIUM_OTHER && !medium) {
    errors.medium = 'Enter a custom medium, or choose another option.';
  }
  if (medium.length > ARTWORK_MEDIUM_MAX_LENGTH) {
    errors.medium = `Medium must be ${ARTWORK_MEDIUM_MAX_LENGTH} characters or fewer.`;
  }
  return errors;
}
