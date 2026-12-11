export const VIEWING_BUSINESS_TIMEZONE = 'Asia/Kolkata';

export function parseViewingTimeZone(value, fallback = VIEWING_BUSINESS_TIMEZONE) {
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

function zonedParts(date, timeZone) {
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
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour,
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

function tzOffsetMs(date, timeZone) {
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
  const tz = parseViewingTimeZone(timeZone);
  const [year, month, day] = String(dateKey).split('-').map(Number);
  const hour = Math.floor(Number(minuteOfDay) / 60);
  const minute = Number(minuteOfDay) % 60;
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  let utcMs = guess - tzOffsetMs(new Date(guess), tz);
  utcMs = guess - tzOffsetMs(new Date(utcMs), tz);
  return new Date(utcMs);
}

/**
 * Admin `datetime-local` values are civil clocks in the booking's business
 * timezone (Asia/Kolkata unless a valid `businessTimezone` is supplied).
 * They are not browser-local and must not be parsed with `new Date(value)`.
 */
export function utcIsoToBusinessDatetimeLocal(iso, timeZone) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  const tz = parseViewingTimeZone(timeZone);
  const parts = zonedParts(date, tz);
  return `${parts.year}-${pad2(parts.month)}-${pad2(parts.day)}T${pad2(parts.hour)}:${pad2(parts.minute)}`;
}

export function businessDatetimeLocalToUtcIso(localValue, timeZone) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(String(localValue || '').trim());
  if (!match) {
    return null;
  }
  const dateKey = `${match[1]}-${match[2]}-${match[3]}`;
  const minuteOfDay = (Number(match[4]) * 60) + Number(match[5]);
  const instant = wallTimeToUtc(dateKey, minuteOfDay, parseViewingTimeZone(timeZone));
  if (Number.isNaN(instant.getTime())) {
    return null;
  }
  return instant.toISOString();
}

export function formatAdminViewingTime(iso, timeZone) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  const tz = parseViewingTimeZone(timeZone);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: tz,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}
