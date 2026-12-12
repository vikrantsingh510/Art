import { randomBytes } from 'node:crypto';

export const SESSION_MINUTES = 30;
export const SESSION_MS = SESSION_MINUTES * 60 * 1000;
export const MIN_ADVANCE_MS = 24 * 60 * 60 * 1000;
export const CHANGE_CUTOFF_MS = 12 * 60 * 60 * 1000;
export const BUSINESS_TIMEZONE = 'Asia/Kolkata';
export const GURUGRAM_LOCATION = 'Gurugram, Haryana, India';
export const DEFAULT_IN_PERSON_HOURS = { startMinute: 11 * 60, endMinute: 18 * 60 };

export const VIEWING_MODES = ['curator_video', 'artist_studio', 'in_person'];

export const VIEWING_MODE_META = {
  curator_video: {
    label: 'Video call with a curator',
    resourceType: 'curator',
    usesMeet: true,
  },
  artist_studio: {
    label: 'Video call from the artist’s studio',
    resourceType: 'artist',
    usesMeet: true,
  },
  in_person: {
    label: 'In person in Gurugram',
    resourceType: 'location',
    usesMeet: false,
  },
};

export const SLOT_HOLDING_STATUSES = [
  'pending_approval',
  'approved',
  'confirmed',
  'calendar_failed',
];

export const TERMINAL_STATUSES = ['rejected', 'cancelled', 'completed'];

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function generateBookingReference() {
  const bytes = randomBytes(8);
  let out = '';
  for (const byte of bytes) {
    out += CROCKFORD[byte % 32];
  }
  return `ANZ-VW-${out}`;
}

export function generateManageToken() {
  return randomBytes(24).toString('hex');
}

export function generateCalendarRequestId() {
  return randomBytes(16).toString('hex');
}

export function isViewingMode(value) {
  return VIEWING_MODES.includes(value);
}

export function modeUsesMeet(mode) {
  return Boolean(VIEWING_MODE_META[mode]?.usesMeet);
}

export function parseTimeZone(value, fallback = BUSINESS_TIMEZONE) {
  const tz = String(value || '').trim() || fallback;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    return fallback;
  }
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

export function zonedParts(date, timeZone) {
  const instant = date instanceof Date ? date : new Date(date);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = {};
  for (const part of formatter.formatToParts(instant)) {
    if (part.type !== 'literal') {
      parts[part.type] = part.value;
    }
  }
  const hour = parts.hour === '24' ? 0 : Number(parts.hour);
  return {
    weekday: parts.weekday,
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour,
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

const WEEKDAY_INDEX = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

export function weekdayInTimeZone(date, timeZone) {
  return WEEKDAY_INDEX[zonedParts(date, timeZone).weekday];
}

export function dateKeyInTimeZone(date, timeZone) {
  const parts = zonedParts(date, timeZone);
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}`;
}

export function tzOffsetMs(date, timeZone) {
  const parts = zonedParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const instant = date instanceof Date ? date : new Date(date);
  return asUtc - instant.getTime();
}

export function wallTimeToUtc(dateKey, minuteOfDay, timeZone) {
  const tz = parseTimeZone(timeZone);
  const [year, month, day] = String(dateKey).split('-').map(Number);
  const hour = Math.floor(Number(minuteOfDay) / 60);
  const minute = Number(minuteOfDay) % 60;
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  // Civil time in `tz` → UTC. Recompute offset from the original guess so DST
  // transitions can shift the offset; never subtract from an already-adjusted
  // instant (that double-applies a fixed offset such as IST +05:30).
  let utcMs = guess - tzOffsetMs(new Date(guess), tz);
  utcMs = guess - tzOffsetMs(new Date(utcMs), tz);
  return new Date(utcMs);
}

export function addCalendarDays(dateKey, days) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())}`;
}

export function sessionEnd(startsAt) {
  return new Date(new Date(startsAt).getTime() + SESSION_MS);
}

export function isExactSessionDuration(startsAt, endsAt) {
  return new Date(endsAt).getTime() - new Date(startsAt).getTime() === SESSION_MS;
}

export function meetsAdvanceRule(startsAt, now = new Date()) {
  return new Date(startsAt).getTime() - new Date(now).getTime() >= MIN_ADVANCE_MS;
}

export function withinChangeCutoff(startsAt, now = new Date()) {
  return new Date(startsAt).getTime() - new Date(now).getTime() >= CHANGE_CUTOFF_MS;
}

export function pendingAgeMs(createdAt, now = new Date()) {
  return Math.max(0, new Date(now).getTime() - new Date(createdAt).getTime());
}

export function formatPendingAge(createdAt, now = new Date()) {
  const ms = pendingAgeMs(createdAt, now);
  const hours = Math.floor(ms / (60 * 60 * 1000));
  const days = Math.floor(hours / 24);
  if (days >= 2) {
    return `${days} days`;
  }
  if (hours >= 1) {
    return `${hours} hour${hours === 1 ? '' : 's'}`;
  }
  const minutes = Math.max(1, Math.floor(ms / (60 * 1000)));
  return `${minutes} minute${minutes === 1 ? '' : 's'}`;
}

export function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  return new Date(aStart).getTime() < new Date(bEnd).getTime()
    && new Date(bStart).getTime() < new Date(aEnd).getTime();
}

export function exceptionBlocksSlot(exception, startsAt, endsAt) {
  return rangesOverlap(exception.startsAt, exception.endsAt, startsAt, endsAt);
}

export function bookingHoldsSlot(booking) {
  return SLOT_HOLDING_STATUSES.includes(booking.status);
}

function hourWindowFor(resourceHours, weekday) {
  const row = (resourceHours || []).find((item) => Number(item.weekday) === weekday && item.isEnabled !== false);
  if (!row) {
    return null;
  }
  return {
    startMinute: Number(row.startMinute),
    endMinute: Number(row.endMinute),
    timezone: parseTimeZone(row.timezone || BUSINESS_TIMEZONE),
  };
}

export function generateCandidateSlots({
  dateKey,
  hours,
  bufferMinutes = 0,
  timeZone = BUSINESS_TIMEZONE,
}) {
  if (!hours) {
    return [];
  }
  const slots = [];
  const step = SESSION_MINUTES + Number(bufferMinutes || 0);
  for (let minute = hours.startMinute; minute + SESSION_MINUTES <= hours.endMinute; minute += step) {
    const startsAt = wallTimeToUtc(dateKey, minute, timeZone);
    slots.push({
      startsAt,
      endsAt: sessionEnd(startsAt),
      dateKey,
    });
  }
  return slots;
}

export function slotIsBookable({
  startsAt,
  endsAt,
  now,
  exceptions = [],
  bookings = [],
  ignoreBookingId,
}) {
  if (!meetsAdvanceRule(startsAt, now)) {
    return false;
  }
  if (exceptions.some((item) => exceptionBlocksSlot(item, startsAt, endsAt))) {
    return false;
  }
  return !bookings.some((booking) => {
    if (ignoreBookingId && booking.id === ignoreBookingId) {
      return false;
    }
    if (!bookingHoldsSlot(booking)) {
      return false;
    }
    return rangesOverlap(booking.startsAt, booking.endsAt, startsAt, endsAt);
  });
}

export function availableSlotsForSchedule({
  hours,
  exceptions = [],
  bookings = [],
  timezone = BUSINESS_TIMEZONE,
  bufferMinutes = 0,
  fromDateKey,
  dayCount = 14,
  now = new Date(),
  ignoreBookingId,
}) {
  const tz = parseTimeZone(timezone);
  const slots = [];
  for (let i = 0; i < dayCount; i += 1) {
    const dateKey = addCalendarDays(fromDateKey, i);
    const sample = wallTimeToUtc(dateKey, 12 * 60, tz);
    const weekday = weekdayInTimeZone(sample, tz);
    const window = hourWindowFor(hours, weekday);
    if (!window) {
      continue;
    }
    const candidates = generateCandidateSlots({
      dateKey,
      hours: window,
      bufferMinutes,
      timeZone: window.timezone || tz,
    });
    for (const candidate of candidates) {
      if (slotIsBookable({
        startsAt: candidate.startsAt,
        endsAt: candidate.endsAt,
        now,
        exceptions,
        bookings,
        ignoreBookingId,
      })) {
        slots.push(candidate);
      }
    }
  }
  return slots;
}

export function slotMatchesSchedule({
  startsAt,
  hours,
  timezone = BUSINESS_TIMEZONE,
  bufferMinutes = 0,
}) {
  const tz = parseTimeZone(timezone);
  const instant = new Date(startsAt);
  const dateKey = dateKeyInTimeZone(instant, tz);
  const weekday = weekdayInTimeZone(instant, tz);
  const window = hourWindowFor(hours, weekday);
  if (!window) {
    return false;
  }
  const candidates = generateCandidateSlots({
    dateKey,
    hours: window,
    bufferMinutes,
    timeZone: window.timezone || tz,
  });
  return candidates.some((slot) => slot.startsAt.getTime() === instant.getTime());
}

export function formatInTimeZone(date, timeZone, options = {}) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: parseTimeZone(timeZone),
    weekday: options.weekday || 'short',
    day: 'numeric',
    month: 'short',
    hour: options.hour === false ? undefined : 'numeric',
    minute: options.hour === false ? undefined : '2-digit',
    hour12: true,
  }).format(new Date(date));
}

export function publicSlotPayload(slot, customerTimezone) {
  const tz = parseTimeZone(customerTimezone);
  return {
    startsAt: new Date(slot.startsAt).toISOString(),
    endsAt: new Date(slot.endsAt).toISOString(),
    dateKey: slot.dateKey,
    labelIst: formatInTimeZone(slot.startsAt, BUSINESS_TIMEZONE),
    labelLocal: formatInTimeZone(slot.startsAt, tz),
  };
}

/**
 * Whether a mode has at least one enabled weekly window.
 * Public callers may learn that booking is offered; they must not receive hour rows.
 */
export function viewingHoursConfigured(hours) {
  return (Array.isArray(hours) ? hours : []).some((row) => {
    if (!row || row.isEnabled === false) {
      return false;
    }
    const start = Number(row.startMinute);
    const end = Number(row.endMinute);
    return Number.isFinite(start) && Number.isFinite(end) && end > start;
  });
}

export default {
  SESSION_MINUTES,
  SESSION_MS,
  MIN_ADVANCE_MS,
  CHANGE_CUTOFF_MS,
  BUSINESS_TIMEZONE,
  GURUGRAM_LOCATION,
  VIEWING_MODES,
  VIEWING_MODE_META,
  SLOT_HOLDING_STATUSES,
  TERMINAL_STATUSES,
  generateBookingReference,
  generateManageToken,
  generateCalendarRequestId,
  isViewingMode,
  modeUsesMeet,
  parseTimeZone,
  wallTimeToUtc,
  sessionEnd,
  isExactSessionDuration,
  meetsAdvanceRule,
  withinChangeCutoff,
  pendingAgeMs,
  formatPendingAge,
  rangesOverlap,
  availableSlotsForSchedule,
  slotMatchesSchedule,
  publicSlotPayload,
  viewingHoursConfigured,
  addCalendarDays,
  wallTimeToUtc,
};
