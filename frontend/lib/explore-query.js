import { ARTWORK_COLOUR_LABELS, parseColourQueryIds } from './artwork-classification.js';

export const PRICE_BANDS = [
  { label: 'Under ₹1,00,000', minPricePaise: '', maxPricePaise: '10000000' },
  { label: '₹1,00,000 – ₹3,00,000', minPricePaise: '10000000', maxPricePaise: '30000000' },
  { label: '₹3,00,000+', minPricePaise: '30000000', maxPricePaise: '' },
];

export const FILTER_KEYS = ['q', 'artform', 'colour', 'categoryId', 'collectionId', 'minPricePaise', 'maxPricePaise', 'featured'];

const ARTFORM_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function parseArtformSlugs(value) {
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

function isActiveFilterValue(key, query) {
  if (key === 'featured') {
    return query?.featured === 'true';
  }
  return Boolean(query?.[key]);
}

export function parseExploreQuery(searchParams) {
  return {
    q: searchParams.q || '',
    artform: parseArtformSlugs(searchParams.artform).join(','),
    colour: parseColourQueryIds(searchParams.colour).join(','),
    categoryId: searchParams.categoryId || '',
    collectionId: searchParams.collectionId || '',
    minPricePaise: searchParams.minPricePaise || '',
    maxPricePaise: searchParams.maxPricePaise || '',
    featured: searchParams.featured || '',
    page: searchParams.page || '1',
    limit: searchParams.limit || '18',
  };
}

export function exploreHref(query, page) {
  const params = new URLSearchParams();
  Object.entries({ ...query, page }).forEach(([key, value]) => {
    if (key === 'featured' && value !== 'true') {
      return;
    }
    if (key === 'artform') {
      const slugs = parseArtformSlugs(value);
      if (slugs.length) {
        params.set('artform', slugs.join(','));
      }
      return;
    }
    if (key === 'colour') {
      const colours = parseColourQueryIds(value);
      if (colours.length) {
        params.set('colour', colours.join(','));
      }
      return;
    }
    if (value) {
      params.set(key, String(value));
    }
  });
  const qs = params.toString();
  return qs ? `/explore?${qs}` : '/explore';
}

export function exploreHasActiveFilters(query) {
  return FILTER_KEYS.some((key) => isActiveFilterValue(key, query));
}

export function clearedExploreQuery(query = {}) {
  return {
    q: '',
    artform: '',
    colour: '',
    categoryId: '',
    collectionId: '',
    minPricePaise: '',
    maxPricePaise: '',
    featured: '',
    page: 1,
    limit: query.limit || '18',
  };
}

export function priceBandLabel(minPricePaise, maxPricePaise) {
  const min = minPricePaise || '';
  const max = maxPricePaise || '';
  const band = PRICE_BANDS.find(
    (item) => (item.minPricePaise || '') === min && (item.maxPricePaise || '') === max,
  );
  return band?.label || null;
}

export function exploreFilterChips(query, { categories = [], collections = [], artforms = [] } = {}) {
  const chips = [];
  if (query?.q) {
    chips.push({
      id: 'q',
      group: 'Search',
      label: query.q,
      clear: { q: '' },
    });
  }
  const selectedArtforms = parseArtformSlugs(query?.artform);
  if (selectedArtforms.length) {
    selectedArtforms.forEach((slug) => {
      const artform = artforms.find((item) => item.slug === slug);
      chips.push({
        id: `artform-${slug}`,
        group: 'Artform',
        label: artform?.name || slug,
        clear: {
          artform: selectedArtforms.filter((item) => item !== slug).join(','),
        },
      });
    });
  }
  const selectedColours = parseColourQueryIds(query?.colour);
  if (selectedColours.length) {
    selectedColours.forEach((id) => {
      chips.push({
        id: `colour-${id}`,
        group: 'Colour',
        label: ARTWORK_COLOUR_LABELS[id] || id,
        clear: {
          colour: selectedColours.filter((item) => item !== id).join(','),
        },
      });
    });
  }
  if (query?.categoryId) {
    const category = categories.find((item) => item.id === query.categoryId);
    chips.push({
      id: 'categoryId',
      group: 'Category',
      label: category?.name || 'Selected series',
      clear: { categoryId: '' },
    });
  }
  if (query?.collectionId) {
    const collection = collections.find((item) => item.id === query.collectionId);
    chips.push({
      id: 'collectionId',
      group: 'Collection',
      label: collection?.name || 'Selected collection',
      clear: { collectionId: '' },
    });
  }
  if (query?.minPricePaise || query?.maxPricePaise) {
    chips.push({
      id: 'price',
      group: 'Budget',
      label: priceBandLabel(query.minPricePaise, query.maxPricePaise) || 'Selected valuation',
      clear: { minPricePaise: '', maxPricePaise: '' },
    });
  }
  if (query?.featured === 'true') {
    chips.push({
      id: 'featured',
      group: 'Featured',
      label: 'Featured lots',
      clear: { featured: '' },
    });
  }
  return chips;
}

export function applyExploreChipClear(query, clear) {
  return {
    ...query,
    ...clear,
    page: 1,
  };
}
