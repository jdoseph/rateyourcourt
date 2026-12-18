// Helpful votes on reviews. Run: npm run test:integration
const { describe, it, before } = require('node:test');
const assert = require('node:assert/strict');
const t = require('./harness')('courtguardian_test_votes');

// Central Park reviews from the seed: ...a001 by player (5 stars), ...a002 by moderator (4 stars).
const PLAYER_REVIEW = '00000000-0000-4000-a000-000000000001';
const MOD_REVIEW = '00000000-0000-4000-a000-000000000002';
const url = (reviewId) => `/courts/${t.COURT.centralPark}/reviews/${reviewId}/helpful`;

describe('helpful votes', () => {
  const tok = {};
  before(async () => {
    tok.player = await t.token('player');
    tok.admin = await t.token('admin');
  });

  it('requires auth', async () => {
    assert.equal((await t.call('POST', url(MOD_REVIEW))).status, 401);
    assert.equal((await t.call('DELETE', url(MOD_REVIEW))).status, 401);
  });

  it('refuses votes on your own review', async () => {
    const res = await t.call('POST', url(PLAYER_REVIEW), { token: tok.player });
    assert.equal(res.status, 403);
  });

  it('404s for unknown or wrong-court reviews and 400s for bad ids', async () => {
    const other = await t.call('POST', `/courts/${t.COURT.hudson}/reviews/${MOD_REVIEW}/helpful`, { token: tok.player });
    assert.equal(other.status, 404);
    const missing = await t.call('POST', url('00000000-0000-4000-a000-0000000000ff'), { token: tok.player });
    assert.equal(missing.status, 404);
    assert.equal((await t.call('POST', url('nope'), { token: tok.player })).status, 400);
  });

  it('counts one vote per user and can be removed', async () => {
    let res = await t.call('POST', url(MOD_REVIEW), { token: tok.player });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { helpful_count: 1, voted_by_me: true });

    res = await t.call('POST', url(MOD_REVIEW), { token: tok.player }); // repeat is a no-op
    assert.deepEqual(res.body, { helpful_count: 1, voted_by_me: true });

    res = await t.call('POST', url(MOD_REVIEW), { token: tok.admin });
    assert.deepEqual(res.body, { helpful_count: 2, voted_by_me: true });

    res = await t.call('DELETE', url(MOD_REVIEW), { token: tok.admin });
    assert.deepEqual(res.body, { helpful_count: 1, voted_by_me: false });
  });

  it('exposes helpful_count and voted_by_me on the reviews list and sorts by helpful', async () => {
    const list = (await t.call('GET', `/courts/${t.COURT.centralPark}/reviews?sort=helpful`, { token: tok.player })).body;
    assert.deepEqual(list.map((r) => [r.id, r.helpful_count, r.voted_by_me]), [
      [MOD_REVIEW, 1, true],
      [PLAYER_REVIEW, 0, false],
    ]);

    const anon = (await t.call('GET', `/courts/${t.COURT.centralPark}/reviews?sort=helpful`)).body;
    assert.equal(anon[0].id, MOD_REVIEW);
    assert.equal(anon[0].voted_by_me, false);

    // Default (recent) order is unchanged: helpful sort is opt-in.
    const highest = (await t.call('GET', `/courts/${t.COURT.centralPark}/reviews?sort=highest`)).body;
    assert.equal(highest[0].id, PLAYER_REVIEW);
  });
});
