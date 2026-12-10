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

export function artworkBelongsToSpotlightArtist(artwork, artist) {
  if (!artwork?.id) {
    return false;
  }
  const artistId = artist?.id ? String(artist.id) : '';
  if (!artistId) {
    return true;
  }
  const ownerId = artwork.artist?.id || artwork.artistId;
  if (!ownerId) {
    return true;
  }
  return String(ownerId) === artistId;
}

export function selectSpotlightArtworks(items, { limit = 3, artist = null } = {}) {
  return (Array.isArray(items) ? items : [])
    .filter((artwork) => artworkBelongsToSpotlightArtist(artwork, artist))
    .slice(0, limit);
}
