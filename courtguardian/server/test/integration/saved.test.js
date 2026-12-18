const { it } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness')('courtguardian_test_saved');

const url = `/users/saved-courts/${'00000000-0000-4000-9000-000000000009'}`;

it('sets, trims, clears and validates a saved-court note', async () => {
  const player = await h.token('player');
  const moderator = await h.token('moderator');
  assert.equal((await h.call('PUT', url, { token: player, body: { note: 'x' } })).status, 404, 'not saved yet');
  assert.equal((await h.call('POST', url, { token: player })).status, 201);

  const set = await h.call('PUT', url, { token: player, body: { note: '  Bring a ball pump.  ' } });
  assert.equal(set.status, 200);
  assert.equal(set.body.savedCourt.note, 'Bring a ball pump.');

  const list = await h.call('GET', '/users/saved-courts', { token: player });
  const row = list.body.savedCourts.find((c) => c.id === h.COURT.zilker);
  assert.equal(row.note, 'Bring a ball pump.');
  assert.equal(typeof row.latitude, 'number');
  assert.ok('opening_hours' in row);

  assert.equal((await h.call('PUT', url, { token: player, body: { note: 'a'.repeat(280) } })).status, 200);
  assert.equal((await h.call('PUT', url, { token: player, body: { note: 'a'.repeat(281) } })).status, 400);
  assert.equal((await h.call('PUT', url, { token: player, body: { note: 5 } })).status, 400);
  assert.equal((await h.call('PUT', url, { token: player, body: {} })).status, 400);
  assert.equal((await h.call('PUT', url, { token: moderator, body: { note: 'mine' } })).status, 404, 'other user');
  assert.equal((await h.call('PUT', url, { body: { note: 'anon' } })).status, 401);
  assert.equal((await h.call('PUT', '/users/saved-courts/not-a-uuid', { token: player, body: { note: 'x' } })).status, 400);

  const cleared = await h.call('PUT', url, { token: player, body: { note: '   ' } });
  assert.equal(cleared.body.savedCourt.note, null);
  assert.equal((await h.call('PUT', url, { token: player, body: { note: null } })).status, 200);
});
