export function selectHomepageArtworks(featuredItems, latestItems, { limit = 8 } = {}) {
  const selected = [];
  const seen = new Set();

  for (const artwork of [...(featuredItems || []), ...(latestItems || [])]) {
    if (!artwork?.id || seen.has(artwork.id)) {
      continue;
    }
    seen.add(artwork.id);
    selected.push(artwork);
    if (selected.length >= limit) {
      break;
    }
  }

  return selected;
}

export function takeHomepageCuratorArtwork(artworks) {
  const items = Array.isArray(artworks) ? artworks : [];
  return items[0] || null;
}

export function takeHomepageArtworkGrid(artworks) {
  const items = Array.isArray(artworks) ? artworks : [];
  return items.slice(1);
}

export function selectSpotlightArtworks(items, { limit = 3 } = {}) {
  return (Array.isArray(items) ? items : [])
    .filter((artwork) => artwork && artwork.id)
    .slice(0, limit);
}
