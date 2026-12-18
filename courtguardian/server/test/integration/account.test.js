const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./harness')('courtguardian_test_account');

const SUGGESTION = { name: 'Riverside Pickleball', address: '500 Riverside Dr, New York, NY', sportType: 'Pickleball' };

describe('court suggestions need a location', () => {
  it('rejects missing or junk coordinates', async () => {
    const token = await h.token('player');
    for (const coords of [{}, { latitude: '', longitude: '' }, { latitude: 91, longitude: 0 }, { latitude: 40, longitude: true }, { latitude: [], longitude: [] }]) {
      const res = await h.call('POST', '/courts/suggest', { token, body: { ...SUGGESTION, ...coords } });
      assert.equal(res.status, 400, JSON.stringify(coords));
    }
  });

  it('approval creates the court at the suggested coordinates', async () => {
    const player = await h.token('player');
    const admin = await h.token('admin');
    const created = await h.call('POST', '/courts/suggest', { token: player, body: { ...SUGGESTION, latitude: '40.81', longitude: -73.97 } });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const res = await h.call('PATCH', `/discovery/admin/suggestions/${created.body.suggestion.id}`, {
      token: admin, body: { status: 'approved', createCourt: true },
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.court.latitude, 40.81);
    assert.equal(res.body.court.longitude, -73.97);
  });
});

describe('data export', () => {
  it('requires auth', async () => {
    assert.equal((await h.call('GET', '/users/export')).status, 401);
  });

  it('downloads the user data without secrets', async () => {
    const token = await h.token('player');
    const res = await h.call('GET', '/users/export', { token });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-disposition'), /attachment; filename="rate-your-court-data-\d{4}-\d{2}-\d{2}\.json"/);
    const data = res.body;
    assert.equal(data.profile.email, 'player@courtguardian.dev');
    for (const k of ['reviews', 'saved_courts', 'suggestions', 'verifications']) assert.ok(Array.isArray(data[k]), k);
    assert.ok(data.reviews.length > 0);
    assert.ok(data.settings && 'privacy' in data.settings && 'notifications' in data.settings);
    assert.equal(data.suggestions.length, 1); // from the approval test above
    const raw = JSON.stringify(data);
    for (const secret of ['password', 'google_id', 'token_version', '"tv"']) assert.ok(!raw.includes(secret), secret);
  });
});

describe('log out of all devices', () => {
  it('revokes older tokens and returns a working one', async () => {
    const a = await h.token('moderator');
    const b = await h.token('moderator');
    const res = await h.call('POST', '/users/logout-all', { token: a });
    assert.equal(res.status, 200);
    assert.equal((await h.call('GET', '/users/profile', { token: a })).status, 401);
    assert.equal((await h.call('GET', '/users/profile', { token: b })).status, 401);
    assert.equal((await h.call('GET', '/users/profile', { token: res.body.token })).status, 200);
  });
});

describe('profile has_password', () => {
  it('is true for password accounts and false for Google-only ones, and never sends the hash', async () => {
    const reg = await h.call('POST', '/auth/register', { body: { username: 'haspw', email: 'haspw@example.com', password: 'Register123' } });
    assert.equal(reg.status, 201, JSON.stringify(reg.body));
    const withPw = await h.call('GET', '/users/profile', { token: reg.body.token });
    assert.equal(withPw.body.user.has_password, true);
    assert.equal(withPw.body.user.password, undefined);

    await h.pool.query("UPDATE users SET password = NULL, google_id = 'g-haspw' WHERE id = $1", [reg.body.user.id]);
    const googleOnly = await h.call('GET', '/users/profile', { token: reg.body.token });
    assert.equal(googleOnly.status, 200);
    assert.equal(googleOnly.body.user.has_password, false);
    assert.ok(!JSON.stringify(googleOnly.body).includes('$2'), 'no bcrypt hash');
  });
});
