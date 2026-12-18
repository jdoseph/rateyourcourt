const { test } = require('node:test');
const assert = require('node:assert/strict');
const ctx = require('./harness')('courtguardian_test_profiles');

test('public profile shows header, stats and reviews without auth', async () => {
  const res = await ctx.call('GET', '/users/public/PLAYER');
  assert.equal(res.status, 200);
  const { user } = res.body;
  assert.equal(user.username, 'player');
  assert.ok(user.avatar_colors.start);
  assert.ok(user.created_at);
  assert.equal(user.reviews_private, false);
  assert.equal(user.review_count, 4);
  assert.equal(user.average_rating, 4.8); // 5,5,4,5
  assert.equal(user.reviews.length, 4);
  const r = user.reviews.find((x) => x.court_id === ctx.COURT.centralPark);
  assert.equal(r.court_name, 'Central Park Tennis Center');
  assert.equal(r.rating, 5);
  assert.ok(r.comment && r.created_at);
  for (const key of ['id', 'email', 'privacy_settings', 'role', 'password']) assert.equal(key in user, false, key);
});

test('showReviews=false hides stats and reviews', async () => {
  const token = await ctx.token('player');
  const put = await ctx.call('PUT', '/users/privacy-settings', { token, body: { showReviews: false } });
  assert.equal(put.status, 200);
  const res = await ctx.call('GET', '/users/public/player');
  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(res.body.user).sort(), ['avatar_colors', 'created_at', 'reviews_private', 'username']);
  assert.equal(res.body.user.reviews_private, true);
  await ctx.call('PUT', '/users/privacy-settings', { token, body: { showReviews: true } });
});

test('profileVisibility private or friends hides the whole profile', async () => {
  const token = await ctx.token('player');
  for (const profileVisibility of ['private', 'friends']) {
    assert.equal((await ctx.call('PUT', '/users/privacy-settings', { token, body: { profileVisibility } })).status, 200);
    const res = await ctx.call('GET', '/users/public/player');
    assert.equal(res.status, 404, profileVisibility);
    assert.equal(res.body.user, undefined);
  }
  await ctx.call('PUT', '/users/privacy-settings', { token, body: { profileVisibility: 'public' } });
  assert.equal((await ctx.call('GET', '/users/public/player')).status, 200);
});

test('unknown or invalid username is 404', async () => {
  assert.equal((await ctx.call('GET', '/users/public/nobody_here')).status, 404);
  assert.equal((await ctx.call('GET', '/users/public/a%25')).status, 404);
  assert.equal((await ctx.call('GET', `/users/public/${'x'.repeat(60)}`)).status, 404);
});

test('user with no reviews gets null average', async () => {
  const res = await ctx.call('GET', '/users/public/admin');
  assert.equal(res.status, 200);
  assert.equal(res.body.user.review_count, 0);
  assert.equal(res.body.user.average_rating, null);
  assert.deepEqual(res.body.user.reviews, []);
});
