import { AUTHENTICITY_LEDGER_ROUTE } from './authenticity-ledger.js';
import { ART_DNA_FEATURE_ID, ART_DNA_ROUTE } from './art-dna.js';
import { COMMISSION_FEATURE_ID, COMMISSION_ROUTE } from './commission-an-artist.js';
import { HANDMADE_ROUTE } from './handmade.js';
import { LIVE_STUDIO_VIEWING_FEATURE_ID, LIVE_STUDIO_VIEWING_ROUTE } from './live-studio-viewing.js';
import { artworkStorefrontImageUrl } from './media.js';
import { completeRakingLight } from './raking-light.js';
import { SIGNS_OF_THE_HAND_ROUTE } from './signs-of-the-hand.js';

export const RAKING_LIGHT_FEATURE_ID = 'raking-light';
export const RAKING_LIGHT_HOMEPAGE_FRAGMENT = 'raking-light';
export const INSIDE_A_MASTERPIECE_FEATURE_ID = 'inside-a-masterpiece';

export const HOMEPAGE_BUY_WITH_CONFIDENCE = {
  kick: 'Buy with confidence',
  title: 'Technology that proves every work is handmade',
  description: 'Inspect, verify and see each original for yourself, from anywhere in the world.',
  titleId: 'homepage-buy-with-confidence-heading',
};

export const BUY_WITH_CONFIDENCE_FEATURES = [
  {
    id: 'signs-of-the-hand',
    title: 'Signs of the hand',
    description: 'Numbered points on every artwork show where to look for the marks of handwork, then zoom right in.',
    cta: 'See the signs',
    href: SIGNS_OF_THE_HAND_ROUTE,
  },
  {
    id: 'authenticity-ledger',
    title: 'Authenticity ledger',
    description: 'Issued works carry a numbered certificate you can check on this site. The ledger page explains the house registry; the sample chain is an illustration, not the live record.',
    cta: 'Inspect a ledger',
    href: AUTHENTICITY_LEDGER_ROUTE,
  },
  {
    id: 'live-studio-viewing',
    title: 'Live studio viewing',
    description: 'See the actual work on a private video call: in daylight, under raking light, front and back.',
    cta: 'Book a viewing',
    href: LIVE_STUDIO_VIEWING_ROUTE,
  },
  {
    id: 'original-or-print',
    title: 'Original or print?',
    description: 'Compare a hand-painted surface with a print under magnification, and learn the six signs of an original.',
    cta: 'Learn the signs',
    href: HANDMADE_ROUTE,
  },
  {
    id: RAKING_LIGHT_FEATURE_ID,
    title: 'Raking light',
    description: 'Compare studio photographs of a work taken under low-angle lighting from the left, the front and the right. This does not detect gold leaf automatically.',
    cta: 'Try raking light',
  },
  {
    id: INSIDE_A_MASTERPIECE_FEATURE_ID,
    title: 'Inside a masterpiece',
    description: 'Travel through a single work, detail by detail, with the story behind each element.',
    cta: 'Step inside',
  },
  {
    id: COMMISSION_FEATURE_ID,
    title: 'Commission an artist',
    description: 'Brief a master and follow your painting from pencil sketch to signature, with studio photos at every stage.',
    cta: 'Start a commission',
    href: COMMISSION_ROUTE,
  },
  {
    id: ART_DNA_FEATURE_ID,
    title: 'Art DNA',
    description: 'Love or pass on twelve works and discover the traditions that speak to you.',
    cta: 'Find your DNA',
    href: ART_DNA_ROUTE,
  },
];

export function rakingLightHomepageHref(artwork) {
  if (!artwork?.id || !completeRakingLight(artwork)) {
    return null;
  }
  return `/artwork/${artwork.id}#${RAKING_LIGHT_HOMEPAGE_FRAGMENT}`;
}

export function masterpieceStoryHomepageHref(artwork) {
  if (!artwork?.id || artwork.masterpieceStoryAvailable !== true) {
    return null;
  }
  return `/artwork/${artwork.id}/inside`;
}

export function liveBuyWithConfidenceFeatures({
  viewingRequestAvailable = false,
  rakingLightArtworkHref = null,
  masterpieceStoryArtworkHref = null,
  commissionAvailable = false,
  artDnaAvailable = false,
} = {}) {
  return BUY_WITH_CONFIDENCE_FEATURES.flatMap((feature) => {
    if (feature.id === LIVE_STUDIO_VIEWING_FEATURE_ID) {
      return viewingRequestAvailable === true ? [feature] : [];
    }
    if (feature.id === RAKING_LIGHT_FEATURE_ID) {
      if (!rakingLightArtworkHref) {
        return [];
      }
      return [{ ...feature, href: rakingLightArtworkHref }];
    }
    if (feature.id === INSIDE_A_MASTERPIECE_FEATURE_ID) {
      if (!masterpieceStoryArtworkHref) {
        return [];
      }
      return [{ ...feature, href: masterpieceStoryArtworkHref }];
    }
    if (feature.id === COMMISSION_FEATURE_ID) {
      return commissionAvailable === true ? [feature] : [];
    }
    if (feature.id === ART_DNA_FEATURE_ID) {
      return artDnaAvailable === true ? [feature] : [];
    }
    if (!feature.href) {
      return [];
    }
    return [feature];
  });
}

export function selectBuyWithConfidenceIllustration(artworks) {
  const items = Array.isArray(artworks) ? artworks : [];
  return items.find((artwork) => artworkStorefrontImageUrl(artwork)) || null;
}
