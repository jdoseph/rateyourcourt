// Single home for court data parsing/formatting. Court list fields arrive as JS arrays,
// JSON strings ('["tennis"]'), Postgres array literals ('{tennis,"beach volleyball"}') or plain strings.

const POSTGRES_ELEMENT = /"((?:[^"\\]|\\.)*)"|([^,]+)/g;

function parsePostgresArray(literal) {
  const items = [];
  for (const [, quoted, bare] of literal.slice(1, -1).matchAll(POSTGRES_ELEMENT)) {
    if (quoted !== undefined) items.push(quoted.replace(/\\(.)/g, '$1'));
    else if (bare.trim().toUpperCase() !== 'NULL') items.push(bare);
  }
  return items;
}

/** Any list-ish value → array of trimmed, non-empty strings. */
export function parseList(value) {
  if (value === null || value === undefined) return [];
  if (Array.isArray(value)) return value.flatMap(parseList);
  if (typeof value !== 'string') return [String(value)];

  const text = value.trim();
  if (!text) return [];
  if (text.startsWith('[') || text.startsWith('"')) {
    try {
      return parseList(JSON.parse(text));
    } catch {
      // not JSON: fall through to the plain-string handling
    }
  }
  if (text.startsWith('{') && text.endsWith('}')) return parsePostgresArray(text).flatMap(parseList);
  return text.split(',').map((s) => s.trim()).filter(Boolean);
}

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const parseSportTypes = parseList;
export const parseAmenities = parseList;

export function formatSportTypes(value, fallback = 'Not specified') {
  const sports = parseSportTypes(value);
  return sports.length ? sports.map(capitalize).join(', ') : fallback;
}

export function formatAmenities(value, fallback = 'None listed') {
  const amenities = parseAmenities(value);
  return amenities.length ? amenities.map(capitalize).join(', ') : fallback;
}

/** opening_hours (JSONB from Google Places: { weekday_text: [...] }, a JSON string, or free text) → display lines. */
export function formatOpeningHours(value) {
  if (value === null || value === undefined || value === '' || value === '?') return [];
  if (typeof value === 'string') {
    try {
      return formatOpeningHours(JSON.parse(value));
    } catch {
      return [value.trim()].filter(Boolean);
    }
  }
  if (Array.isArray(value)) return value.map(String).filter(Boolean);
  if (typeof value === 'object' && Array.isArray(value.weekday_text)) return value.weekday_text.map(String);
  return [];
}

export function isMissingValue(value) {
  return value === null || value === undefined || value === '' || value === '?'
    || (Array.isArray(value) && value.length === 0);
}

export function formatSurface(value, fallback = 'Unknown') {
  if (isMissingValue(value)) return fallback;
  return capitalize(String(value).replace(/_/g, ' ').trim());
}

export function formatLighting(value) {
  if (isMissingValue(value)) return 'Unknown';
  return value === true || value === 'true' ? 'Available' : 'Not Available';
}

export const pluralize = (count, word) => `${count} ${word}${Number(count) === 1 ? '' : 's'}`;

export function formatCourtCount(count) {
  return pluralize(Number(count) || 1, 'court');
}

/** Fields users can help verify; a court missing any of them shows a "needs info" flag. */
export const VERIFIABLE_FIELDS = ['surface_type', 'court_count', 'lighting', 'phone_number', 'website_url', 'opening_hours'];

export const FIELD_LABELS = {
  surface_type: 'Surface Type',
  court_count: 'Number of Courts',
  lighting: 'Lighting',
  phone_number: 'Phone Number',
  website_url: 'Website',
  opening_hours: 'Opening Hours',
  address: 'Address',
  name: 'Court Name',
  sport_types: 'Sport Type',
};

export const fieldLabel = (field) => FIELD_LABELS[field] || field;

export function countMissingFields(court) {
  return VERIFIABLE_FIELDS.filter((field) => isMissingValue(court?.[field])).length;
}

/** 'none' when there are no reviews, so the UI shows "New" instead of a red 0.0. */
export function ratingTier(average, count) {
  const avg = Number(average);
  if (Number(count) === 0 || !Number.isFinite(avg) || avg <= 0) return 'none';
  if (avg >= 4) return 'high';
  if (avg >= 3) return 'mid';
  return 'low';
}

export function formatRating(average) {
  const avg = Number(average);
  return (Number.isFinite(avg) ? avg : 0).toFixed(1);
}

export function distanceKm(lat1, lng1, lat2, lng2) {
  const rad = (deg) => (deg * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2
    + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Kilometres → "2.3 mi" (server distances are metres: pass meters / 1000). */
export function formatDistanceMiles(km) {
  const n = Number(km);
  if (km === null || km === undefined || km === '' || !Number.isFinite(n)) return '';
  const miles = n * 0.621371;
  return `${miles < 10 ? miles.toFixed(1) : Math.round(miles)} mi`;
}

export function escapeRegExp(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Split text into [{ text, match }] for rendering query words in <mark> without innerHTML. */
export function highlightParts(text, query) {
  const source = text === null || text === undefined ? '' : String(text);
  if (!source) return [];
  const words = String(query || '').trim().split(/\s+/).filter((w) => w.length >= 2);
  if (!words.length) return [{ text: source, match: false }];

  const pattern = new RegExp(`(${words.sort((a, b) => b.length - a.length).map(escapeRegExp).join('|')})`, 'gi');
  return source
    .split(pattern)
    .map((part, i) => ({ text: part, match: i % 2 === 1 }))
    .filter((part) => part.text);
}

// --- Open now (from Google weekday_text lines) ---
const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const DAY = 1440;
const WEEK = 7 * DAY;
const TIME = /^(\d{1,2})(?::(\d{2}))?\s*([AP]M)?$/i;

function parseTime(text, fallbackMeridiem) {
  const m = TIME.exec(text.trim());
  if (!m) return null;
  const hour = Number(m[1]);
  const minute = Number(m[2] || 0);
  const meridiem = (m[3] || fallbackMeridiem || '').toUpperCase();
  if (minute > 59 || (meridiem ? hour < 1 || hour > 12 : hour > 24)) return null;
  return (meridiem ? (hour % 12) + (meridiem === 'PM' ? 12 : 0) : hour) * 60 + minute;
}

/** weekday_text lines → week intervals [start, end) in minutes since Sunday 00:00; null if unknown or any line is unreadable. */
function weekIntervals(openingHours) {
  const lines = formatOpeningHours(openingHours);
  if (!lines.length) return null;
  const intervals = [];
  for (const raw of lines) {
    // Google uses narrow/thin no-break spaces before AM/PM and en/em dashes between times.
    const line = raw.replace(/[   ]/g, ' ');
    const colon = line.indexOf(':');
    const day = DAY_NAMES.indexOf(line.slice(0, colon).trim().toLowerCase());
    if (colon < 0 || day < 0) return null;
    const body = line.slice(colon + 1).trim();
    if (/^closed$/i.test(body)) continue;
    if (/^open 24 hours$/i.test(body)) {
      intervals.push([day * DAY, (day + 1) * DAY]);
      continue;
    }
    for (const range of body.split(',')) {
      const parts = range.split(/\s*[–—-]\s*/);
      if (parts.length !== 2) return null;
      const endMeridiem = /([AP]M)\s*$/i.exec(parts[1])?.[1];
      const start = parseTime(parts[0], endMeridiem);
      const end = parseTime(parts[1]);
      if (start === null || end === null) return null;
      // An end at or before the start runs past midnight into the next day.
      intervals.push([day * DAY + start, day * DAY + end + (end <= start ? DAY : 0)]);
    }
  }
  // Copies a week either side, so Saturday-night ranges cover Sunday morning and lookups wrap.
  return [-WEEK, 0, WEEK].flatMap((shift) => intervals.map(([s, e]) => [s + shift, e + shift])).sort((a, b) => a[0] - b[0]);
}

const weekMinute = (date) => date.getDay() * DAY + date.getHours() * 60 + date.getMinutes();

// shortcut: uses the viewer's clock and time zone, not the court's; upgrade when courts carry a time zone.
/** true / false, or null when the hours are unknown or unreadable. */
export function isOpenNow(openingHours, date = new Date()) {
  const intervals = weekIntervals(openingHours);
  if (!intervals) return null;
  const now = weekMinute(date);
  return intervals.some(([s, e]) => s <= now && now < e);
}

/** When the court next opens (if closed) or closes (if open), as a Date; null if never, or hours unknown. */
export function nextChange(openingHours, date = new Date()) {
  const intervals = weekIntervals(openingHours);
  if (!intervals) return null;
  const now = weekMinute(date);
  let at;
  if (intervals.some(([s, e]) => s <= now && now < e)) {
    // Follow touching or overlapping ranges (e.g. "Open 24 hours" every day) to the real closing time.
    at = now;
    for (let grew = true; grew;) {
      grew = false;
      for (const [s, e] of intervals) {
        if (s <= at && at < e) { at = e; grew = true; }
      }
      if (at - now >= WEEK) return null; // never closes
    }
  } else {
    at = intervals.find(([s]) => s > now)?.[0];
    if (at === undefined) return null; // closed every day
  }
  const next = new Date(date);
  next.setSeconds(0, 0);
  next.setMinutes(next.getMinutes() + (at - now));
  return next;
}

const clockTime = (date) => {
  const m = date.getMinutes();
  return `${date.getHours() % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${date.getHours() < 12 ? 'AM' : 'PM'}`;
};

/** "Open now", "Closed · opens 7 AM", "Closed · opens Tue 7 AM", "Closed", or '' when the hours are unknown. */
export function formatOpenStatus(openingHours, date = new Date()) {
  const open = isOpenNow(openingHours, date);
  if (open === null) return '';
  if (open) return 'Open now';
  const next = nextChange(openingHours, date);
  if (!next) return 'Closed';
  const day = next.toDateString() === date.toDateString() ? '' : `${next.toLocaleDateString('en-US', { weekday: 'short' })} `;
  return `Closed · opens ${day}${clockTime(next)}`;
}
