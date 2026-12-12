import { ARTWORK_COLOUR_IDS, ARTWORK_COLOUR_LABELS, ARTWORK_COLOUR_SWATCHES } from './artwork-classification.js';

export const COMMISSION_ROUTE = '/commission-an-artist';
export const COMMISSION_FEATURE_ID = 'commission-an-artist';
export const COMMISSION_ACCOUNT_ROUTE = '/account/commissions';
export const COMMISSION_ADMIN_ROUTE = '/admin/commissions';

export const COMMISSION_COPY = {
  breadcrumb: 'Commission an artist',
  kick: 'Commission an artist',
  title: 'An original, painted by hand for you',
  description:
    'Tell us your idea, choose a tradition and an artist from this house, and send a brief. Price and timing are confirmed with the artist before any payment. The artwork is created entirely by hand.',
  empty:
    'No published artists are currently available for commissions. Browse the catalogue, or write to the salon.',
  confirmation:
    'The salon has your brief. Price, materials and timing are agreed with the artist before any payment is requested. This acknowledgement is not a quote.',
};

export const COMMISSION_STEPS = [
  ['Brief and review', 'You share your idea. The salon reviews it with the artist and contacts you.'],
  ['Pencil sketch', 'When the house and artist agree to proceed, a hand-drawn composition is shared for approval.'],
  ['Painting', 'The work is painted by hand. Studio updates, if offered, come from the artist through the salon.'],
  ['Final viewing', 'You may see the finished work before it is signed, including by live studio viewing when arranged.'],
  ['Certificate and delivery', 'A signed certificate can be issued for the completed original, then packing and insured shipping.'],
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

export const COMMISSION_COLOURS = ARTWORK_COLOUR_IDS.map((id) => ({
  id,
  label: ARTWORK_COLOUR_LABELS[id],
  swatch: ARTWORK_COLOUR_SWATCHES[id],
}));

export const COMMISSION_STATUSES = [
  'submitted',
  'under_review',
  'awaiting_customer',
  'approved',
  'declined',
  'completed',
];

export function isCommissionAvailable(options) {
  const artists = Array.isArray(options?.artists) ? options.artists : [];
  const artforms = Array.isArray(options?.artforms) ? options.artforms : [];
  return options?.available === true && artists.length > 0 && artforms.length > 0;
}

export function commissionHomepageHref(options) {
  return isCommissionAvailable(options) ? COMMISSION_ROUTE : null;
}

export function artistsForArtform(artists, artformId) {
  const list = Array.isArray(artists) ? artists : [];
  if (!artformId) {
    return list;
  }
  const matching = list.filter((artist) => Array.isArray(artist.artformIds) && artist.artformIds.includes(artformId));
  return matching.length > 0 ? matching : [];
}

export function validateCommissionForm(values) {
  const errors = {};
  if (!values.artformId) {
    errors.artformId = 'Choose a tradition.';
  }
  if (!values.artistId) {
    errors.artistId = 'Choose an artist.';
  }
  if (!String(values.description || '').trim()) {
    errors.description = 'Describe the work you would like commissioned.';
  }
  if (!values.size) {
    errors.size = 'Choose a size.';
  }
  if (!values.displayLocation) {
    errors.displayLocation = 'Choose where the work will hang.';
  }
  if (!String(values.customerName || '').trim()) {
    errors.customerName = 'Enter your name.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(values.customerEmail || '').trim())) {
    errors.customerEmail = 'Enter a valid email address.';
  }
  if (!/^[+\d][\d\s().-]{6,24}$/.test(String(values.customerPhone || '').trim())) {
    errors.customerPhone = 'Enter a valid contact number.';
  }
  return errors;
}

export function statusLabel(status) {
  return String(status || '').replaceAll('_', ' ');
}
