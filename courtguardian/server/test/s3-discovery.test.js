const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseCoordinates, clampRadius, snapArea, distanceSql, jsonOrNull, placesErrorResponse, safeErrorSummary,
} = require('../services/discoveryHelpers');
const { isValidCourt } = require('../services/googlePlacesService');

test('parseCoordinates accepts 0 and rejects out-of-range or junk', () => {
  assert.deepEqual(parseCoordinates(0, 0), { latitude: 0, longitude: 0 });
  assert.deepEqual(parseCoordinates('33.7', '-84.3'), { latitude: 33.7, longitude: -84.3 });
  assert.equal(parseCoordinates(91, 0), null);
  assert.equal(parseCoordinates(0, -181), null);
  assert.equal(parseCoordinates('abc', 1), null);
  assert.equal(parseCoordinates(undefined, 1), null);
  assert.equal(parseCoordinates('', 1), null);
});

test('clampRadius caps at 50km and falls back on bad input', () => {
  assert.equal(clampRadius(90000), 50000);
  assert.equal(clampRadius('2500'), 2500);
  assert.equal(clampRadius(-5), 5000);
  assert.equal(clampRadius('x', 10000), 10000);
});

test('snapArea puts nearby searches on the same key', () => {
  assert.deepEqual(snapArea(33.74901, -84.38799, '5000'), snapArea(33.7512, -84.3851, 5000));
  assert.deepEqual(snapArea(33.749, -84.388, 5000), { latitude: 33.75, longitude: -84.39, radius: 5000 });
});

test('distanceSql clamps the acos argument', () => {
  const sql = distanceSql('$1', '$2');
  assert.match(sql, /acos\(LEAST\(1, GREATEST\(-1,/);
  assert.match(sql, /radians\(\$1\)/);
});

test('jsonOrNull keeps SQL NULL for missing values', () => {
  assert.equal(jsonOrNull(null), null);
  assert.equal(jsonOrNull(undefined), null);
  assert.equal(jsonOrNull({ a: 1 }), '{"a":1}');
});

test('placesErrorResponse maps Google statuses without leaking messages', () => {
  const err = (placesStatus) => Object.assign(new Error('secret detail'), { placesStatus });
  assert.equal(placesErrorResponse(err('OVER_QUERY_LIMIT')).status, 429);
  assert.equal(placesErrorResponse(err('REQUEST_DENIED')).status, 503);
  assert.equal(placesErrorResponse(err('ZERO_RESULTS')).status, 404);
  assert.equal(placesErrorResponse(Object.assign(new Error('x'), { code: 'ECONNABORTED' })).status, 504);
  const generic = placesErrorResponse(new Error('secret detail'), 'Failed');
  assert.deepEqual(generic, { status: 500, error: 'Failed' });
});

test('safeErrorSummary never includes axios config', () => {
  const error = Object.assign(new Error('Request failed'), {
    config: { params: { key: 'SHOULD_NOT_APPEAR' } },
    response: { status: 403 },
  });
  const line = safeErrorSummary(error);
  assert.ok(!line.includes('SHOULD_NOT_APPEAR'));
  assert.match(line, /http=403/);
});

test('isValidCourt matches blacklist on whole words in the name only', () => {
  const place = (name, extra = {}) => ({ name, types: ['point_of_interest', 'establishment'], ...extra });
  assert.equal(isValidCourt(place('Lincoln Park Tennis Courts')), true);
  assert.equal(isValidCourt(place('Martin Luther King Jr Park')), true);
  assert.equal(isValidCourt(place('Webster Recreation Center', { formatted_address: '1 Service Rd' })), true);
  assert.equal(isValidCourt(place('Tennis Warehouse Store')), false);
  assert.equal(isValidCourt(place('Acme Tennis Supply Inc')), false);
  assert.equal(isValidCourt(place('Riverside Tennis Club', { business_status: 'CLOSED_PERMANENTLY' })), false);
  assert.equal(isValidCourt(place('Big 5', { types: ['sporting_goods_store'] })), false);
  assert.equal(isValidCourt(place('Joe Bloggs Dentistry')), false);
});
