export const VIRTUAL_GALLERY_ROUTE = '/gallery';
export const GALLERY_MAX_WORKS = 11;

export const GALLERY_ROOM = {
  width: 1400,
  depth: 1600,
  height: 700,
};

export const GALLERY_CAMERA = {
  initialYaw: 0,
  initialDepth: 520,
  yawStep: 20,
  walkStep: 150,
  minDepth: -500,
  maxDepth: 700,
  dragSensitivity: 0.25,
  dragClickThreshold: 6,
};

export const ARTFORM_ALIASES = {
  tanjore: ['tanjore', 'thanjavur'],
  miniature: ['miniature'],
  pichwai: ['pichwai', 'pichvai', 'pichhwai', 'nathdwara'],
  gond: ['gond'],
  warli: ['warli'],
  madhubani: ['madhubani', 'mithila'],
  kalighat: ['kalighat'],
  mural: ['mural', 'kerala mural'],
  pattachitra: ['pattachitra', 'patta chitra'],
  phad: ['phad'],
  kalamkari: ['kalamkari'],
  lippan: ['lippan', 'mud mirror'],
};

export const VIRTUAL_EXHIBITIONS = [
  {
    id: 'gilded-edit',
    name: 'The Gilded Edit',
    wallColor: '#173a2d',
    ink: '#f3e6c4',
    artforms: ['tanjore', 'miniature', 'pichwai'],
  },
  {
    id: 'songs-of-the-forest',
    name: 'Songs of the Forest',
    wallColor: '#ece3d2',
    ink: '#2b1530',
    artforms: ['gond', 'warli', 'madhubani', 'kalighat'],
  },
  {
    id: 'temple-and-scroll',
    name: 'Temple and Scroll',
    wallColor: '#5a1f26',
    ink: '#f3e6c4',
    artforms: ['mural', 'pattachitra', 'phad', 'kalamkari', 'lippan'],
  },
];

function asList(value) {
  if (Array.isArray(value)) {
    return value;
  }
  if (Array.isArray(value?.items)) {
    return value.items;
  }
  return [];
}

export function normalizeGalleryText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function galleryArtworkSearchText(artwork) {
  const categories = asList(artwork?.categories);
  return normalizeGalleryText([
    artwork?.title,
    artwork?.medium,
    artwork?.technique,
    artwork?.material,
    artwork?.description,
    ...categories.map((item) => item?.name),
    ...categories.map((item) => item?.slug),
  ].filter(Boolean).join(' '));
}

export function galleryTextHasToken(haystack, token) {
  const needle = normalizeGalleryText(token);
  const hay = ` ${normalizeGalleryText(haystack)} `;
  if (!needle) {
    return false;
  }
  if (needle.includes(' ')) {
    return hay.includes(` ${needle} `);
  }
  return hay.split(' ').some((word) => word === needle || word === `${needle}s`);
}

export function artworkHasGalleryImage(artwork) {
  const images = asList(artwork?.images);
  return images.some((image) => Boolean(image?.storagePath));
}

export function isVirtualGalleryEligible(artwork) {
  return Boolean(
    artwork?.id
    && artwork.status === 'published'
    && artworkHasGalleryImage(artwork),
  );
}

export function attachArtworkCategories(artworks, categories) {
  const categoryList = asList(categories);
  const byId = new Map(
    categoryList
      .filter((item) => item?.id)
      .map((item) => [item.id, {
        id: item.id,
        name: item.name || '',
        slug: item.slug || '',
      }]),
  );

  return asList(artworks).map((artwork) => {
    const existing = asList(artwork?.categories).filter((item) => item?.name || item?.slug);
    if (existing.length > 0) {
      return artwork;
    }
    const ids = asList(artwork?.categoryIds);
    return {
      ...artwork,
      categories: ids.map((id) => byId.get(id)).filter(Boolean),
    };
  });
}

export function publishedGalleryArtworks(artworks, categories) {
  return attachArtworkCategories(artworks, categories).filter(isVirtualGalleryEligible);
}

export function exhibitionTokens(exhibition) {
  return (exhibition?.artforms || []).flatMap((id) => ARTFORM_ALIASES[id] || [id]);
}

export function artworkStructuredArtformTokens(artwork) {
  return asList(artwork?.artforms).flatMap((item) => {
    const slug = normalizeGalleryText(item?.slug || item?.name);
    if (!slug) {
      return [];
    }
    const aliases = ARTFORM_ALIASES[slug] || [];
    return [slug, ...aliases.map((alias) => normalizeGalleryText(alias))];
  });
}

export function artworkHasStructuredArtforms(artwork) {
  return artworkStructuredArtformTokens(artwork).length > 0;
}

export function exhibitionSlugSet(exhibition) {
  const tokens = new Set();
  for (const artform of exhibition?.artforms || []) {
    tokens.add(normalizeGalleryText(artform));
    for (const alias of ARTFORM_ALIASES[artform] || []) {
      tokens.add(normalizeGalleryText(alias));
    }
  }
  return tokens;
}

export function artworkMatchesExhibition(artwork, exhibition) {
  if (!isVirtualGalleryEligible(artwork) || !exhibition) {
    return false;
  }
  if (artworkHasStructuredArtforms(artwork)) {
    const assigned = asList(artwork.artforms).some((item) => item?.exhibition === exhibition.id);
    const tokens = exhibitionSlugSet(exhibition);
    const slugMatch = artworkStructuredArtformTokens(artwork).some((token) => tokens.has(token));
    return assigned || slugMatch;
  }
  const haystack = galleryArtworkSearchText(artwork);
  return exhibitionTokens(exhibition).some((token) => galleryTextHasToken(haystack, token));
}

export function exhibitionWorks(artworks, exhibition, { claimedLegacy } = {}) {
  const seen = new Set();
  const works = [];
  for (const artwork of asList(artworks)) {
    if (!artworkMatchesExhibition(artwork, exhibition)) {
      continue;
    }
    if (!artworkHasStructuredArtforms(artwork) && claimedLegacy?.has(artwork.id)) {
      continue;
    }
    if (seen.has(artwork.id)) {
      continue;
    }
    seen.add(artwork.id);
    works.push(artwork);
    if (works.length >= GALLERY_MAX_WORKS) {
      break;
    }
  }
  return works;
}

export function distributeGalleryWalls(works) {
  const selected = asList(works).slice(0, GALLERY_MAX_WORKS);
  return {
    front: selected.slice(0, 3),
    right: selected.slice(3, 6),
    left: selected.slice(6, 9),
    back: selected.slice(9, 11),
  };
}

export function buildExhibitionRooms(artworks, categories) {
  const published = publishedGalleryArtworks(artworks, categories);
  const claimedLegacy = new Set();
  return VIRTUAL_EXHIBITIONS.map((exhibition) => {
    const works = exhibitionWorks(published, exhibition, { claimedLegacy });
    for (const artwork of works) {
      if (!artworkHasStructuredArtforms(artwork)) {
        claimedLegacy.add(artwork.id);
      }
    }
    return {
      ...exhibition,
      works,
      walls: distributeGalleryWalls(works),
      empty: works.length === 0,
    };
  });
}

export function clampGalleryDepth(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return GALLERY_CAMERA.initialDepth;
  }
  return Math.min(GALLERY_CAMERA.maxDepth, Math.max(GALLERY_CAMERA.minDepth, number));
}

export function galleryPerspective(clientWidth) {
  const width = Number(clientWidth);
  if (!Number.isFinite(width) || width <= 0) {
    return 900;
  }
  return Math.max(320, Math.min(900, width * 0.75));
}

export function galleryCameraTransform(yaw, cz, perspective) {
  return `translateZ(${perspective}px) rotateY(${yaw}deg) translate3d(0,0,${-cz}px)`;
}

export function createGalleryCamera(overrides = {}) {
  return {
    yaw: GALLERY_CAMERA.initialYaw,
    cz: GALLERY_CAMERA.initialDepth,
    ...overrides,
  };
}

export function applyGalleryMove(camera, key) {
  const next = createGalleryCamera(camera);
  if (key === 'left') {
    next.yaw -= GALLERY_CAMERA.yawStep;
  } else if (key === 'right') {
    next.yaw += GALLERY_CAMERA.yawStep;
  } else if (key === 'fwd' || key === 'back') {
    const radians = next.yaw * Math.PI / 180;
    const step = key === 'fwd' ? -GALLERY_CAMERA.walkStep : GALLERY_CAMERA.walkStep;
    next.cz = clampGalleryDepth(next.cz + step * Math.cos(radians));
  }
  return next;
}

export function clampGalleryRoom(index, count = VIRTUAL_EXHIBITIONS.length) {
  const total = Math.max(1, Number(count) || VIRTUAL_EXHIBITIONS.length);
  const number = Math.trunc(Number(index));
  if (!Number.isFinite(number)) {
    return 0;
  }
  return Math.min(total - 1, Math.max(0, number));
}

export function nextGalleryRoom(index, count = VIRTUAL_EXHIBITIONS.length) {
  const total = Math.max(1, Number(count) || VIRTUAL_EXHIBITIONS.length);
  return (clampGalleryRoom(index, total) + 1) % total;
}

export function artworkDetailHref(artwork) {
  return artwork?.id ? `/artwork/${artwork.id}` : null;
}

export function isGildedExhibition(exhibition) {
  return exhibition?.id === 'gilded-edit';
}

export function galleryKeyboardAction(key, { target } = {}) {
  const node = target;
  if (node?.closest) {
    if (node.closest('input, textarea, select, [contenteditable="true"]')) {
      return null;
    }
    if (!node.closest('.g3-page') && node.closest('a[href], button, [role="combobox"]')) {
      return null;
    }
  }
  return {
    ArrowLeft: 'left',
    ArrowRight: 'right',
    ArrowUp: 'fwd',
    ArrowDown: 'back',
  }[key] || null;
}
