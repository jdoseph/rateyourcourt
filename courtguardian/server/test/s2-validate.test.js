const test = require('node:test');
const assert = require('node:assert/strict');
const { clampLimit, clampOffset, parseRating, normalizeSportTypes, buildCourtFilters } = require('../utils/validate');
const { sanitizeProposed, courtUpdate } = require('../utils/verificationFields');
const { storagePathFromUrl, localFileFromUrl } = require('../utils/supabaseStorage');

test('clampLimit clamps to 1..100 and defaults on bad input', () => {
  assert.equal(clampLimit(undefined), 20);
  assert.equal(clampLimit('abc'), 20);
  assert.equal(clampLimit('0'), 1);
  assert.equal(clampLimit('1000'), 100);
  assert.equal(clampLimit('35'), 35);
  assert.equal(clampOffset('-5'), 0);
});

test('parseRating accepts only whole numbers 1..5', () => {
  assert.equal(parseRating(4), 4);
  assert.equal(parseRating('5'), 5);
  for (const bad of [0, 6, 3.5, 'abc', '', null, true, undefined]) assert.equal(parseRating(bad), null);
});

test('normalizeSportTypes repairs corrupted and literal forms', () => {
  assert.deepEqual(normalizeSportTypes('tennis'), ['Tennis']);
  assert.deepEqual(normalizeSportTypes(['{"Tennis"}']), ['Tennis']);
  assert.deepEqual(normalizeSportTypes('{Tennis,"Pickleball"}'), ['Tennis', 'Pickleball']);
  assert.deepEqual(normalizeSportTypes('["Padel","Padel"]'), ['Padel']);
  assert.deepEqual(normalizeSportTypes(['Unknown', 42, null]), []);
});

test('buildCourtFilters numbers placeholders and escapes LIKE wildcards', () => {
  const f = buildCourtFilters({ sport: 'Tennis', searchTerm: ' 50%  off_ ' }, 3);
  assert.equal(f.clauses[0], 'c.sport_types @> ARRAY[$3]::text[]');
  assert.equal(f.clauses[1], '(c.name ILIKE $4 OR c.address ILIKE $4)');
  assert.deepEqual(f.params, ['Tennis', '%50\\%%', '%off\\_%']);
  assert.deepEqual(buildCourtFilters({ sport: 'a%' }).params, ['a%']);
  assert.deepEqual(buildCourtFilters({ searchTerm: ['x'] }), { clauses: [], params: [] });
});

test('verification values are sanitized and applied by whitelist only', () => {
  assert.deepEqual(sanitizeProposed('sport_types', 'Tennis'), { value: 'Tennis' });
  assert.ok(sanitizeProposed('sport_types', 'Unknown').error);
  assert.ok(sanitizeProposed('court_count', '2.5').error);
  assert.ok(sanitizeProposed('website_url', 'javascript:alert(1)').error);
  assert.deepEqual(JSON.parse(sanitizeProposed('opening_hours', 'Mon-Fri: 6am-10pm, Sat: 7am').value),
    { weekday_text: ['Mon-Fri: 6am-10pm', 'Sat: 7am'] });

  assert.deepEqual(courtUpdate('sport_types', '{"Tennis"}'),
    { set: 'sport_types = $1::text[]', values: [['Tennis']] });
  assert.deepEqual(courtUpdate('court_count', '3'), { set: 'court_count = $1', values: [3] });
  assert.deepEqual(courtUpdate('lighting', 'false'), { set: 'lighting = $1', values: [false] });
  assert.ok(courtUpdate('id = 1; DROP TABLE courts; --', 'x').error);
  assert.ok(courtUpdate('__proto__', 'x').error);
});

test('storagePathFromUrl extracts bucket paths and ignores legacy paths', () => {
  const url = 'https://x.supabase.co/storage/v1/object/public/court-photos/thumbnails/thumb-a%20b.webp';
  assert.equal(storagePathFromUrl('court-photos', url), 'thumbnails/thumb-a b.webp');
  assert.equal(storagePathFromUrl('court-photos', '/uploads/court-photos/a.webp'), null);
  assert.equal(storagePathFromUrl('court-photos', null), null);
});

test('localFileFromUrl maps /uploads paths and refuses traversal', () => {
  assert.match(localFileFromUrl('/uploads/court-photos/a.webp'), /uploads[\\/]court-photos[\\/]a\.webp$/);
  for (const bad of ['/uploads/../.env', '/uploads/%2e%2e/.env', '/uploads/', 'https://x/uploads/a', null]) {
    assert.equal(localFileFromUrl(bad), null);
  }
});

test('courtOrderBy whitelists sort values and defaults to name', () => {
  const { courtOrderBy } = require('../utils/validate');
  assert.equal(courtOrderBy('name'), 'c.name, c.id');
  assert.match(courtOrderBy('rating'), /^s\.average_rating DESC, s\.review_count DESC/);
  assert.match(courtOrderBy('reviews'), /^s\.review_count DESC/);
  for (const bad of [undefined, '', 'constructor', '__proto__', 'name; DROP TABLE courts', ['rating']]) {
    assert.equal(courtOrderBy(bad), 'c.name, c.id');
  }
});
