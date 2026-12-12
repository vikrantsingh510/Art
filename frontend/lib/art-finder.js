import { WHATSAPP_ME_HOST, whatsappDigits } from './whatsapp-enquiry.js';

export const ART_FINDER_QUESTION_COUNT = 3;
export const ART_FINDER_RESULT_LIMIT = 6;
export const ART_FINDER_CANDIDATE_LIMIT = 100;
export const PAISE_PER_RUPEE = 100;
export const ART_FINDER_SALON_EMAIL = 'atelier@maisondart.example';
export const ART_FINDER_CONTACT_HREF = '/contact';
export const ART_FINDER_CURATOR_SUBJECT = 'Art Finder enquiry';
export const ART_FINDER_STORAGE_KEY = 'nz_art_finder';
export const ART_FINDER_STORAGE_VERSION = 1;
export const ART_FINDER_BUDGET_SCORE = 3;
export const ART_FINDER_MOOD_SCORE = 2;
export const ART_FINDER_ROOM_SCORE = 1;
export const ART_FINDER_RANKING_DISCLOSURE =
  'Works are ranked from published, available catalogue records. Mood and room add points only when those classifications are stored on the artwork. Titles and descriptions are not used as theme tags.';
export const ART_FINDER_FALLBACK_DISCLOSURE =
  'No published, available works sit in that budget. These are other published originals currently on view — the search was broadened past the budget you chose.';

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

export const ART_FINDER_MOOD_IDS = ART_FINDER_MOOD_OPTIONS.map((option) => option.id);
export const ART_FINDER_ROOM_IDS = ART_FINDER_ROOM_OPTIONS.map((option) => option.id);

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

export function uniqueMoodTags(tags) {
  const seen = new Set();
  for (const tag of Array.isArray(tags) ? tags : []) {
    if (ART_FINDER_MOOD_IDS.includes(tag)) {
      seen.add(tag);
    }
  }
  return ART_FINDER_MOOD_IDS.filter((id) => seen.has(id));
}

export function uniqueRoomTags(tags) {
  const seen = new Set();
  for (const tag of Array.isArray(tags) ? tags : []) {
    if (ART_FINDER_ROOM_IDS.includes(tag)) {
      seen.add(tag);
    }
  }
  return ART_FINDER_ROOM_IDS.filter((id) => seen.has(id));
}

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

  const questionIndex = ART_FINDER_QUESTIONS.findIndex((item) => item.id === question.id);
  const answers = {
    ...current.answers,
    [question.id]: option.id,
  };
  for (let index = questionIndex + 1; index < ART_FINDER_QUESTIONS.length; index += 1) {
    answers[ART_FINDER_QUESTIONS[index].id] = null;
  }

  return {
    stepIndex: current.stepIndex + 1,
    answers,
  };
}

export function goBackArtFinder(session) {
  const current = session || createArtFinderSession();
  if (!Number.isInteger(current.stepIndex) || current.stepIndex <= 0) {
    return current;
  }
  return {
    ...current,
    stepIndex: current.stepIndex - 1,
  };
}

export function serializeArtFinderSession(session) {
  const current = session || createArtFinderSession();
  const stepIndex = Number.isInteger(current.stepIndex)
    ? Math.min(ART_FINDER_QUESTION_COUNT, Math.max(0, current.stepIndex))
    : 0;
  return {
    version: ART_FINDER_STORAGE_VERSION,
    stepIndex,
    answers: {
      mood: getArtFinderMoodOption(current.answers?.mood)?.id || null,
      room: getArtFinderRoomOption(current.answers?.room)?.id || null,
      budget: getArtFinderBudgetOption(current.answers?.budget)?.id || null,
    },
  };
}

export function readArtFinderSession(storage) {
  try {
    const raw = storage?.getItem?.(ART_FINDER_STORAGE_KEY);
    if (!raw) {
      return createArtFinderSession();
    }
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== ART_FINDER_STORAGE_VERSION) {
      return createArtFinderSession();
    }
    return serializeArtFinderSession(parsed);
  } catch {
    return createArtFinderSession();
  }
}

export function writeArtFinderSession(storage, session) {
  try {
    storage?.setItem?.(ART_FINDER_STORAGE_KEY, JSON.stringify(serializeArtFinderSession(session)));
    return true;
  } catch {
    return false;
  }
}

export function clearArtFinderSession(storage) {
  try {
    storage?.removeItem?.(ART_FINDER_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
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
    return { limit: ART_FINDER_CANDIDATE_LIMIT };
  }

  const query = { limit: ART_FINDER_CANDIDATE_LIMIT };
  if (band.minPaise > 0) {
    query.minPricePaise = band.minPaise;
  }
  if (band.maxExclusivePaise != null) {
    query.maxPricePaise = band.maxExclusivePaise - 1;
  }
  return query;
}

export function artFinderFallbackListQuery() {
  return { limit: ART_FINDER_CANDIDATE_LIMIT };
}

export function isArtFinderEligibleArtwork(artwork) {
  if (!artwork?.id) {
    return false;
  }
  if (artwork.status && artwork.status !== 'published') {
    return false;
  }
  if (artwork.isPurchasable === false) {
    return false;
  }
  return true;
}

export function selectArtFinderResults(items) {
  const seen = new Set();
  const selected = [];

  for (const artwork of Array.isArray(items) ? items : []) {
    const id = artwork?.id ? String(artwork.id) : '';
    if (!id || seen.has(id)) {
      continue;
    }
    if (!isArtFinderEligibleArtwork(artwork)) {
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

export function scoreArtFinderArtwork(artwork, answers = {}) {
  if (!isArtFinderEligibleArtwork(artwork)) {
    return null;
  }
  const pricePaise = Number.isInteger(artwork.pricePaise) ? artwork.pricePaise : null;
  const inBudget = paiseInArtFinderBudget(pricePaise, answers.budget);
  const moodTags = uniqueMoodTags(artwork.moodTags);
  const roomTags = uniqueRoomTags(artwork.suitableRooms);
  const moodMatch = Boolean(answers.mood && moodTags.includes(answers.mood));
  const roomMatch = Boolean(answers.room && roomTags.includes(answers.room));
  let score = 0;
  if (inBudget) {
    score += ART_FINDER_BUDGET_SCORE;
  }
  if (moodMatch) {
    score += ART_FINDER_MOOD_SCORE;
  }
  if (roomMatch) {
    score += ART_FINDER_ROOM_SCORE;
  }
  return {
    artwork,
    score,
    inBudget,
    moodMatch,
    roomMatch,
    classifiedMood: moodTags.length > 0,
    classifiedRoom: roomTags.length > 0,
  };
}

function compareRanked(a, b) {
  if (b.score !== a.score) {
    return b.score - a.score;
  }
  const aPrice = Number.isInteger(a.artwork.pricePaise) ? a.artwork.pricePaise : Number.POSITIVE_INFINITY;
  const bPrice = Number.isInteger(b.artwork.pricePaise) ? b.artwork.pricePaise : Number.POSITIVE_INFINITY;
  if (aPrice !== bPrice) {
    return aPrice - bPrice;
  }
  const titles = String(a.artwork.title || '').localeCompare(String(b.artwork.title || ''), 'en');
  if (titles !== 0) {
    return titles;
  }
  return String(a.artwork.id).localeCompare(String(b.artwork.id));
}

function takeRanked(ranked) {
  const seen = new Set();
  const selected = [];
  for (const item of ranked) {
    const id = String(item.artwork.id);
    if (seen.has(id)) {
      continue;
    }
    seen.add(id);
    selected.push(item.artwork);
    if (selected.length >= ART_FINDER_RESULT_LIMIT) {
      break;
    }
  }
  return selected;
}

export function rankArtFinderResults(items, answers = {}) {
  const ranked = [];
  const seen = new Set();
  for (const artwork of Array.isArray(items) ? items : []) {
    const id = artwork?.id ? String(artwork.id) : '';
    if (!id || seen.has(id)) {
      continue;
    }
    const scored = scoreArtFinderArtwork(artwork, answers);
    if (!scored) {
      continue;
    }
    seen.add(id);
    ranked.push(scored);
  }

  const inBudget = ranked.filter((item) => item.inBudget).sort(compareRanked);
  if (inBudget.length > 0) {
    return {
      artworks: takeRanked(inBudget),
      fallback: false,
      disclosure: ART_FINDER_RANKING_DISCLOSURE,
    };
  }

  const broadened = ranked.sort(compareRanked);
  if (broadened.length > 0) {
    return {
      artworks: takeRanked(broadened),
      fallback: true,
      disclosure: ART_FINDER_FALLBACK_DISCLOSURE,
    };
  }

  return {
    artworks: [],
    fallback: false,
    disclosure: ART_FINDER_RANKING_DISCLOSURE,
  };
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
