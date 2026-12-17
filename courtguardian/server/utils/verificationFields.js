const { normalizeSportTypes } = require('./validate');

const MAX_TEXT = 500;

// Field name -> courts column. The only place court columns for verifications are named.
const COLUMNS = {
  surface_type: 'surface_type',
  court_count: 'court_count',
  lighting: 'lighting',
  phone_number: 'phone_number',
  website_url: 'website_url',
  opening_hours: 'opening_hours',
  address: 'address',
  name: 'name',
  sport_types: 'sport_types',
};
const VALID_FIELDS = Object.keys(COLUMNS);

function parseHours(raw) {
  if (raw && typeof raw === 'object') return raw;
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {
    // plain text such as "Mon-Fri: 6am-10pm, Sat-Sun: 7am-9pm"
  }
  // Same shape Google Places returns, so existing formatters read it.
  return { weekday_text: raw.split(/[,;\n]/).map(s => s.trim()).filter(Boolean) };
}

// Canonical text stored in court_verifications.proposed_value, or { error }.
function sanitizeProposed(field, raw) {
  switch (field) {
    case 'sport_types': {
      const sports = normalizeSportTypes(raw);
      return sports.length ? { value: sports.join(',') } : { error: 'Choose a valid sport type' };
    }
    case 'court_count': {
      const n = Number(raw);
      return Number.isInteger(n) && n >= 1 && n <= 100 ? { value: String(n) } : { error: 'Court count must be a whole number from 1 to 100' };
    }
    case 'lighting':
      if (raw === true || raw === 'true') return { value: 'true' };
      if (raw === false || raw === 'false') return { value: 'false' };
      return { error: 'Lighting must be true or false' };
    case 'opening_hours': {
      const hours = parseHours(raw);
      const text = hours && JSON.stringify(hours);
      return text && text.length <= 2000 ? { value: text } : { error: 'Invalid opening hours' };
    }
    case 'website_url': {
      try {
        const url = new URL(String(raw).trim());
        if (url.protocol === 'http:' || url.protocol === 'https:') return { value: url.href.slice(0, MAX_TEXT) };
      } catch {
        // fall through
      }
      return { error: 'Website must be a valid http(s) URL' };
    }
    case 'surface_type':
    case 'phone_number':
    case 'address':
    case 'name': {
      const text = typeof raw === 'string' ? raw.trim() : '';
      if (!text) return { error: 'A value is required' };
      return text.length <= MAX_TEXT ? { value: text } : { error: `Value must be ${MAX_TEXT} characters or fewer` };
    }
    default:
      return { error: 'Invalid field name' };
  }
}

// SET clause + values for applying an approved verification, or { error }.
// Re-sanitizes so rows written before validation existed (or outside the API) cannot inject or corrupt.
function courtUpdate(field, proposed) {
  const clean = sanitizeProposed(field, proposed);
  if (clean.error) return clean;
  const { value } = clean;
  if (field === 'sport_types') {
    const sports = value.split(',');
    return { set: 'sport_types = $1::text[], sport_type = $2', values: [sports, sports[0]] };
  }
  const typed = field === 'court_count' ? Number(value) : field === 'lighting' ? value === 'true' : value;
  return { set: `${COLUMNS[field]} = $1`, values: [typed] };
}

module.exports = { VALID_FIELDS, sanitizeProposed, courtUpdate };
