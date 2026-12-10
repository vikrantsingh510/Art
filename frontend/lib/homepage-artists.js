export const HOMEPAGE_MASTER_ARTISTS_LIMIT = 16;

export function publishedArtists(items) {
  return (Array.isArray(items) ? items : []).filter((artist) => (
    artist
    && artist.id
    && artist.slug
    && artist.status !== 'draft'
  ));
}

export function selectMasterArtists(items) {
  return publishedArtists(items);
}

function firstCataloguePhrase(value) {
  const text = String(value || '').trim();
  if (!text) {
    return '';
  }
  return text.split(/[.,;|/]| {2,}/)[0].replace(/\s+/g, ' ').trim();
}

export function artistTraditionRegionLabel(artist) {
  const tradition = firstCataloguePhrase(artist?.artisticStyle) || firstCataloguePhrase(artist?.medium);
  const region = firstCataloguePhrase(artist?.location);
  if (tradition && region) {
    return `${tradition} · ${region}`;
  }
  return tradition || region;
}

export function isArtistVerified(artist) {
  if (!artist || typeof artist !== 'object') {
    return false;
  }
  if (artist.verified === true || artist.isVerified === true) {
    return true;
  }
  if (typeof artist.verifiedAt === 'string' && artist.verifiedAt.trim()) {
    return true;
  }
  return artist.verifiedAt instanceof Date && !Number.isNaN(artist.verifiedAt.valueOf());
}

export function selectHomepageArtists(items, { knowLimit = 3, featuredArtist = null } = {}) {
  const published = publishedArtists(items);
  const pinned = featuredArtist
    && featuredArtist.id
    && featuredArtist.status !== 'draft'
    ? featuredArtist
    : null;
  const withPortrait = published.filter((artist) => artist.profileImagePath);
  const featured = pinned || withPortrait[0] || published[0] || null;
  const known = published
    .filter((artist) => artist.id !== featured?.id)
    .slice(0, knowLimit);

  return { featured, known };
}

export function shouldHydrateHomepageFeaturedArtist(featured, pinnedArtist) {
  if (!featured?.slug || featured.status === 'draft') {
    return false;
  }
  if (
    pinnedArtist?.id
    && pinnedArtist.status !== 'draft'
    && String(pinnedArtist.id) === String(featured.id)
  ) {
    return false;
  }
  return true;
}

export async function hydrateHomepageFeaturedArtist(featured, pinnedArtist, loadBySlug) {
  if (!shouldHydrateHomepageFeaturedArtist(featured, pinnedArtist)) {
    return featured || null;
  }

  try {
    const detail = await loadBySlug(featured.slug);
    if (!detail || detail.status === 'draft') {
      return featured;
    }
    if (featured.id && detail.id && String(featured.id) !== String(detail.id)) {
      return featured;
    }
    return { ...featured, ...detail };
  } catch {
    return featured;
  }
}

export function artistPlainText(value) {
  return String(value || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)/g, '$1')
    .replace(/[#>*_`~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function artistExcerpt(value, maxLength = 320) {
  const plain = artistPlainText(value);
  if (!plain) {
    return '';
  }
  if (plain.length <= maxLength) {
    return plain;
  }
  const sliced = plain.slice(0, maxLength);
  const lastSpace = sliced.lastIndexOf(' ');
  const clipped = lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced;
  return `${clipped.trim()}…`;
}

export function artistFocusCopy(artist) {
  const shortBio = artistPlainText(artist?.shortBio);
  const biography = artistExcerpt(artist?.biography, 360);
  const body = biography && biography !== shortBio ? biography : '';

  return {
    headline: shortBio || null,
    body: body || (!shortBio && biography ? biography : null),
  };
}

export function artistFirstName(name) {
  return String(name || '').trim().split(/\s+/).filter(Boolean)[0] || '';
}

export function artistSpotlightCtaLabel(artist) {
  const first = artistFirstName(artist?.name);
  return first ? `Explore ${first}\u2019s work` : 'Explore artist\u2019s work';
}

export function artistSpotlightHref(artist) {
  return artist?.slug ? `/artists/${artist.slug}` : '/artists';
}

export function artistSpotlightBio(artist) {
  return artistExcerpt(artist?.biography, 320) || artistExcerpt(artist?.shortBio, 220);
}

export function firstArtworkArtformName(works) {
  for (const artwork of Array.isArray(works) ? works : []) {
    const artforms = Array.isArray(artwork?.artforms) ? artwork.artforms : [];
    const named = artforms.find((item) => item?.name);
    if (named?.name) {
      return String(named.name).trim();
    }
  }
  return '';
}

export function artistSpotlightMeta(artist, works = []) {
  const artform = firstArtworkArtformName(works)
    || firstCataloguePhrase(artist?.artisticStyle)
    || firstCataloguePhrase(artist?.medium);
  const region = firstCataloguePhrase(artist?.location);
  if (artform && region) {
    return `${artform} · ${region}`;
  }
  return artform || region || '';
}

export function artistCategoryLabel(artist) {
  return artist?.location || artist?.artisticStyle || artist?.medium || '';
}

export function artistWorksHref(artist) {
  return artist?.slug ? `/artists/${artist.slug}#works` : '/artists';
}

export function artistStoryHref(artist) {
  return artist?.slug ? `/artists/${artist.slug}#story` : '/artists';
}
