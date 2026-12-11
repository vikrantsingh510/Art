import { WHATSAPP_ME_HOST, whatsappDigits } from './whatsapp-enquiry.js';

export const ART_FINDER_QUESTION_COUNT = 3;
export const ART_FINDER_RESULT_LIMIT = 6;
export const PAISE_PER_RUPEE = 100;
export const ART_FINDER_SALON_EMAIL = 'atelier@maisondart.example';
export const ART_FINDER_CONTACT_HREF = '/contact';
export const ART_FINDER_CURATOR_SUBJECT = 'Art Finder enquiry';
export const ART_FINDER_RANKING_DISCLOSURE =
  'These artworks match your selected budget. Your mood and room preferences will be shared with our curator, but are not yet used to rank artworks.';

const RUPEES_50_000 = 50_000;
const RUPEES_1_50_000 = 150_000;
const RUPEES_3_00_000 = 300_000;

export function rupeesToPaiseInteger(rupees) {
  if (!Number.isInteger(rupees) || rupees < 0) {
    throw new RangeError('Rupees must be a non-negative integer.');
  }
  return rupees * PAISE_PER_RUPEE;
}

export const ART_FINDER_MOOD_OPTIONS = [
  { id: 'serene', label: 'Calm and serene' },
  { id: 'vibrant', label: 'Joyful and vibrant' },
  { id: 'opulent', label: 'Grand and opulent' },
  { id: 'graphic', label: 'Bold and graphic' },
];

export const ART_FINDER_ROOM_OPTIONS = [
  { id: 'Living room', label: 'Living room' },
  { id: 'Dining room', label: 'Dining room' },
  { id: 'Bedroom', label: 'Bedroom' },
  { id: 'Foyer', label: 'Foyer' },
  { id: 'Study', label: 'Study' },
  { id: 'Pooja room', label: 'Pooja room' },
];

export const ART_FINDER_BUDGET_OPTIONS = [
  {
    id: '0',
    label: 'Under ₹50,000',
    minPaise: 0,
    maxExclusivePaise: rupeesToPaiseInteger(RUPEES_50_000),
  },
  {
    id: '1',
    label: '₹50,000 – 1.5 lakh',
    minPaise: rupeesToPaiseInteger(RUPEES_50_000),
    maxExclusivePaise: rupeesToPaiseInteger(RUPEES_1_50_000),
  },
  {
    id: '2',
    label: '₹1.5 – 3 lakh',
    minPaise: rupeesToPaiseInteger(RUPEES_1_50_000),
    maxExclusivePaise: rupeesToPaiseInteger(RUPEES_3_00_000),
  },
  {
    id: '3',
    label: 'Above ₹3 lakh',
    minPaise: rupeesToPaiseInteger(RUPEES_3_00_000),
    maxExclusivePaise: null,
  },
];

export const ART_FINDER_QUESTIONS = [
  {
    id: 'mood',
    prompt: 'What should the work make you feel?',
    options: ART_FINDER_MOOD_OPTIONS,
  },
  {
    id: 'room',
    prompt: 'Where will it live?',
    options: ART_FINDER_ROOM_OPTIONS,
  },
  {
    id: 'budget',
    prompt: 'What is your budget?',
    options: ART_FINDER_BUDGET_OPTIONS,
  },
];

function optionById(options, id) {
  return options.find((option) => option.id === id) || null;
}

export function getArtFinderMoodOption(id) {
  return optionById(ART_FINDER_MOOD_OPTIONS, id);
}

export function getArtFinderRoomOption(id) {
  return optionById(ART_FINDER_ROOM_OPTIONS, id);
}

export function getArtFinderBudgetOption(id) {
  return optionById(ART_FINDER_BUDGET_OPTIONS, id);
}

export function artFinderProgressLabel(stepIndex) {
  return `Art Finder · ${stepIndex + 1} of ${ART_FINDER_QUESTION_COUNT}`;
}

export function createArtFinderSession() {
  return {
    stepIndex: 0,
    answers: {
      mood: null,
      room: null,
      budget: null,
    },
  };
}

export function resetArtFinderSession() {
  return createArtFinderSession();
}

export function artFinderQuestion(session) {
  if (!session || session.stepIndex < 0 || session.stepIndex >= ART_FINDER_QUESTION_COUNT) {
    return null;
  }
  return ART_FINDER_QUESTIONS[session.stepIndex];
}

export function applyArtFinderAnswer(session, optionId) {
  const current = session || createArtFinderSession();
  const question = artFinderQuestion(current);
  if (!question) {
    return current;
  }

  const option = optionById(question.options, optionId);
  if (!option) {
    return current;
  }

  return {
    stepIndex: current.stepIndex + 1,
    answers: {
      ...current.answers,
      [question.id]: option.id,
    },
  };
}

export function artFinderHasAllAnswers(session) {
  const answers = session?.answers;
  return Boolean(
    getArtFinderMoodOption(answers?.mood)
    && getArtFinderRoomOption(answers?.room)
    && getArtFinderBudgetOption(answers?.budget),
  );
}

export function artFinderShowsResults(session) {
  return Boolean(session && session.stepIndex >= ART_FINDER_QUESTION_COUNT && artFinderHasAllAnswers(session));
}

export function paiseInArtFinderBudget(paise, budgetId) {
  const band = getArtFinderBudgetOption(budgetId);
  if (!band) {
    return false;
  }
  if (!Number.isInteger(paise) || paise < 0) {
    return false;
  }
  if (paise < band.minPaise) {
    return false;
  }
  if (band.maxExclusivePaise != null && paise >= band.maxExclusivePaise) {
    return false;
  }
  return true;
}

export function artFinderListQuery(budgetId) {
  const band = getArtFinderBudgetOption(budgetId);
  if (!band) {
    return null;
  }

  const query = { limit: ART_FINDER_RESULT_LIMIT };
  if (band.minPaise > 0) {
    query.minPricePaise = band.minPaise;
  }
  if (band.maxExclusivePaise != null) {
    query.maxPricePaise = band.maxExclusivePaise - 1;
  }
  return query;
}

export function selectArtFinderResults(items) {
  const seen = new Set();
  const selected = [];

  for (const artwork of Array.isArray(items) ? items : []) {
    const id = artwork?.id ? String(artwork.id) : '';
    if (!id || seen.has(id)) {
      continue;
    }
    if (artwork.status && artwork.status !== 'published') {
      continue;
    }
    seen.add(id);
    selected.push(artwork);
    if (selected.length >= ART_FINDER_RESULT_LIMIT) {
      break;
    }
  }

  return selected;
}

function artworkEnquiryLine(artwork) {
  const title = String(artwork?.title || '').trim() || 'Untitled';
  const id = String(artwork?.id || '').trim();
  return id ? `- ${title} (${id})` : `- ${title}`;
}

export function buildArtFinderCuratorMessage({
  moodId,
  roomId,
  budgetId,
  artworks = [],
} = {}) {
  const mood = getArtFinderMoodOption(moodId);
  const room = getArtFinderRoomOption(roomId);
  const budget = getArtFinderBudgetOption(budgetId);
  const moodLabel = mood ? `${mood.label} (${mood.id})` : '';
  const roomLabel = room?.label || '';
  const budgetLabel = budget ? `${budget.label}` : '';
  const lines = [
    'Hello, I used the Art Finder on Art Nzuri and would like help choosing artwork.',
    '',
    `Mood preference: ${moodLabel}`,
    `Room: ${roomLabel}`,
    `Budget: ${budgetLabel}`,
  ];

  const catalogueLines = (Array.isArray(artworks) ? artworks : [])
    .map(artworkEnquiryLine)
    .filter(Boolean);
  if (catalogueLines.length > 0) {
    lines.push('', 'Recommended artworks:', ...catalogueLines);
  }

  lines.push('', 'Could a curator help me refine my selection?');
  return lines.join('\n');
}

export function buildArtFinderWhatsappHref({ e164, enabled = true, message } = {}) {
  if (!enabled) {
    return null;
  }
  const digits = whatsappDigits(e164);
  const text = String(message || '').trim();
  if (!digits || !text) {
    return null;
  }
  return `${WHATSAPP_ME_HOST}/${digits}?text=${encodeURIComponent(text)}`;
}

export function buildArtFinderMailtoHref({
  email = ART_FINDER_SALON_EMAIL,
  subject = ART_FINDER_CURATOR_SUBJECT,
  message,
} = {}) {
  const destination = String(email || '').trim();
  const text = String(message || '').trim();
  if (!destination || !text) {
    return null;
  }
  return `mailto:${destination}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
}

export function resolveArtFinderCuratorAction({
  enquiry,
  email = ART_FINDER_SALON_EMAIL,
  message,
} = {}) {
  const whatsappHref = buildArtFinderWhatsappHref({
    e164: enquiry?.e164,
    enabled: enquiry?.enabled,
    message,
  });
  if (whatsappHref) {
    return { type: 'whatsapp', href: whatsappHref };
  }

  const mailtoHref = buildArtFinderMailtoHref({ email, message });
  if (mailtoHref) {
    return { type: 'mailto', href: mailtoHref };
  }

  return { type: 'contact', href: ART_FINDER_CONTACT_HREF };
}
