import {
  parseSportTypes,
  formatSportTypes,
  formatAmenities,
  formatOpeningHours,
  formatSurface,
  formatLighting,
  formatCourtCount,
  countMissingFields,
  ratingTier,
  formatRating,
  formatDistanceMiles,
  distanceKm,
  escapeRegExp,
  highlightParts,
} from './courtFormat';

describe('parseSportTypes', () => {
  test.each([
    [null, []],
    [undefined, []],
    ['', []],
    ['{}', []],
    ['tennis', ['tennis']],
    ['tennis, pickleball', ['tennis', 'pickleball']],
    [['tennis', 'pickleball'], ['tennis', 'pickleball']],
    [['{tennis}'], ['tennis']],
    ['["tennis","pickleball"]', ['tennis', 'pickleball']],
    ['"tennis"', ['tennis']],
    ['{tennis}', ['tennis']],
    ['{"tennis"}', ['tennis']],
    ['{tennis,"beach volleyball",NULL}', ['tennis', 'beach volleyball']],
    ['{"say \\"hi\\""}', ['say "hi"']],
  ])('%j → %j', (input, expected) => {
    expect(parseSportTypes(input)).toEqual(expected);
  });
});

test('formatSportTypes and formatAmenities capitalize and fall back', () => {
  expect(formatSportTypes('{tennis,pickleball}')).toBe('Tennis, Pickleball');
  expect(formatSportTypes(null)).toBe('Not specified');
  expect(formatSportTypes([], 'Sports Court')).toBe('Sports Court');
  expect(formatAmenities('["restrooms","parking"]')).toBe('Restrooms, Parking');
});

test('formatOpeningHours handles JSONB objects, JSON strings, text and null', () => {
  const hours = { open_now: true, weekday_text: ['Monday: 8 AM – 9 PM'] };
  expect(formatOpeningHours(hours)).toEqual(['Monday: 8 AM – 9 PM']);
  expect(formatOpeningHours(JSON.stringify(hours))).toEqual(['Monday: 8 AM – 9 PM']);
  expect(formatOpeningHours('Dawn to dusk')).toEqual(['Dawn to dusk']);
  expect(formatOpeningHours(null)).toEqual([]);
  expect(formatOpeningHours('?')).toEqual([]);
  expect(formatOpeningHours({ periods: [] })).toEqual([]);
});

test('surface, lighting and court count', () => {
  expect(formatSurface('hard_court')).toBe('Hard court');
  expect(formatSurface(null)).toBe('Unknown');
  expect(formatSurface('?', 'Unknown surface')).toBe('Unknown surface');
  expect(formatLighting(true)).toBe('Available');
  expect(formatLighting(false)).toBe('Not Available');
  expect(formatLighting(null)).toBe('Unknown');
  expect(formatCourtCount(1)).toBe('1 court');
  expect(formatCourtCount(4)).toBe('4 courts');
  expect(formatCourtCount(null)).toBe('1 court');
});

test('countMissingFields treats null, empty and "?" as missing', () => {
  expect(countMissingFields({ surface_type: '?', court_count: 2, lighting: false, phone_number: '', website_url: null })).toBe(4);
  expect(countMissingFields(null)).toBe(6);
});

test('ratingTier and formatRating', () => {
  expect(ratingTier(4.5, 10)).toBe('high');
  expect(ratingTier('3.2', 3)).toBe('mid');
  expect(ratingTier(2, 1)).toBe('low');
  expect(ratingTier(4.5, 0)).toBe('none');
  expect(ratingTier(null)).toBe('none');
  expect(formatRating('4.25')).toBe('4.3');
  expect(formatRating(undefined)).toBe('0.0');
});

test('distances', () => {
  expect(formatDistanceMiles(3.7)).toBe('2.3 mi');
  expect(formatDistanceMiles(100)).toBe('62 mi');
  expect(formatDistanceMiles(null)).toBe('');
  expect(formatDistanceMiles(0)).toBe('0.0 mi');
  expect(distanceKm(40, -74, 40, -74)).toBe(0);
  expect(Math.round(distanceKm(40.7128, -74.006, 34.0522, -118.2437))).toBe(3936);
});

test('escapeRegExp escapes every special character', () => {
  const special = '.*+?^${}()|[]\\';
  expect(new RegExp(escapeRegExp(special)).test(special)).toBe(true);
});

describe('highlightParts', () => {
  test('marks every query word, case-insensitively', () => {
    expect(highlightParts('Central Park Tennis', 'park tennis')).toEqual([
      { text: 'Central ', match: false },
      { text: 'Park', match: true },
      { text: ' ', match: false },
      { text: 'Tennis', match: true },
    ]);
  });

  test('regex characters in the query are literal and markup stays text', () => {
    expect(highlightParts('a.b <img src=x> (c)', '(c) <img')).toEqual([
      { text: 'a.b ', match: false },
      { text: '<img', match: true },
      { text: ' src=x> ', match: false },
      { text: '(c)', match: true },
    ]);
    expect(highlightParts('abc', '.*')).toEqual([{ text: 'abc', match: false }]);
  });

  test('empty inputs', () => {
    expect(highlightParts(null, 'x')).toEqual([]);
    expect(highlightParts('Court', '')).toEqual([{ text: 'Court', match: false }]);
    expect(highlightParts('Court', 'a')).toEqual([{ text: 'Court', match: false }]);
  });
});
