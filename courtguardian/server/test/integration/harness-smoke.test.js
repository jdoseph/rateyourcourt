const { it } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness')('courtguardian_test_smoke');

it('boots the app with seed data and logs in', async () => {
  const courts = await h.call('GET', '/courts?limit=3');
  assert.equal(courts.status, 200);
  assert.ok(courts.body.length > 0);
  assert.ok(await h.token('player'));
});

it('reports healthy when the database answers', async () => {
  const res = await h.call('GET', '/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
});
