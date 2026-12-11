import { WHATSAPP_ME_HOST, whatsappDigits } from './whatsapp-enquiry.js';

export const LIVE_STUDIO_VIEWING_ROUTE = '/live-studio-viewing';
export const LIVE_STUDIO_VIEWING_FEATURE_ID = 'live-studio-viewing';
export const LIVE_STUDIO_VIEWING_WHATSAPP_CTA = 'Request a viewing';
export const LIVE_STUDIO_VIEWING_EMAIL_CTA = 'Contact the salon';
export const LIVE_STUDIO_VIEWING_MAIL_SUBJECT = 'Private viewing request';

export const BLOCKED_PUBLIC_CONTACT_EMAILS = new Set([
  'atelier@maisondart.example',
  'concierge@artnzuri.com',
]);

const EXAMPLE_EMAIL_HOSTS = new Set(['example.com', 'example.net', 'example.org', 'example']);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ARTWORK_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const VIEWING_MODES = [
  { id: 'curator_video', label: 'Video call with a curator' },
  { id: 'artist_studio', label: 'Video call from the artist’s studio' },
  { id: 'in_person', label: 'In person in Gurugram' },
];

export const LIVE_STUDIO_VIEWING_COPY = {
  breadcrumb: 'Live studio viewing',
  kick: 'Buy with confidence',
  title: 'See it live before you buy',
  description:
    'Join a private 30-minute viewing. Choose a published work or any work, pick a time at least 24 hours ahead, and the salon will confirm. The slot is held while we review your request. A Google Meet link is sent only after confirmation.',
  experienceTitle: 'On the call you will see',
  disclosure:
    'Submitting a request reserves the selected 30-minute slot while the salon reviews it. It is not confirmed until you receive confirmation. Video links are not issued before then. Pending holds are released only when the salon approves, rejects or cancels the request.',
  fallback:
    'No times are published yet. You can still write to the salon if a contact channel is available.',
  whatsappCta: LIVE_STUDIO_VIEWING_WHATSAPP_CTA,
  emailCta: LIVE_STUDIO_VIEWING_EMAIL_CTA,
  handmadeCta: 'Original or print?',
  signsCta: 'Signs of the hand',
  ledgerCta: 'Authenticity ledger',
  bookCta: 'Request this viewing',
};

export const LIVE_STUDIO_VIEWING_EXPERIENCE = [
  {
    title: 'Front and back',
    body: 'See the artwork from the front and back, including edges, the reverse and any notes the artist left there.',
  },
  {
    title: 'Daylight',
    body: 'Discuss details in daylight, so colour, gold and the ground read as they would in a room.',
  },
  {
    title: 'Surface and brushwork',
    body: 'Examine surface texture, brushwork and raised details with the salon, including areas that a photograph flattens.',
  },
  {
    title: 'Questions with the salon',
    body: 'Ask questions about the artwork with the salon — materials, scale, hanging and how the work was made.',
  },
  {
    title: 'Video or in person',
    body: 'A video viewing or in-person studio visit can be discussed with the team. The salon confirms which is possible after you write.',
  },
];

export function isLiveStudioViewingArtworkId(value) {
  return ARTWORK_ID_PATTERN.test(String(value || '').trim());
}

export function viewingArtworkContext(artwork) {
  if (!artwork || typeof artwork !== 'object') {
    return null;
  }
  const id = String(artwork.id || '').trim();
  const title = String(artwork.title || '').trim();
  if (!isLiveStudioViewingArtworkId(id) || !title) {
    return null;
  }
  return { id, title };
}

export function isGenuinePublicContactEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!email || email.length > 254 || /[<>]/.test(email) || !EMAIL_PATTERN.test(email)) {
    return false;
  }
  if (BLOCKED_PUBLIC_CONTACT_EMAILS.has(email)) {
    return false;
  }
  const host = email.slice(email.lastIndexOf('@') + 1);
  if (!host || EXAMPLE_EMAIL_HOSTS.has(host) || host.endsWith('.example')) {
    return false;
  }
  return true;
}

export function isLiveStudioViewingWhatsappAvailable(enquiry) {
  return Boolean(enquiry?.enabled && whatsappDigits(enquiry.e164));
}

export function buildLiveStudioViewingRequestMessage({ artwork = null, pageUrl = null } = {}) {
  const context = viewingArtworkContext(artwork);
  const lines = [
    'Hello Art Nzuri,',
    '',
    context
      ? `I would like to request a private viewing of ${context.title}.`
      : 'I would like to request a private viewing of an artwork.',
  ];

  if (context) {
    lines.push('', `Reference: ${context.id}`);
  }
  if (pageUrl) {
    lines.push(`Page: ${pageUrl}`);
  }

  lines.push(
    '',
    'I am writing instead of using the booking form. Please confirm a time with me. This message does not reserve slots or start video calls.',
  );
  return lines.join('\n');
}

export function buildLiveStudioViewingWhatsappHref({
  e164,
  artwork = null,
  pageUrl = null,
} = {}) {
  const digits = whatsappDigits(e164);
  if (!digits) {
    return null;
  }

  const text = buildLiveStudioViewingRequestMessage({ artwork, pageUrl });
  return `${WHATSAPP_ME_HOST}/${digits}?text=${encodeURIComponent(text)}`;
}

export function buildLiveStudioViewingMailtoHref(email, { artwork = null, pageUrl = null } = {}) {
  if (!isGenuinePublicContactEmail(email)) {
    return null;
  }

  const body = buildLiveStudioViewingRequestMessage({ artwork, pageUrl });
  return `mailto:${String(email).trim()}?subject=${encodeURIComponent(LIVE_STUDIO_VIEWING_MAIL_SUBJECT)}&body=${encodeURIComponent(body)}`;
}

export function resolveLiveStudioViewingChannels({
  enquiry = null,
  contactEmail = null,
  artwork = null,
  pageUrl = null,
} = {}) {
  const whatsappHref = isLiveStudioViewingWhatsappAvailable(enquiry)
    ? buildLiveStudioViewingWhatsappHref({
      e164: enquiry.e164,
      artwork,
      pageUrl,
    })
    : null;
  const mailtoHref = buildLiveStudioViewingMailtoHref(contactEmail, { artwork, pageUrl });

  return {
    whatsappHref,
    mailtoHref,
    available: Boolean(whatsappHref || mailtoHref),
  };
}

export function hasLiveStudioViewingContactChannel({ enquiry = null, contactEmail = null } = {}) {
  return resolveLiveStudioViewingChannels({ enquiry, contactEmail }).available;
}
