import { randomBytes } from 'node:crypto';
import { ARTWORK_COLOUR_IDS, canonicalColourId } from './artwork-classification.js';

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export const COMMISSION_STATUSES = [
  'submitted',
  'under_review',
  'awaiting_customer',
  'approved',
  'declined',
  'completed',
];

export const COMMISSION_SIZES = [
  { id: 'small', label: '24 × 30 in' },
  { id: 'medium', label: '36 × 45 in' },
  { id: 'large', label: '48 × 60 in' },
];

export const COMMISSION_ROOMS = [
  { id: 'living', label: 'Living room' },
  { id: 'dining', label: 'Dining room' },
  { id: 'bedroom', label: 'Bedroom' },
  { id: 'foyer', label: 'Foyer' },
  { id: 'study', label: 'Study' },
  { id: 'pooja', label: 'Pooja room' },
  { id: 'office', label: 'Office' },
];

export const COMMISSION_COLOUR_IDS = ARTWORK_COLOUR_IDS;

export const COMMISSION_DESCRIPTION_MAX = 4000;
export const COMMISSION_BRIEF_MAX = 4000;
export const COMMISSION_NOTES_MAX = 2000;
export const COMMISSION_OCCASION_MAX = 200;
export const COMMISSION_ADMIN_NOTES_MAX = 4000;
export const COMMISSION_TIMELINE_MAX = 160;
export const COMMISSION_DUPLICATE_WINDOW_MS = 15 * 60 * 1000;

export function generateCommissionReference() {
  const bytes = randomBytes(8);
  let out = '';
  for (const byte of bytes) {
    out += CROCKFORD[byte % 32];
  }
  return `ANZ-CS-${out}`;
}

export function commissionSizeLabel(id) {
  return COMMISSION_SIZES.find((item) => item.id === id)?.label || null;
}

export function commissionRoomLabel(id) {
  return COMMISSION_ROOMS.find((item) => item.id === id)?.label || null;
}

export function isCommissionSizeId(value) {
  return COMMISSION_SIZES.some((item) => item.id === value);
}

export function isCommissionRoomId(value) {
  return COMMISSION_ROOMS.some((item) => item.id === value);
}

export function isCommissionStatus(value) {
  return COMMISSION_STATUSES.includes(value);
}

export function normalizeCommissionColours(value) {
  const seen = new Set();
  const source = Array.isArray(value) ? value : [];
  for (const item of source) {
    const id = canonicalColourId(item);
    if (id) {
      seen.add(id);
    }
  }
  return COMMISSION_COLOUR_IDS.filter((id) => seen.has(id));
}

export function composeCommissionBrief({
  description,
  colours = [],
  sizeId,
  displayLocation,
  occasion,
  artistName,
} = {}) {
  let text = String(description || '').trim();
  if (!text) {
    return '';
  }
  if (!/[.!?]$/.test(text)) {
    text += '.';
  }
  if (colours.length) {
    text += ` Preferred colours: ${colours.join(', ')}.`;
  }
  const size = commissionSizeLabel(sizeId);
  const room = commissionRoomLabel(displayLocation);
  if (size && room) {
    text += ` Requested size ${size}, to hang in the ${room.toLowerCase()}.`;
  }
  const occasionText = String(occasion || '').trim();
  if (occasionText) {
    text += ` Occasion: ${occasionText}.`;
  }
  const artist = String(artistName || '').trim();
  if (artist) {
    text += ` For ${artist}.`;
  }
  return text.slice(0, COMMISSION_BRIEF_MAX);
}

function artistSummary(artist) {
  if (!artist) {
    return null;
  }
  return {
    id: artist.id,
    name: artist.name,
    slug: artist.slug,
    location: artist.location || null,
    artisticStyle: artist.artisticStyle || null,
    profileImagePath: artist.profileImagePath || null,
    profileImageAlt: artist.profileImageAlt || null,
  };
}

function artformSummary(artform) {
  if (!artform) {
    return null;
  }
  return {
    id: artform.id,
    name: artform.name,
    slug: artform.slug,
  };
}

export function toPublicCommission(row, { artist, artform } = {}) {
  if (!row) {
    return null;
  }
  return {
    reference: row.reference,
    status: row.status,
    artist: artistSummary(artist || row.artist),
    artform: artformSummary(artform || row.artform),
    brief: row.brief,
    preferredColours: Array.isArray(row.preferredColours) ? row.preferredColours : [],
    requestedSize: row.requestedSize,
    requestedSizeLabel: commissionSizeLabel(row.requestedSize),
    displayLocation: row.displayLocation,
    displayLocationLabel: commissionRoomLabel(row.displayLocation),
    occasion: row.occasion || null,
    createdAt: row.createdAt,
  };
}

export function toCustomerCommission(row, extras) {
  const publicShape = toPublicCommission(row, extras);
  if (!publicShape) {
    return null;
  }
  return {
    ...publicShape,
    originalDescription: row.originalDescription,
    additionalNotes: row.additionalNotes || null,
  };
}

export function toAdminCommission(row, { artist, artform } = {}) {
  if (!row) {
    return null;
  }
  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    artist: artistSummary(artist || row.artist),
    artform: artformSummary(artform || row.artform),
    customerUserId: row.customerUserId || null,
    customerName: row.customerName,
    customerEmail: row.customerEmail,
    customerPhone: row.customerPhone,
    originalDescription: row.originalDescription,
    brief: row.brief,
    preferredColours: Array.isArray(row.preferredColours) ? row.preferredColours : [],
    requestedSize: row.requestedSize,
    requestedSizeLabel: commissionSizeLabel(row.requestedSize),
    displayLocation: row.displayLocation,
    displayLocationLabel: commissionRoomLabel(row.displayLocation),
    occasion: row.occasion || null,
    additionalNotes: row.additionalNotes || null,
    adminNotes: row.adminNotes || null,
    quotedPricePaise: row.quotedPricePaise ?? null,
    estimatedTimeline: row.estimatedTimeline || null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function isCommissionAvailable({ artistCount = 0, artformCount = 0 } = {}) {
  return Number(artistCount) > 0 && Number(artformCount) > 0;
}
