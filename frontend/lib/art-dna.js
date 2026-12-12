import { ARTWORK_COLOUR_LABELS, ARTWORK_COLOUR_SWATCHES, uniqueColourTags } from './artwork-classification.js';

export const ART_DNA_ROUTE = '/art-dna';
export const ART_DNA_FEATURE_ID = 'art-dna';
export const ART_DNA_ACCOUNT_ROUTE = '/account/art-dna';
export const ART_DNA_STORAGE_KEY = 'art-nzuri.art-dna.v1';
export const ART_DNA_STORAGE_VERSION = 1;
export const ART_DNA_DECK_LIMIT = 12;
export const ART_DNA_RECOMMENDATION_LIMIT = 8;
export const ART_DNA_VOTE_LIMIT = 48;
export const ART_DNA_SWIPE_PX = 90;

export const ART_DNA_COPY = {
  breadcrumb: 'Art DNA',
  kick: 'Art DNA',
  title: 'Discover your taste in twelve works',
  description:
    'Love it or pass. We read the traditions, colours and mediums in the published works you choose — a collecting preference, not a personality test.',
  empty:
    'The salon does not yet have published works with images to build an Art DNA deck. The experience will open as more eligible originals are released.',
  emptyLikes: 'Nothing caught your eye this time. Retake the deck when you are ready.',
  progress: 'swipe, tap or use the arrow keys',
  disclaimer:
    'This reading reflects the published works you loved — their traditions, colours and mediums — not a personality assessment.',
};

export const ART_DNA_TRAITS = [
  {
    id: 'gilded-and-opulent',
    label: 'Gilded and opulent',
    colourIds: ['gold'],
    artformSlugs: ['tanjore', 'thanjavur', 'miniature'],
    mediums: ['Gold Foil'],
  },
  {
    id: 'serene-and-contemplative',
    label: 'Serene and contemplative',
    colourIds: ['indigo', 'ivory'],
    artformSlugs: ['pichwai', 'nathdwara'],
    mediums: [],
  },
  {
    id: 'nature-and-birdsong',
    label: 'Nature and birdsong',
    colourIds: ['emerald', 'earth'],
    artformSlugs: ['pichwai', 'gond'],
    mediums: [],
  },
  {
    id: 'joyful-colour',
    label: 'Joyful colour',
    colourIds: ['vermilion', 'emerald', 'gold'],
    artformSlugs: ['madhubani', 'mithila', 'kalighat'],
    mediums: [],
  },
  {
    id: 'graphic-and-modern',
    label: 'Graphic and modern',
    colourIds: ['noir'],
    artformSlugs: ['warli', 'kalighat'],
    mediums: ['Acrylic on Canvas', 'Ink on Paper'],
  },
  {
    id: 'the-storyteller',
    label: 'The storyteller',
    colourIds: [],
    artformSlugs: ['phad', 'pattachitra', 'kalamkari', 'gond', 'warli'],
    mediums: [],
  },
];

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isArtDnaAvailable(payload) {
  const items = Array.isArray(payload?.items) ? payload.items : [];
  return payload?.available === true && items.length > 0;
}

export function uniqueArtworkIds(ids) {
  const seen = new Set();
  const list = [];
  for (const value of Array.isArray(ids) ? ids : []) {
    const id = String(value || '').trim();
    if (!UUID_PATTERN.test(id) || seen.has(id)) {
      continue;
    }
    seen.add(id);
    list.push(id);
    if (list.length >= ART_DNA_VOTE_LIMIT) {
      break;
    }
  }
  return list;
}

export function votesFromMap(votes) {
  const likedIds = [];
  const passedIds = [];
  for (const [id, vote] of Object.entries(votes && typeof votes === 'object' ? votes : {})) {
    if (!UUID_PATTERN.test(id)) {
      continue;
    }
    if (vote === 'love') {
      likedIds.push(id);
    } else if (vote === 'pass') {
      passedIds.push(id);
    }
  }
  return {
    likedIds: uniqueArtworkIds(likedIds),
    passedIds: uniqueArtworkIds(passedIds).filter((id) => !likedIds.includes(id)),
  };
}

function artformSlugs(artwork) {
  return (Array.isArray(artwork?.artforms) ? artwork.artforms : [])
    .map((item) => item?.slug)
    .filter(Boolean);
}

export function artworkMatchesTrait(artwork, trait) {
  if (!artwork || !trait) {
    return false;
  }
  const colours = uniqueColourTags(artwork.colourTags);
  const slugs = artformSlugs(artwork);
  const medium = String(artwork.medium || '');
  return trait.colourIds.some((id) => colours.includes(id))
    || trait.artformSlugs.some((slug) => slugs.includes(slug))
    || (medium && trait.mediums.includes(medium));
}

export function isTraitSupportedByCatalogue(trait, catalogue) {
  return (Array.isArray(catalogue) ? catalogue : []).some((artwork) => artworkMatchesTrait(artwork, trait));
}

export function buildArtDnaProfile(likedArtworks, catalogue = likedArtworks) {
  const liked = Array.isArray(likedArtworks) ? likedArtworks.filter(Boolean) : [];
  const likedCount = liked.length;
  const traits = ART_DNA_TRAITS.map((trait) => {
    const available = isTraitSupportedByCatalogue(trait, catalogue);
    const matchingCount = liked.filter((artwork) => artworkMatchesTrait(artwork, trait)).length;
    const percent = available && likedCount > 0
      ? Math.round((100 * matchingCount) / likedCount)
      : 0;
    return {
      id: trait.id,
      label: trait.label,
      available,
      matchingCount,
      likedCount,
      percent: available ? percent : null,
    };
  });
  const scored = traits
    .filter((trait) => trait.available && trait.percent > 0)
    .sort((a, b) => b.percent - a.percent
      || ART_DNA_TRAITS.findIndex((item) => item.id === a.id) - ART_DNA_TRAITS.findIndex((item) => item.id === b.id));

  const traditionCounts = new Map();
  const colourCounts = new Map();
  for (const artwork of liked) {
    for (const artform of artwork.artforms || []) {
      if (!artform?.slug) {
        continue;
      }
      const current = traditionCounts.get(artform.slug) || {
        id: artform.id || artform.slug,
        slug: artform.slug,
        name: artform.name || artform.slug,
        count: 0,
      };
      current.count += 1;
      traditionCounts.set(artform.slug, current);
    }
    for (const colour of uniqueColourTags(artwork.colourTags)) {
      colourCounts.set(colour, (colourCounts.get(colour) || 0) + 1);
    }
  }

  return {
    likedCount,
    archetype: scored[0] ? { id: scored[0].id, label: scored[0].label, percent: scored[0].percent } : null,
    traits,
    traditions: [...traditionCounts.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
    colours: [...colourCounts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([id, count]) => ({
        id,
        label: ARTWORK_COLOUR_LABELS[id] || id,
        swatch: ARTWORK_COLOUR_SWATCHES[id] || null,
        count,
      })),
    disclaimer: ART_DNA_COPY.disclaimer,
  };
}

function traitWeightMap(profile) {
  return Object.fromEntries(
    (profile?.traits || [])
      .filter((trait) => trait.available && trait.percent != null)
      .map((trait) => [trait.id, trait.percent]),
  );
}

export function scoreArtDnaRecommendation(artwork, profile) {
  const weights = traitWeightMap(profile);
  let score = 0;
  for (const trait of ART_DNA_TRAITS) {
    if (artworkMatchesTrait(artwork, trait)) {
      score += weights[trait.id] || 0;
    }
  }
  const likedSlugs = new Set((profile?.traditions || []).map((item) => item.slug));
  if (artformSlugs(artwork).some((slug) => likedSlugs.has(slug))) {
    score += 40;
  }
  const likedColours = new Set((profile?.colours || []).map((item) => item.id));
  score += uniqueColourTags(artwork.colourTags).filter((id) => likedColours.has(id)).length * 10;
  return score;
}

function compareRecommendations(a, b) {
  if (b.score !== a.score) {
    return b.score - a.score;
  }
  if (Boolean(b.isFeatured) !== Boolean(a.isFeatured)) {
    return b.isFeatured ? 1 : -1;
  }
  const created = String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  if (created) {
    return created;
  }
  return String(a.id).localeCompare(String(b.id));
}

export function rankArtDnaRecommendations(catalogue, {
  likedIds = [],
  profile,
  limit = ART_DNA_RECOMMENDATION_LIMIT,
} = {}) {
  const excluded = new Set(uniqueArtworkIds(likedIds));
  const ranked = [];
  for (const artwork of Array.isArray(catalogue) ? catalogue : []) {
    if (!artwork?.id || excluded.has(artwork.id)) {
      continue;
    }
    const images = Array.isArray(artwork.images) ? artwork.images : [];
    if (!images.some((image) => image?.storagePath)) {
      continue;
    }
    ranked.push({
      artwork,
      score: scoreArtDnaRecommendation(artwork, profile),
      isFeatured: artwork.isFeatured === true,
      createdAt: artwork.createdAt,
      id: artwork.id,
    });
  }
  ranked.sort(compareRecommendations);
  return ranked.slice(0, limit).map((item) => item.artwork);
}

export function mergeArtDnaVotes(account, guest) {
  const accountLikes = uniqueArtworkIds(account?.likedIds);
  const accountPasses = uniqueArtworkIds(account?.passedIds).filter((id) => !accountLikes.includes(id));
  const guestLikes = uniqueArtworkIds(guest?.likedIds);
  const guestPasses = uniqueArtworkIds(guest?.passedIds).filter((id) => !guestLikes.includes(id));
  const likedIds = uniqueArtworkIds([...accountLikes, ...guestLikes]);
  const passedIds = uniqueArtworkIds([...accountPasses, ...guestPasses]).filter((id) => !likedIds.includes(id));
  return { likedIds, passedIds };
}

export function isEmptyArtDnaGuest(payload) {
  const likes = uniqueArtworkIds(payload?.likedIds);
  const passes = uniqueArtworkIds(payload?.passedIds);
  return likes.length === 0 && passes.length === 0;
}

export function emptyArtDnaState(deck = []) {
  return {
    version: ART_DNA_STORAGE_VERSION,
    deck: Array.isArray(deck) ? deck : [],
    index: 0,
    votes: {},
    completed: false,
  };
}

export function parseArtDnaState(raw) {
  if (!raw || typeof raw !== 'object' || raw.version !== ART_DNA_STORAGE_VERSION) {
    return null;
  }
  const deck = Array.isArray(raw.deck)
    ? raw.deck.filter((item) => item && UUID_PATTERN.test(item.id) && Array.isArray(item.images))
    : [];
  if (deck.length === 0) {
    return null;
  }
  const votes = {};
  for (const [id, vote] of Object.entries(raw.votes && typeof raw.votes === 'object' ? raw.votes : {})) {
    if (UUID_PATTERN.test(id) && (vote === 'love' || vote === 'pass')) {
      votes[id] = vote;
    }
  }
  const index = Number.isInteger(raw.index) ? Math.min(Math.max(raw.index, 0), deck.length) : 0;
  return {
    version: ART_DNA_STORAGE_VERSION,
    deck,
    index,
    votes,
    completed: raw.completed === true || index >= deck.length,
  };
}

export function readArtDnaState(storage) {
  try {
    const raw = storage?.getItem?.(ART_DNA_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    return parseArtDnaState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeArtDnaState(storage, state) {
  if (!storage?.setItem) {
    return false;
  }
  try {
    storage.setItem(ART_DNA_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearArtDnaState(storage) {
  try {
    storage?.removeItem?.(ART_DNA_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function selectArtDnaDeck(artworks, { limit = ART_DNA_DECK_LIMIT } = {}) {
  const eligible = [];
  const seen = new Set();
  for (const artwork of Array.isArray(artworks) ? artworks : []) {
    if (!artwork?.id || seen.has(artwork.id)) {
      continue;
    }
    const images = Array.isArray(artwork.images) ? artwork.images : [];
    if (!images.some((image) => image?.storagePath)) {
      continue;
    }
    seen.add(artwork.id);
    eligible.push(artwork);
  }
  const groups = new Map();
  for (const item of eligible) {
    const key = artformSlugs(item)[0] || '_untagged';
    const list = groups.get(key) || [];
    list.push(item);
    groups.set(key, list);
  }
  const keys = [...groups.keys()].sort();
  const picked = [];
  const pickedIds = new Set();
  let added = true;
  while (picked.length < limit && added) {
    added = false;
    for (const key of keys) {
      if (picked.length >= limit) {
        break;
      }
      const next = groups.get(key).find((item) => !pickedIds.has(item.id));
      if (next) {
        picked.push(next);
        pickedIds.add(next.id);
        added = true;
      }
    }
  }
  return picked;
}
