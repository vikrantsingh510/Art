import { artworkStorefrontImageUrl } from './media.js';

export const HANDMADE_ROUTE = '/handmade';
export const HANDMADE_VERIFY_HREF = '/verify';
export const HANDMADE_VIEWING_HREF = '/live-studio-viewing';

export const HANDMADE_COPY = {
  breadcrumb: 'Original or print?',
  kick: 'Buy with confidence',
  title: 'How to know a work is truly handmade',
  description:
    'Prints and digital copies of Indian traditional art are everywhere. Here is how to recognise an original — and how Art Nzuri records and verifies the works it issues. Visual inspection on this page is educational and does not by itself guarantee authenticity.',
  stageLabel: 'Drag or use the slider to compare a hand-painted surface with a mass-market print illustration',
  illustrationNote:
    'Educational illustration under magnification. A print is built from tiny dots of ink; a painting is continuous pigment laid by hand. This comparison is not a scientific or laboratory proof.',
  sliderLabel: 'Slide to compare a hand-painted surface with a print',
  paintedLabel: 'Hand-painted',
  printLabel: 'Mass-market print',
  signsTitle: 'Six signs of an original',
  promiseKick: 'Our promise',
  promiseTitle: 'Every Art Nzuri work is handmade',
};

export const HANDMADE_SIGNS = [
  {
    title: 'A living line',
    body: 'Outlines swell and taper with the brush. Printed lines are perfectly even.',
  },
  {
    title: 'No dot pattern',
    body: 'Under a magnifier, paint is continuous. A print shows a regular grid of coloured dots.',
  },
  {
    title: 'Real materials',
    body: 'Gold leaf flashes and shows seams in raking light; gesso, rice paste and clay stand up from the surface.',
  },
  {
    title: 'Small differences',
    body: 'Repeated motifs in a border are never identical, because each is painted on its own.',
  },
  {
    title: 'The reverse and edges',
    body: 'Look at the back: hand-prepared cloth, paper or board, often with the artist’s signature and notes.',
  },
  {
    title: 'Signature and paperwork',
    body: 'A signed work with a numbered certificate you can verify independently.',
  },
];

export const HANDMADE_PROMISES = [
  {
    title: 'Signed originals',
    body: 'Painted entirely by hand and signed by the credited artist. Listed works are one-of-one originals, never a print or digital copy of the catalogue piece.',
  },
  {
    title: 'Certificate and ledger',
    body: 'Issued works can carry a numbered Certificate of Authenticity. You can check its current registry status on this site. Registry verification does not independently prove physical history or provenance.',
  },
  {
    title: 'See it before you buy',
    body: 'Request a private studio viewing on this website. Choose a mode, date and time; the salon confirms the request before a meeting link is issued. Pending requests do not include a video link.',
  },
  {
    title: 'Authenticity information',
    body: 'We record issued certificates in the house registry and explain how to recognise handmade surfaces. We do not claim independent laboratory authentication, blockchain proof, or a refund guarantee.',
  },
];

export function clampHandmadePercent(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return 50;
  }
  return Math.min(100, Math.max(0, number));
}

export function handmadePrintClipPath(percent) {
  return `inset(0 0 0 ${clampHandmadePercent(percent)}%)`;
}

export function handmadeDividerStyle(percent) {
  return { left: `${clampHandmadePercent(percent)}%` };
}

export function handmadePercentFromClientX(clientX, rect) {
  if (!rect || !(rect.width > 0)) {
    return 50;
  }
  return clampHandmadePercent(((Number(clientX) - rect.left) / rect.width) * 100);
}

export function selectHandmadeIllustrationArtwork(artworks) {
  const items = Array.isArray(artworks) ? artworks : [];
  return items.find((artwork) => artworkStorefrontImageUrl(artwork)) || null;
}
