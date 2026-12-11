const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const SITE_ANNOUNCEMENT_MAX = 5;
export const SITE_ANNOUNCEMENT_MAX_LENGTH = 160;
export const SITE_TEXT_MAX_LENGTH = 200;
export const SITE_HOURS_MAX_LENGTH = 240;
export const SITE_URL_MAX_LENGTH = 300;

export const SITE_SOCIAL_NETWORKS = [
  'instagram',
  'pinterest',
  'facebook',
  'youtube',
  'linkedin',
];

const SOCIAL_HOSTS = {
  instagram: ['instagram.com', 'www.instagram.com'],
  pinterest: ['pinterest.com', 'www.pinterest.com'],
  facebook: ['facebook.com', 'www.facebook.com', 'fb.com', 'www.fb.com'],
  youtube: ['youtube.com', 'www.youtube.com', 'youtu.be', 'www.youtu.be', 'm.youtube.com'],
  linkedin: ['linkedin.com', 'www.linkedin.com'],
};

const BLOCKED_EMAILS = new Set(['concierge@artnzuri.com']);
const BLOCKED_PHONE_PATTERN = /(?:\+?91[\s-]*)?98100[\s-]*00000/;

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

export function emptySiteSettings() {
  return {
    announcements: [],
    contactEmail: null,
    contactPhone: null,
    studioCity: null,
    studioAddress: null,
    hours: null,
    social: {
      instagram: null,
      pinterest: null,
      facebook: null,
      youtube: null,
      linkedin: null,
    },
    featuredArtworkId: null,
    rakingLightHomepageVisible: false,
  };
}

export function stripHtml(value) {
  return String(value || '').replace(/<[^>]*>/g, '').replace(/[<>]/g, '').trim();
}

export function normalizeOptionalText(value, maxLength) {
  if (value == null) {
    return null;
  }
  const text = stripHtml(value).slice(0, maxLength);
  return text || null;
}

export function isBlockedPlaceholderEmail(value) {
  return BLOCKED_EMAILS.has(String(value || '').trim().toLowerCase());
}

export function isBlockedPlaceholderPhone(value) {
  return BLOCKED_PHONE_PATTERN.test(String(value || '').replace(/[()]/g, ''));
}

export function normalizeEmail(value) {
  const email = normalizeOptionalText(value, 254);
  if (!email) {
    return null;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return undefined;
  }
  if (isBlockedPlaceholderEmail(email)) {
    return undefined;
  }
  return email.toLowerCase();
}

export function normalizePhone(value) {
  const phone = normalizeOptionalText(value, 32);
  if (!phone) {
    return null;
  }
  if (isBlockedPlaceholderPhone(phone)) {
    return undefined;
  }
  return phone;
}

export function readFeaturedArtworkId(value) {
  const raw = value && typeof value === 'object' ? value.featuredArtworkId : value;
  if (raw == null || raw === '') {
    return null;
  }
  const id = String(raw).trim();
  if (!UUID_PATTERN.test(id)) {
    return null;
  }
  return id.toLowerCase();
}

export function normalizeAnnouncements(value) {
  const list = Array.isArray(value) ? value : [];
  const lines = [];
  for (const item of list) {
    const line = normalizeOptionalText(item, SITE_ANNOUNCEMENT_MAX_LENGTH);
    if (line && !lines.includes(line)) {
      lines.push(line);
    }
    if (lines.length >= SITE_ANNOUNCEMENT_MAX) {
      break;
    }
  }
  return lines;
}

export function normalizeSocialUrl(network, value) {
  const raw = normalizeOptionalText(value, SITE_URL_MAX_LENGTH);
  if (!raw) {
    return null;
  }

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return undefined;
  }

  if (parsed.protocol !== 'https:') {
    return undefined;
  }

  const hosts = SOCIAL_HOSTS[network] || [];
  const hostname = parsed.hostname.toLowerCase();
  if (!hosts.includes(hostname)) {
    return undefined;
  }

  const path = parsed.pathname.replace(/\/+$/, '');
  if (!path || path === '/') {
    return undefined;
  }

  parsed.hash = '';
  return parsed.toString();
}

export function normalizeSocial(value) {
  const source = asObject(value);
  const social = {};
  for (const network of SITE_SOCIAL_NETWORKS) {
    const next = normalizeSocialUrl(network, source[network]);
    social[network] = next === undefined ? undefined : next;
  }
  return social;
}

export function normalizeSiteSettingsInput(payload) {
  const source = asObject(payload);
  const social = normalizeSocial(source.social);
  const featuredArtworkId = source.featuredArtworkId == null || source.featuredArtworkId === ''
    ? null
    : readFeaturedArtworkId({ featuredArtworkId: source.featuredArtworkId });

  return {
    announcements: normalizeAnnouncements(source.announcements),
    contactEmail: normalizeEmail(source.contactEmail),
    contactPhone: normalizePhone(source.contactPhone),
    studioCity: normalizeOptionalText(source.studioCity, SITE_TEXT_MAX_LENGTH),
    studioAddress: normalizeOptionalText(source.studioAddress, SITE_TEXT_MAX_LENGTH),
    hours: normalizeOptionalText(source.hours, SITE_HOURS_MAX_LENGTH),
    social,
    featuredArtworkId: featuredArtworkId === undefined ? null : featuredArtworkId,
    rakingLightHomepageVisible: source.rakingLightHomepageVisible === true,
  };
}

export function siteSettingsValidationError(normalized) {
  if (normalized.contactEmail === undefined) {
    return 'Enter a valid contact email, or leave it empty. Placeholder prototype addresses are not allowed.';
  }
  if (normalized.contactPhone === undefined) {
    return 'Enter a real contact phone, or leave it empty. Placeholder prototype numbers are not allowed.';
  }
  for (const network of SITE_SOCIAL_NETWORKS) {
    if (normalized.social[network] === undefined) {
      return `Enter a full https ${network} profile URL, or leave it empty. Generic homepage links are not allowed.`;
    }
  }
  if (normalized.featuredArtworkId === undefined) {
    return 'Featured artwork must be a valid production UUID.';
  }
  return null;
}

export function toStoredSiteSettings(normalized) {
  return {
    announcements: normalized.announcements,
    contactEmail: normalized.contactEmail,
    contactPhone: normalized.contactPhone,
    studioCity: normalized.studioCity,
    studioAddress: normalized.studioAddress,
    hours: normalized.hours,
    social: {
      instagram: normalized.social.instagram || null,
      pinterest: normalized.social.pinterest || null,
      facebook: normalized.social.facebook || null,
      youtube: normalized.social.youtube || null,
      linkedin: normalized.social.linkedin || null,
    },
    featuredArtworkId: normalized.featuredArtworkId,
    rakingLightHomepageVisible: normalized.rakingLightHomepageVisible === true,
  };
}

export function readStoredSiteSettings(value) {
  const source = asObject(value);
  const empty = emptySiteSettings();
  const socialSource = asObject(source.social);
  return {
    announcements: normalizeAnnouncements(source.announcements),
    contactEmail: typeof source.contactEmail === 'string' ? source.contactEmail : empty.contactEmail,
    contactPhone: typeof source.contactPhone === 'string' ? source.contactPhone : empty.contactPhone,
    studioCity: typeof source.studioCity === 'string' ? source.studioCity : empty.studioCity,
    studioAddress: typeof source.studioAddress === 'string' ? source.studioAddress : empty.studioAddress,
    hours: typeof source.hours === 'string' ? source.hours : empty.hours,
    social: {
      instagram: typeof socialSource.instagram === 'string' ? socialSource.instagram : null,
      pinterest: typeof socialSource.pinterest === 'string' ? socialSource.pinterest : null,
      facebook: typeof socialSource.facebook === 'string' ? socialSource.facebook : null,
      youtube: typeof socialSource.youtube === 'string' ? socialSource.youtube : null,
      linkedin: typeof socialSource.linkedin === 'string' ? socialSource.linkedin : null,
    },
    featuredArtworkId: readFeaturedArtworkId(source),
    rakingLightHomepageVisible: source.rakingLightHomepageVisible === true,
  };
}

export function toPublicSocial(social) {
  const publicSocial = {};
  for (const network of SITE_SOCIAL_NETWORKS) {
    if (social?.[network]) {
      publicSocial[network] = social[network];
    }
  }
  return publicSocial;
}

export function toFeaturedArtworkCard(artwork) {
  if (!artwork) {
    return null;
  }
  const images = Array.isArray(artwork.images) ? artwork.images : [];
  const primary = images.find((image) => image.isPrimary) || images[0] || null;
  return {
    id: artwork.id,
    title: artwork.title,
    artistName: artwork.artistName,
    primaryImage: primary
      ? {
        storagePath: primary.storagePath,
        altText: primary.altText || artwork.title,
        isPrimary: Boolean(primary.isPrimary),
        displayOrder: primary.displayOrder ?? 0,
      }
      : null,
  };
}

export function toPublicSiteSettings(stored, featuredArtwork = null) {
  const value = stored ? readStoredSiteSettings(stored) : emptySiteSettings();
  return {
    announcements: value.announcements,
    contactEmail: value.contactEmail,
    contactPhone: value.contactPhone,
    studioCity: value.studioCity,
    studioAddress: value.studioAddress,
    hours: value.hours,
    social: toPublicSocial(value.social),
    featuredArtwork: featuredArtwork,
    rakingLightHomepageVisible: value.rakingLightHomepageVisible === true,
  };
}

export function toAdminSiteSettings(row, featuredArtwork = null) {
  const value = row ? readStoredSiteSettings(row.value) : emptySiteSettings();
  return {
    ...value,
    featuredArtwork,
    updatedAt: row?.updatedAt || null,
  };
}

export default {
  emptySiteSettings,
  normalizeSiteSettingsInput,
  siteSettingsValidationError,
  toStoredSiteSettings,
  readStoredSiteSettings,
  toPublicSiteSettings,
  toAdminSiteSettings,
  toFeaturedArtworkCard,
  readFeaturedArtworkId,
};
