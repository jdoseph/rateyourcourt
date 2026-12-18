const { it } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness')('courtguardian_test_moderation');

const REVIEW = '00000000-0000-4000-a000-000000000001'; // player's review of centralPark
let admin, mod, player, owner, ownerId, courtPhoto, reviewPhoto;

const photoIds = async (token) => {
  const res = await h.call('GET', `/courts/${h.COURT.centralPark}/photos`, { token });
  assert.equal(res.status, 200);
  return res.body.map((p) => `${p.photo_type}:${p.id}`);
};

// Runs as the first test: root-level before() hooks here can run ahead of the harness's boot.
it('sets up an owner and two photos', async () => {
  const { signToken } = require('../../middleware/auth');
  [admin, mod, player] = await Promise.all(['admin', 'moderator', 'player'].map((r) => h.token(r)));
  // Seeded accounts are new; reports only count toward auto-hide from accounts older than 7 days.
  await h.pool.query(`UPDATE users SET created_at = now() - interval '30 days' WHERE username IN ('admin', 'moderator', 'player')`);
  const u = await h.pool.query(
    `INSERT INTO users (username, email, password) VALUES ('owner', 'owner@courtguardian.dev', NULL) RETURNING id, username, role, token_version`
  );
  ownerId = u.rows[0].id;
  owner = signToken(u.rows[0]);
  courtPhoto = (await h.pool.query(
    `INSERT INTO court_photos (court_id, user_id, file_path) VALUES ($1, $2, '/uploads/court-photos/mod-test.webp') RETURNING id`,
    [h.COURT.centralPark, ownerId]
  )).rows[0].id;
  reviewPhoto = (await h.pool.query(
    `INSERT INTO review_photos (review_id, user_id, file_path) VALUES ($1, '00000000-0000-4000-8000-000000000003', '/uploads/review-photos/mod-test.webp') RETURNING id`,
    [REVIEW]
  )).rows[0].id;
});

it('validates report input', async () => {
  const url = `/photos/court/${courtPhoto}/report`;
  assert.equal((await h.call('POST', url, { body: { reason: 'spam' } })).status, 401);
  assert.equal((await h.call('POST', url, { token: player, body: { reason: 'nope' } })).status, 400);
  assert.equal((await h.call('POST', url, { token: player, body: { reason: 'spam', note: 5 } })).status, 400);
  assert.equal((await h.call('POST', url, { token: player, body: { reason: 'spam', note: 'x'.repeat(501) } })).status, 400);
  assert.equal((await h.call('POST', `/photos/video/${courtPhoto}/report`, { token: player, body: { reason: 'spam' } })).status, 400);
  assert.equal((await h.call('POST', '/photos/court/abc/report', { token: player, body: { reason: 'spam' } })).status, 400);
  assert.equal((await h.call('POST', '/photos/court/999999/report', { token: player, body: { reason: 'spam' } })).status, 404);
  assert.equal((await h.call('POST', url, { token: owner, body: { reason: 'spam' } })).status, 400);
});

it('auto-hides at 3 reports, one report per user, owner still sees it', async () => {
  const url = `/photos/court/${courtPhoto}/report`;
  let res = await h.call('POST', url, { token: player, body: { reason: 'spam', note: ' wrong place ' } });
  assert.equal(res.status, 201);
  assert.equal(res.body.hidden, false);
  assert.equal((await h.call('POST', url, { token: player, body: { reason: 'other' } })).status, 409);
  assert.equal((await h.call('POST', url, { token: mod, body: { reason: 'inappropriate' } })).body.hidden, false);
  res = await h.call('POST', url, { token: admin, body: { reason: 'wrong_court' } });
  assert.equal(res.body.hidden, true);

  assert.ok(!(await photoIds()).includes(`court:${courtPhoto}`));
  assert.ok(!(await photoIds(player)).includes(`court:${courtPhoto}`));
  assert.ok((await photoIds(owner)).includes(`court:${courtPhoto}`));
});

it('hides review photos from the reviews list and gallery', async () => {
  await h.pool.query('UPDATE review_photos SET is_approved = false WHERE id = $1', [reviewPhoto]);
  const reviewPhotos = async (token) => {
    const res = await h.call('GET', `/courts/${h.COURT.centralPark}/reviews`, { token });
    return res.body.find((r) => r.id === REVIEW).photos.map((p) => p.id);
  };
  assert.deepEqual(await reviewPhotos(), []);
  assert.deepEqual(await reviewPhotos(player), [reviewPhoto]);
  assert.ok(!(await photoIds(mod)).includes(`review:${reviewPhoto}`));
  assert.ok((await photoIds(player)).includes(`review:${reviewPhoto}`));
});

it('queue is moderator-only and lists reported and hidden photos', async () => {
  assert.equal((await h.call('GET', '/moderation/photos', { token: player })).status, 403);
  const res = await h.call('GET', '/moderation/photos', { token: mod });
  assert.equal(res.status, 200);
  const court = res.body.photos.find((p) => p.photo_type === 'court' && p.id === courtPhoto);
  assert.equal(court.report_count, 3);
  assert.equal(court.is_approved, false);
  assert.deepEqual([...court.reasons].sort(), ['inappropriate', 'spam', 'wrong_court']);
  assert.deepEqual(court.notes, ['wrong place']);
  assert.equal(court.court_name, 'Central Park Tennis Center');
  const review = res.body.photos.find((p) => p.photo_type === 'review' && p.id === reviewPhoto);
  assert.equal(review.report_count, 0);
  assert.equal(review.court_id, h.COURT.centralPark);
});

it('approve restores the photo and clears reports; those users cannot re-report', async () => {
  assert.equal((await h.call('PATCH', `/moderation/photos/court/${courtPhoto}/approve`, { token: player })).status, 403);
  assert.equal((await h.call('PATCH', '/moderation/photos/court/999999/approve', { token: mod })).status, 404);
  const res = await h.call('PATCH', `/moderation/photos/court/${courtPhoto}/approve`, { token: mod });
  assert.equal(res.status, 200);
  assert.equal(res.body.cleared, 3);
  assert.ok((await photoIds()).includes(`court:${courtPhoto}`));
  const queue = await h.call('GET', '/moderation/photos', { token: mod });
  assert.ok(!queue.body.photos.some((p) => p.photo_type === 'court' && p.id === courtPhoto));
  assert.equal((await h.call('POST', `/photos/court/${courtPhoto}/report`, { token: player, body: { reason: 'spam' } })).status, 409);
});

it('new accounts do not count toward auto-hide, and an approved photo is not auto-hidden again', async () => {
  const { signToken } = require('../../middleware/auth');
  const fresh = [];
  for (const name of ['fresh1', 'fresh2', 'fresh3']) {
    const u = await h.pool.query(
      `INSERT INTO users (username, email, password) VALUES ($1, $1 || '@courtguardian.dev', NULL) RETURNING id, username, role, token_version`,
      [name]
    );
    fresh.push(signToken(u.rows[0]));
  }
  const otherPhoto = (await h.pool.query(
    `INSERT INTO court_photos (court_id, user_id, file_path) VALUES ($1, $2, '/uploads/court-photos/mod-test-2.webp') RETURNING id`,
    [h.COURT.centralPark, ownerId]
  )).rows[0].id;
  for (const token of fresh) {
    const res = await h.call('POST', `/photos/court/${otherPhoto}/report`, { token, body: { reason: 'spam' } });
    assert.equal(res.status, 201);
    assert.equal(res.body.hidden, false);
  }
  assert.ok((await photoIds()).includes(`court:${otherPhoto}`));

  // courtPhoto was approved above; even old accounts reporting again only queue it.
  await h.pool.query(`UPDATE users SET created_at = now() - interval '30 days' WHERE username LIKE 'fresh%'`);
  for (const token of fresh) {
    const res = await h.call('POST', `/photos/court/${courtPhoto}/report`, { token, body: { reason: 'spam' } });
    assert.equal(res.status, 201);
    assert.equal(res.body.hidden, false);
  }
  assert.ok((await photoIds()).includes(`court:${courtPhoto}`));
  const queue = await h.call('GET', '/moderation/photos', { token: mod });
  assert.equal(queue.body.photos.find((p) => p.photo_type === 'court' && p.id === courtPhoto).report_count, 3);
});

it('remove deletes the photo and its reports', async () => {
  await h.call('POST', `/photos/review/${reviewPhoto}/report`, { token: mod, body: { reason: 'spam' } });
  assert.equal((await h.call('DELETE', `/moderation/photos/review/${reviewPhoto}`, { token: player })).status, 403);
  assert.equal((await h.call('DELETE', `/moderation/photos/review/${reviewPhoto}`, { token: mod })).status, 200);
  assert.equal((await h.call('DELETE', `/moderation/photos/review/${reviewPhoto}`, { token: mod })).status, 404);
  const left = await h.pool.query('SELECT count(*)::int AS n FROM photo_reports WHERE review_photo_id = $1', [reviewPhoto]);
  assert.equal(left.rows[0].n, 0);
});
