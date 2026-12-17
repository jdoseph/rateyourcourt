const test = require('node:test');
const assert = require('node:assert/strict');
const { discoveryJobId } = require('../services/discoveryHelpers');
const { transformToCourtData } = require('../services/googlePlacesService');

test('discoveryJobId is stable per snapped area, sport and UTC day', () => {
  const day = new Date('2026-12-17T10:00:00Z');
  const id = discoveryJobId('job', 33.7491, -84.3881, 10000, 'Tennis', day);
  assert.equal(id, 'job:33.75:-84.39:10000:Tennis:2026-12-17');
  assert.equal(discoveryJobId('job', 33.7509, -84.3901, 10000, 'Tennis', new Date('2026-12-17T23:59:00Z')), id);
  assert.notEqual(discoveryJobId('job', 33.7491, -84.3881, 10000, 'Padel', day), id);
  assert.notEqual(discoveryJobId('job', 33.7491, -84.3881, 10000, 'Tennis', new Date('2026-12-18T00:00:00Z')), id);
});

test('transformToCourtData keeps only price_level 1..4', () => {
  const level = (price_level) => transformToCourtData({ name: 'X', price_level }, 'Tennis').price_level;
  assert.equal(level(0), null);
  assert.equal(level(undefined), null);
  assert.equal(level(5), null);
  assert.equal(level(1), 1);
  assert.equal(level(4), 4);
});
