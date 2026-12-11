import { HANDMADE_ROUTE } from './handmade.js';
import { artworkStorefrontImageUrl } from './media.js';
import { SIGNS_OF_THE_HAND_ROUTE } from './signs-of-the-hand.js';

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
    description: 'Each work’s history is sealed with digital fingerprints. Change one detail and the chain shows it.',
    cta: 'Inspect a ledger',
  },
  {
    id: 'live-studio-viewing',
    title: 'Live studio viewing',
    description: 'See the actual work on a private video call: in daylight, under raking light, front and back.',
    cta: 'Book a viewing',
  },
  {
    id: 'original-or-print',
    title: 'Original or print?',
    description: 'Compare a hand-painted surface with a print under magnification, and learn the six signs of an original.',
    cta: 'Learn the signs',
    href: HANDMADE_ROUTE,
  },
  {
    id: 'raking-light',
    title: 'Raking light',
    description: 'Light the surface from the side, as conservators do, to reveal relief, brush ridges and real gold leaf.',
    cta: 'Try raking light',
  },
  {
    id: 'inside-a-masterpiece',
    title: 'Inside a masterpiece',
    description: 'Travel through a single work, detail by detail, with the story behind each element.',
    cta: 'Step inside',
  },
  {
    id: 'commission-an-artist',
    title: 'Commission an artist',
    description: 'Brief a master and follow your painting from pencil sketch to signature, with studio photos at every stage.',
    cta: 'Start a commission',
  },
  {
    id: 'art-dna',
    title: 'Art DNA',
    description: 'Love or pass on twelve works and discover the traditions that speak to you.',
    cta: 'Find your DNA',
  },
];

export function liveBuyWithConfidenceFeatures() {
  return BUY_WITH_CONFIDENCE_FEATURES.filter((feature) => feature.href);
}

export function selectBuyWithConfidenceIllustration(artworks) {
  const items = Array.isArray(artworks) ? artworks : [];
  return items.find((artwork) => artworkStorefrontImageUrl(artwork)) || null;
}
