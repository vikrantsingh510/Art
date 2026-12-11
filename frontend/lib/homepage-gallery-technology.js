import { primaryArtworkImage } from './media.js';

export const MATCH_MY_ROOM_ROUTE = '/match-my-room';

const ARTWORK_ID_PATTERN = /^[0-9a-f-]{36}$/i;

export function deepZoomArtworkHref(artwork) {
  const id = artwork?.id ? String(artwork.id) : '';
  if (!ARTWORK_ID_PATTERN.test(id)) {
    return null;
  }
  return `/artwork/${id}`;
}

export function selectDeepZoomArtwork(artworks) {
  const items = Array.isArray(artworks) ? artworks : [];
  const withImage = items.find((item) => deepZoomArtworkHref(item) && primaryArtworkImage(item));
  if (withImage) {
    return withImage;
  }
  return items.find((item) => deepZoomArtworkHref(item)) || null;
}

export const HOMEPAGE_GALLERY_TECHNOLOGY = {
  kick: 'Gallery technology',
  title: 'See it, place it, live with it',
  description: 'Tools that help you choose with confidence, from anywhere in the world.',
  titleId: 'homepage-gallery-technology-heading',
};

export const HOMEPAGE_GALLERY_TECHNOLOGY_FEATURES = [
  {
    id: 'ai-advisor',
    icon: 'message',
    title: 'Nzuri AI art advisor',
    description:
      'Describe your space or share a photo of your room. Our AI advisor suggests works from the collection and explains each tradition.',
  },
  {
    id: 'wall-planner',
    icon: 'layout',
    title: 'Gallery wall planner',
    href: '/planner',
    description: 'Arrange several works on your wall at true scale — in a row, a grid or a salon hang.',
  },
  {
    id: 'guided-look',
    icon: 'play',
    title: 'Guided look',
    description: 'An animated, narrated tour through the details of each artwork.',
  },
  {
    id: 'view-on-wall',
    icon: 'scan',
    title: 'View on your wall',
    description: 'Use your camera or a photo of your wall and place any artwork at true scale, framed and lit.',
  },
  {
    id: 'virtual-gallery',
    icon: 'map',
    title: '3D virtual gallery',
    href: '/gallery',
    description: 'Walk through our exhibitions room by room, on any device.',
  },
  {
    id: 'match-room',
    icon: 'palette',
    title: 'Match my room',
    href: MATCH_MY_ROOM_ROUTE,
    description:
      'Upload a photo of your room. We read its palette and suggest works that harmonise or contrast.',
  },
  {
    id: 'art-finder',
    icon: 'search-plus',
    title: 'Art Finder',
    description: 'Three quick questions to a personal shortlist chosen for your space.',
  },
  {
    id: 'deep-zoom',
    icon: 'search-minus',
    title: 'Deep zoom and magnifier',
    description: 'See every brushstroke and gold-leaf edge, up to eight times closer.',
  },
  {
    id: 'verify-certificate',
    icon: 'shield',
    title: 'Verify a certificate',
    description: 'Check any Art Nzuri certificate of authenticity in seconds.',
    href: '/verify',
  },
];
