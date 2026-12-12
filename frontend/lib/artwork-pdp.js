import {
  getArtFinderMoodOption,
  getArtFinderRoomOption,
  uniqueMoodTags,
  uniqueRoomTags,
} from './art-finder.js';
import { AUTHENTICITY_LEDGER_ROUTE } from './authenticity-ledger.js';
import { exploreHref } from './explore-query.js';
import { availabilityLabel, formatDimensions } from './format.js';
import { HANDMADE_ROUTE, HANDMADE_VERIFY_HREF } from './handmade.js';

export const PDP_RELATED_LIMIT = 8;
export const PDP_FRAMING_INCLUDED_ID = 'catalogued';
export const PDP_WALL_FRAGMENT = 'pdp-wall';

export const PDP_SHIPPING_COPY = {
  title: 'Shipping, insurance and returns',
  body:
    'Works are packed by the salon. Insured transit and delivery times are confirmed after acquisition, not as a flat promise on this page. Return terms are agreed in writing with your order.',
};

export const PDP_CARE_COPY = {
  title: 'Care',
  body:
    'Hang away from direct sun and damp walls. Do not wipe or wet the painted surface. Ask the salon before reframing or cleaning.',
};

export const PDP_FRAMING_NOTE =
  'The listed price is for the work as catalogued. Separate framing is not a storefront option in this release, and adding to bag does not attach a frame SKU.';

export const PDP_EDITION_COPY = 'Original, one of one';

export const PDP_CERTIFICATE_COPY =
  'Issued certificates can be checked on this site. Registry verification is not laboratory authentication.';

export function pdpArtform(artwork) {
  const first = Array.isArray(artwork?.artforms) ? artwork.artforms.find((item) => item?.name || item?.slug) : null;
  return first || null;
}

export function pdpArtformLabel(artwork) {
  const artform = pdpArtform(artwork);
  return String(artform?.name || '').trim() || null;
}

export function pdpArtformSlug(artwork) {
  const slug = String(pdpArtform(artwork)?.slug || '').trim();
  return slug || null;
}

export function pdpArtformHref(artwork) {
  const slug = pdpArtformSlug(artwork);
  return slug ? exploreHref({ artform: slug }) : '/explore';
}

export function pdpArtistName(artwork, artist = null) {
  return String(artist?.name || artwork?.artist?.name || artwork?.artistName || '').trim() || null;
}

export function pdpArtistSlug(artwork, artist = null) {
  return String(artist?.slug || artwork?.artist?.slug || '').trim() || null;
}

export function pdpRegionLabel(artist = null) {
  return String(artist?.location || '').trim() || null;
}

export function pdpEyebrow(artwork, artist = null) {
  return [pdpArtformLabel(artwork), pdpRegionLabel(artist)].filter(Boolean).join(' · ') || null;
}

export function pdpAboutText(artwork) {
  return String(artwork?.story || artwork?.description || '').trim() || null;
}

export function pdpListenText(artwork, artist = null) {
  const parts = [];
  const title = String(artwork?.title || '').trim();
  if (title) {
    parts.push(title);
  }
  const name = pdpArtistName(artwork, artist);
  if (name) {
    parts.push(`by ${name}`);
  }
  const artform = pdpArtformLabel(artwork);
  if (artform) {
    parts.push(artform);
  }
  if (artwork?.yearCreated) {
    parts.push(`catalogued year ${artwork.yearCreated}`);
  }
  const dimensions = formatDimensions(artwork);
  if (dimensions) {
    parts.push(dimensions);
  }
  const about = pdpAboutText(artwork);
  if (about) {
    parts.push(about);
  }
  return parts.join('. ').trim();
}

export function pdpDispatchCopy(artwork) {
  if (artwork?.isPurchasable) {
    return 'Available. Dispatch is confirmed with the salon after the bag is reserved. This release does not take payment at this step.';
  }
  return `${availabilityLabel(artwork)}. It cannot be added to the bag while it is unavailable.`;
}

export function pdpFramingOptions() {
  return [
    {
      id: PDP_FRAMING_INCLUDED_ID,
      label: 'As catalogued',
      priceLabel: 'Included',
      note: PDP_FRAMING_NOTE,
    },
  ];
}

export function pdpTrustItems() {
  return [
    { id: 'handmade', label: 'Handmade original', href: HANDMADE_ROUTE },
    { id: 'verify', label: 'Check a certificate', href: HANDMADE_VERIFY_HREF },
    { id: 'ledger', label: 'Authenticity ledger', href: AUTHENTICITY_LEDGER_ROUTE },
  ];
}

export function pdpDetailRows(artwork) {
  const rows = [];
  const dimensions = formatDimensions(artwork);
  if (dimensions) {
    rows.push({ label: 'Size', value: dimensions });
  }
  if (artwork?.medium) {
    rows.push({ label: 'Medium', value: String(artwork.medium) });
  }
  if (artwork?.material) {
    rows.push({ label: 'Material', value: String(artwork.material) });
  }
  if (artwork?.technique) {
    rows.push({ label: 'Technique', value: String(artwork.technique) });
  }
  if (artwork?.yearCreated) {
    rows.push({ label: 'Year', value: String(artwork.yearCreated) });
  }
  rows.push({ label: 'Edition', value: PDP_EDITION_COPY });
  rows.push({
    label: 'Certificate',
    value: PDP_CERTIFICATE_COPY,
    href: HANDMADE_VERIFY_HREF,
    hrefLabel: 'Verify a certificate',
  });
  const rooms = uniqueRoomTags(artwork?.suitableRooms)
    .map((id) => getArtFinderRoomOption(id)?.label)
    .filter(Boolean);
  if (rooms.length) {
    rows.push({ label: 'Suitable rooms', value: rooms.join(', ') });
  }
  const themes = uniqueMoodTags(artwork?.moodTags)
    .map((id) => getArtFinderMoodOption(id)?.label)
    .filter(Boolean);
  if (themes.length) {
    rows.push({ label: 'Themes', value: themes.join(', ') });
  }
  return rows;
}

export function pdpArtistExperience(artist) {
  const years = Number(artist?.yearsOfPractice ?? artist?.yearsExperience ?? artist?.experienceYears);
  if (!Number.isFinite(years) || years <= 0) {
    return null;
  }
  return `${Math.trunc(years)} years of practice`;
}

export function pdpArtistSubtitle(artwork, artist = null) {
  return [pdpArtformLabel(artwork), pdpArtistExperience(artist)].filter(Boolean).join(' · ') || null;
}

export function isStorefrontRelatedCandidate(candidate, sourceId) {
  if (!candidate?.id || candidate.id === sourceId) {
    return false;
  }
  if (candidate.status && candidate.status !== 'published') {
    return false;
  }
  if (candidate.isPurchasable === false) {
    return false;
  }
  return true;
}

export function artworkSharesArtform(candidate, slugs) {
  const wanted = Array.isArray(slugs) ? slugs.filter(Boolean) : [];
  if (wanted.length === 0) {
    return false;
  }
  const have = new Set((candidate?.artforms || []).map((item) => item?.slug).filter(Boolean));
  return wanted.some((slug) => have.has(slug));
}

export function selectRelatedArtworks(artwork, candidates, limit = PDP_RELATED_LIMIT) {
  const sourceId = artwork?.id;
  const slugs = [pdpArtformSlug(artwork)].filter(Boolean);
  const list = Array.isArray(candidates) ? candidates : [];
  const eligible = list.filter((item) => isStorefrontRelatedCandidate(item, sourceId));
  const matched = eligible.filter((item) => artworkSharesArtform(item, slugs));
  const rest = eligible.filter((item) => !artworkSharesArtform(item, slugs));
  return [...matched, ...rest].slice(0, limit);
}

export function galleryThumbLabel(image, index) {
  const alt = String(image?.altText || '').trim();
  if (alt) {
    return alt;
  }
  return index === 0 ? 'Catalogue view' : `Catalogue photograph ${index + 1}`;
}

export { AUTHENTICITY_LEDGER_ROUTE, HANDMADE_ROUTE, HANDMADE_VERIFY_HREF };
