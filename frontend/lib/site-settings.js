export const EMPTY_SITE_SETTINGS = {
  announcements: [],
  contactEmail: null,
  contactPhone: null,
  studioCity: null,
  studioAddress: null,
  hours: null,
  social: {},
  featuredArtwork: null,
  rakingLightHomepageVisible: false,
};

export const DEFAULT_ANNOUNCEMENT_LINES = [
  'Complimentary insured shipping on every original, in India and worldwide',
  'Private viewings by appointment at our Gurugram studio',
  'New this season: The Gilded Edit — Tanjore and miniature masterworks',
];

export const SITE_SOCIAL_LABELS = {
  instagram: 'Instagram',
  pinterest: 'Pinterest',
  facebook: 'Facebook',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
};

export function resolveSiteSettings(value) {
  const source = value && typeof value === 'object' ? value : {};
  const social = source.social && typeof source.social === 'object' ? source.social : {};
  const announcements = Array.isArray(source.announcements)
    ? source.announcements.map((line) => String(line || '').trim()).filter(Boolean)
    : [];

  return {
    announcements,
    contactEmail: typeof source.contactEmail === 'string' && source.contactEmail.trim()
      ? source.contactEmail.trim()
      : null,
    contactPhone: typeof source.contactPhone === 'string' && source.contactPhone.trim()
      ? source.contactPhone.trim()
      : null,
    studioCity: typeof source.studioCity === 'string' && source.studioCity.trim()
      ? source.studioCity.trim()
      : null,
    studioAddress: typeof source.studioAddress === 'string' && source.studioAddress.trim()
      ? source.studioAddress.trim()
      : null,
    hours: typeof source.hours === 'string' && source.hours.trim()
      ? source.hours.trim()
      : null,
    social: Object.fromEntries(
      Object.entries(SITE_SOCIAL_LABELS)
        .filter(([network]) => typeof social[network] === 'string' && social[network].startsWith('https://'))
        .map(([network]) => [network, social[network]]),
    ),
    featuredArtwork: source.featuredArtwork && source.featuredArtwork.id
      ? source.featuredArtwork
      : null,
    rakingLightHomepageVisible: source.rakingLightHomepageVisible === true,
  };
}

export function featuredArtworkForImage(featured) {
  if (!featured?.id) {
    return null;
  }
  return {
    id: featured.id,
    title: featured.title,
    images: featured.primaryImage ? [featured.primaryImage] : [],
  };
}

