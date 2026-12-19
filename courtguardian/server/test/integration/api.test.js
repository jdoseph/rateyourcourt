// End-to-end API test against a throwaway local database. Run: npm run test:integration
// Creates courtguardian_test (dropped again at the end), migrates, seeds, and calls the real app over HTTP.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

// TEST_DB_NAME lets parallel runs use separate databases; it must start with courtguardian_test.
const TEST_DB = process.env.TEST_DB_NAME || 'courtguardian_test';
if (!/^courtguardian_test\w*$/.test(TEST_DB)) throw new Error('TEST_DB_NAME must start with courtguardian_test');
const BASE_URL = 'postgresql://localhost:5432';
// Must be set before anything requires config/database (the pool reads it once). dotenv never overrides these.
process.env.DATABASE_URL = `${BASE_URL}/${TEST_DB}`;
process.env.JWT_SECRET ||= 'integration-test-secret';
process.env.REDIS_URL = ''; // no job queue
process.env.REDIS_PUBLIC_URL = '';
process.env.SUPABASE_URL = ''; // photos go to server/uploads
process.env.SUPABASE_SERVICE_ROLE_KEY = '';

const { Client } = require('pg');
const sharp = require('sharp');
const pool = require('../../db');
const { migrate, seed } = require('../../db/migrate');
const app = require('../../app');

const UPLOADS = path.join(__dirname, '..', '..', 'uploads');
const COURT = {
  centralPark: '00000000-0000-4000-9000-000000000001', // NY, Tennis, reviews 5 and 4
  hudson: '00000000-0000-4000-9000-000000000003', // NY, unreviewed
  zilker: '00000000-0000-4000-9000-000000000009',
};
const LOGINS = {
  admin: ['admin@courtguardian.dev', 'AdminPass123'],
  moderator: ['moderator@courtguardian.dev', 'ModPass123'],
  player: ['player@courtguardian.dev', 'PlayerPass123'],
};

async function onMaintenanceDb(sql) {
  const client = new Client({ connectionString: `${BASE_URL}/postgres` });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

let server;
let api;
const tokens = {};

before(async () => {
  await onMaintenanceDb(`DROP DATABASE IF EXISTS ${TEST_DB} WITH (FORCE)`);
  await onMaintenanceDb(`CREATE DATABASE ${TEST_DB}`);
  await migrate();
  await seed();
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  api = `http://127.0.0.1:${server.address().port}/api`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
  await onMaintenanceDb(`DROP DATABASE IF EXISTS ${TEST_DB} WITH (FORCE)`);
});

// Returns { status, body, headers }. body is parsed JSON when the response is JSON.
async function call(method, url, { token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${api}${url}`, { method, headers, body: form ?? (body === undefined ? undefined : JSON.stringify(body)) });
  const text = await res.text();
  let parsed = text;
  try { parsed = JSON.parse(text); } catch { /* not JSON */ }
  return { status: res.status, body: parsed, headers: res.headers };
}

const login = async (email, password) => call('POST', '/auth/login', { body: { email, password } });

async function pngForm(name = 'photo.png') {
  const png = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#2c7' } }).png().toBuffer();
  const form = new FormData();
  form.append('photos', new Blob([png], { type: 'image/png' }), name);
  return form;
}

const uploadedFile = (url) => path.join(UPLOADS, url.slice('/uploads/'.length));

describe('auth', () => {
  it('logs in every seed user and sends rate-limit headers', async () => {
    for (const [role, [email, password]] of Object.entries(LOGINS)) {
      const res = await login(email, password);
      assert.equal(res.status, 200, role);
      assert.equal(res.body.user.role, role === 'player' ? 'user' : role);
      assert.ok(res.headers.get('ratelimit'), 'draft-7 RateLimit header');
      assert.ok(res.headers.get('ratelimit-policy'));
      tokens[role] = res.body.token;
    }
  });

  it('rejects a wrong password', async () => {
    const res = await login(LOGINS.player[0], 'WrongPass999');
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'Invalid credentials');
  });

  it('registers a new user and rejects duplicates', async () => {
    const res = await call('POST', '/auth/register', { body: { username: 'newbie', email: 'Newbie@Example.com', password: 'NewbiePass123' } });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, 'newbie@example.com');
    assert.equal(res.body.user.role, 'user');
    tokens.newbie = res.body.token;
    assert.equal(res.body.user.has_password, true);
    assert.equal(res.body.user.password, undefined);

    const dupEmail = await call('POST', '/auth/register', { body: { username: 'other', email: 'newbie@EXAMPLE.com', password: 'NewbiePass123' } });
    assert.equal(dupEmail.status, 409);
    assert.equal(dupEmail.body.error, 'Email address is already registered');
    assert.equal(dupEmail.body.field, 'email');

    const dupName = await call('POST', '/auth/register', { body: { username: 'NEWBIE', email: 'other@example.com', password: 'NewbiePass123' } });
    assert.equal(dupName.status, 409);
    assert.equal(dupName.body.error, 'Username is already taken');
    assert.equal(dupName.body.field, 'username');

    const weak = await call('POST', '/auth/register', { body: { username: 'weakling', email: 'weak@example.com', password: 'short' } });
    assert.equal(weak.status, 400);
    assert.equal(weak.body.field, 'password');
  });
});

describe('profile', () => {
  it('gets and updates the profile', async () => {
    const res = await call('GET', '/users/profile', { token: tokens.newbie });
    assert.equal(res.status, 200);
    assert.equal(res.body.user.username, 'newbie');
    assert.equal(res.body.user.password, undefined);
    assert.equal(res.body.user.has_password, true);

    const put = await call('PUT', '/users/profile', { token: tokens.newbie, body: { username: 'newbie2' } });
    assert.equal(put.status, 200);
    assert.equal(put.body.user.username, 'newbie2');

    const taken = await call('PUT', '/users/profile', { token: tokens.newbie, body: { username: 'Admin' } });
    assert.equal(taken.status, 409);
  });

  it('updates avatar colours and privacy settings', async () => {
    const colors = await call('PUT', '/users/avatar-colors', { token: tokens.newbie, body: { start: '#ff0000', end: '#00ff00' } });
    assert.equal(colors.status, 200);
    assert.deepEqual(colors.body.user.avatar_colors, { start: '#ff0000', end: '#00ff00' });

    const privacy = await call('PUT', '/users/privacy-settings', { token: tokens.newbie, body: { profileVisibility: 'private', showReviews: true } });
    assert.equal(privacy.status, 200);
    assert.equal(privacy.body.user.privacy_settings.profileVisibility, 'private');
  });

  it('changes the password and revokes the old token', async () => {
    const old = tokens.newbie;
    const wrong = await call('PUT', '/users/password', { token: old, body: { currentPassword: 'nope', newPassword: 'Changed456pass' } });
    assert.notEqual(wrong.status, 200);

    const res = await call('PUT', '/users/password', { token: old, body: { currentPassword: 'NewbiePass123', newPassword: 'Changed456pass' } });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
    tokens.newbie = res.body.token;

    assert.equal((await call('GET', '/users/profile', { token: old })).status, 401);
    assert.equal((await call('GET', '/users/profile', { token: tokens.newbie })).status, 200);
    assert.equal((await login('newbie@example.com', 'Changed456pass')).status, 200);
  });
});

describe('courts', () => {
  it('lists courts with stats and sorts them', async () => {
    const res = await call('GET', '/courts?limit=3');
    assert.equal(res.status, 200);
    assert.equal(res.body.length, 3);
    const court = res.body[0];
    for (const key of ['id', 'name', 'latitude', 'longitude', 'sport_types', 'average_rating', 'review_count']) assert.ok(key in court, key);
    assert.equal(typeof court.latitude, 'number');
    assert.ok(Array.isArray(court.sport_types));

    const byName = (await call('GET', '/courts?sort=name&limit=100')).body.map((c) => c.name);
    assert.equal(byName.length, 12);
    assert.deepEqual(byName, [...byName].sort((a, b) => a.localeCompare(b)));

    const byRating = (await call('GET', '/courts?sort=rating&limit=100')).body.map((c) => c.average_rating);
    assert.deepEqual(byRating, [...byRating].sort((a, b) => b - a));

    const byReviews = (await call('GET', '/courts?sort=reviews&limit=100')).body.map((c) => c.review_count);
    assert.deepEqual(byReviews, [...byReviews].sort((a, b) => b - a));

    const page2 = await call('GET', '/courts?sort=name&limit=5&offset=10');
    assert.deepEqual(page2.body.map((c) => c.name), byName.slice(10));
  });

  it('filters by sport and search term, and counts the same', async () => {
    const tennis = await call('GET', '/courts?sport_type=Tennis&limit=100');
    assert.ok(tennis.body.length > 0);
    assert.ok(tennis.body.every((c) => c.sport_types.includes('Tennis')));
    const count = await call('GET', '/courts/count?sport_type=Tennis');
    assert.equal(count.status, 200);
    assert.equal(count.body.total_count, tennis.body.length);
    // Chip counts ignore the sport filter: every sport for the same term.
    assert.equal(count.body.all_count, 12);
    assert.equal(count.body.by_sport.Tennis, tennis.body.length);
    assert.ok(count.body.by_sport.Pickleball > 0);

    const all = await call('GET', '/courts/count');
    assert.equal(all.body.total_count, 12);

    const search = await call('GET', '/courts?searchTerm=zilker');
    assert.deepEqual(search.body.map((c) => c.id), [COURT.zilker]);
    assert.equal((await call('GET', '/courts/count?searchTerm=austin')).body.total_count, 2);
  });

  it('searches near a point, nearest first', async () => {
    const res = await call('GET', '/courts/search?latitude=40.78&longitude=-73.96&radius=10000');
    assert.equal(res.status, 200);
    const ids = res.body.courts.map((c) => c.id);
    assert.equal(ids[0], COURT.centralPark);
    assert.ok(ids.includes(COURT.hudson));
    assert.ok(res.body.courts.every((c) => c.distance <= 10000));
    assert.equal(res.body.stats.searchRadius, 10000);

    const sport = await call('GET', '/courts/search?latitude=40.78&longitude=-73.96&radius=20000&sportType=Basketball');
    assert.ok(sport.body.courts.length > 0);
    assert.ok(sport.body.courts.every((c) => c.sport_types.includes('Basketball')));

    assert.equal((await call('GET', '/courts/search?latitude=abc&longitude=1')).status, 400);
  });

  it('pages near-me results by distance with hasMore', async () => {
    const base = '/courts/search?latitude=40.78&longitude=-73.96&radius=20000';
    const all = (await call('GET', base)).body;
    assert.ok(all.courts.length >= 2);
    assert.equal(all.hasMore, false);
    const first = (await call('GET', `${base}&limit=1`)).body;
    assert.deepEqual(first.courts.map((c) => c.id), [all.courts[0].id]);
    assert.equal(first.hasMore, true);
    const second = (await call('GET', `${base}&limit=1&offset=1`)).body;
    assert.deepEqual(second.courts.map((c) => c.id), [all.courts[1].id]);
    const last = (await call('GET', `${base}&limit=1&offset=${all.courts.length - 1}`)).body;
    assert.equal(last.hasMore, false);
  });

  it('returns court detail with rating_breakdown', async () => {
    const res = await call('GET', `/courts/${COURT.centralPark}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.review_count, 2);
    assert.equal(res.body.average_rating, 4.5);
    assert.deepEqual(res.body.rating_breakdown, { 1: 0, 2: 0, 3: 0, 4: 1, 5: 1 });

    const empty = await call('GET', `/courts/${COURT.hudson}`);
    assert.equal(empty.body.review_count, 0);
    assert.equal(empty.body.average_rating, 0);

    assert.equal((await call('GET', '/courts/00000000-0000-4000-9000-0000000000ff')).status, 404);
    assert.equal((await call('GET', '/courts/not-a-uuid')).status, 404);
  });
});

describe('reviews', () => {
  let reviewId;

  it('creates one review per user per court', async () => {
    const res = await call('POST', `/courts/${COURT.centralPark}/reviews`, { token: tokens.newbie, body: { rating: 2, comment: 'Crowded.' } });
    assert.equal(res.status, 201);
    reviewId = res.body.id;

    const again = await call('POST', `/courts/${COURT.centralPark}/reviews`, { token: tokens.newbie, body: { rating: 3 } });
    assert.equal(again.status, 409);

    assert.equal((await call('POST', `/courts/${COURT.centralPark}/reviews`, { token: tokens.newbie, body: { rating: 6 } })).status, 400);
    assert.equal((await call('POST', `/courts/${COURT.centralPark}/reviews`, { body: { rating: 3 } })).status, 401);

    const court = await call('GET', `/courts/${COURT.centralPark}`);
    assert.equal(court.body.review_count, 3);
    assert.equal(court.body.rating_breakdown['2'], 1);
  });

  it('lists reviews with sort and is_own_review', async () => {
    const highest = await call('GET', `/courts/${COURT.centralPark}/reviews?sort=highest`, { token: tokens.newbie });
    assert.equal(highest.status, 200);
    assert.deepEqual(highest.body.map((r) => r.rating), [5, 4, 2]);
    assert.equal(highest.body.find((r) => r.id === reviewId).is_own_review, true);

    const lowest = await call('GET', `/courts/${COURT.centralPark}/reviews?sort=lowest`);
    assert.deepEqual(lowest.body.map((r) => r.rating), [2, 4, 5]);
    assert.ok(lowest.body.every((r) => r.is_own_review === false));
  });

  it('updates a review (author only)', async () => {
    const res = await call('PUT', `/courts/${COURT.centralPark}/reviews/${reviewId}`, { token: tokens.newbie, body: { rating: 3, comment: 'Better on weekdays.' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.rating, 3);

    const other = await call('PUT', `/courts/${COURT.centralPark}/reviews/${reviewId}`, { token: tokens.player, body: { rating: 1 } });
    assert.equal(other.status, 404);

    const mine = await call('GET', '/users/reviews', { token: tokens.newbie });
    assert.equal(mine.status, 200);
    assert.deepEqual(mine.body.reviews.map((r) => r.id), [reviewId]);

    const viaProfile = await call('PUT', `/users/reviews/${reviewId}`, { token: tokens.newbie, body: { rating: 4, comment: 'Edited from profile.' } });
    assert.equal(viaProfile.status, 200);
    assert.equal(viaProfile.body.review.rating, 4);
  });

  it('uploads and deletes a review photo on local disk', async () => {
    const up = await call('POST', `/courts/${COURT.centralPark}/reviews/${reviewId}/photos`, { token: tokens.newbie, form: await pngForm() });
    assert.equal(up.status, 200, JSON.stringify(up.body));
    const photo = up.body.photos[0];
    assert.match(photo.file_path, /^\/uploads\/review-photos\/review-.+\.webp$/);
    assert.ok(fs.existsSync(uploadedFile(photo.file_path)));

    const listed = await call('GET', `/courts/${COURT.centralPark}/reviews`);
    assert.equal(listed.body.find((r) => r.id === reviewId).photos.length, 1);

    const del = await call('DELETE', `/courts/${COURT.centralPark}/reviews/${reviewId}/photos/${photo.id}`, { token: tokens.newbie });
    assert.equal(del.status, 200);
    assert.ok(!fs.existsSync(uploadedFile(photo.file_path)));
    assert.ok(!fs.existsSync(uploadedFile(photo.thumbnail_path)));
  });

  it('deletes a review', async () => {
    const res = await call('DELETE', `/courts/${COURT.centralPark}/reviews/${reviewId}`, { token: tokens.newbie });
    assert.equal(res.status, 200);
    assert.equal((await call('GET', `/courts/${COURT.centralPark}`)).body.review_count, 2);

    // Re-create, then delete through the profile route the client uses.
    const again = await call('POST', `/courts/${COURT.centralPark}/reviews`, { token: tokens.newbie, body: { rating: 5 } });
    assert.equal(again.status, 201);
    assert.equal((await call('DELETE', `/users/reviews/${again.body.id}`, { token: tokens.newbie })).status, 200);
  });
});

describe('saved courts', () => {
  it('saves, lists, checks and removes a court', async () => {
    const save = await call('POST', `/users/saved-courts/${COURT.zilker}`, { token: tokens.newbie });
    assert.equal(save.status, 201);

    const status = await call('GET', `/users/saved-courts/${COURT.zilker}/status`, { token: tokens.newbie });
    assert.equal(status.body.isSaved, true);

    const list = await call('GET', '/users/saved-courts', { token: tokens.newbie });
    assert.equal(list.status, 200);
    assert.deepEqual(list.body.savedCourts.map((c) => c.id), [COURT.zilker]);
    assert.ok('average_rating' in list.body.savedCourts[0]);

    assert.equal((await call('DELETE', `/users/saved-courts/${COURT.zilker}`, { token: tokens.newbie })).status, 200);
    assert.equal((await call('GET', `/users/saved-courts/${COURT.zilker}/status`, { token: tokens.newbie })).body.isSaved, false);
    assert.equal((await call('DELETE', `/users/saved-courts/${COURT.zilker}`, { token: tokens.newbie })).status, 404);
  });
});

describe('court photos', () => {
  it('uploads to local disk, lists, serves and deletes', async () => {
    const up = await call('POST', `/courts/${COURT.hudson}/photos`, { token: tokens.player, form: await pngForm() });
    assert.equal(up.status, 200, JSON.stringify(up.body));
    const photo = up.body.photos[0];
    assert.equal(typeof photo.id, 'number');
    assert.match(photo.file_path, /^\/uploads\/court-photos\/.+\.webp$/);
    assert.match(photo.thumbnail_path, /^\/uploads\/thumbnails\/thumb-.+\.webp$/);

    const served = await fetch(`${api.replace(/\/api$/, '')}${photo.file_path}`);
    assert.equal(served.status, 200);
    await served.arrayBuffer();

    const list = await call('GET', `/courts/${COURT.hudson}/photos`);
    assert.equal(list.status, 200);
    assert.equal(list.body.length, 1);
    assert.equal(list.body[0].photo_url, photo.file_path);
    assert.equal(list.body[0].photo_type, 'court');

    const notMine = await call('DELETE', `/photos/${photo.id}`, { token: tokens.newbie });
    assert.equal(notMine.status, 404);

    const del = await call('DELETE', `/photos/${photo.id}`, { token: tokens.player });
    assert.equal(del.status, 200);
    assert.ok(!fs.existsSync(uploadedFile(photo.file_path)));
    assert.equal((await call('GET', `/courts/${COURT.hudson}/photos`)).body.length, 0);
  });

  it('rejects a non-image upload', async () => {
    const form = new FormData();
    form.append('photos', new Blob(['hello'], { type: 'text/plain' }), 'note.txt');
    const res = await call('POST', `/courts/${COURT.hudson}/photos`, { token: tokens.player, form });
    assert.equal(res.status, 400);
  });
});

describe('verifications', () => {
  let verificationId;

  it('submits a correction', async () => {
    const res = await call('POST', '/verifications/submit', {
      token: tokens.player,
      body: { courtId: COURT.hudson, fieldName: 'surface_type', oldValue: 'Hard Court', newValue: 'Acrylic', verificationType: 'correction', notes: 'Resurfaced in spring' },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    verificationId = res.body.verificationId;

    const dup = await call('POST', '/verifications/submit', {
      token: tokens.player,
      body: { courtId: COURT.hudson, fieldName: 'surface_type', newValue: 'Clay', verificationType: 'correction' },
    });
    assert.equal(dup.status, 400);

    const info = await call('GET', `/verifications/court/${COURT.hudson}`);
    assert.equal(info.status, 200);
    assert.equal(info.body.recentVerifications[0].new_value, 'Acrylic');
    assert.equal(info.body.recentVerifications[0].notes, 'Resurfaced in spring');
  });

  it('lets a moderator approve it, which updates the court', async () => {
    assert.equal((await call('GET', '/verifications/admin/pending', { token: tokens.player })).status, 403);

    const pending = await call('GET', '/verifications/admin/pending', { token: tokens.moderator });
    assert.equal(pending.status, 200);
    const item = pending.body.pendingVerifications.find((v) => v.id === verificationId);
    assert.ok(item);
    assert.equal(item.verification_type, 'correction');

    const res = await call('PATCH', `/verifications/admin/${verificationId}`, { token: tokens.moderator, body: { action: 'approve', adminNotes: 'Checked photos' } });
    assert.equal(res.status, 200, JSON.stringify(res.body));

    const court = await call('GET', `/courts/${COURT.hudson}`);
    assert.equal(court.body.surface_type, 'Acrylic');
    assert.equal(court.body.verification_status, 'verified');
    assert.equal(court.body.verification_count, 1);

    const again = await call('PATCH', `/verifications/admin/${verificationId}`, { token: tokens.moderator, body: { action: 'reject' } });
    assert.equal(again.status, 404);

    const stats = await call('GET', '/verifications/stats');
    assert.equal(stats.status, 200);
    assert.equal(stats.body.approved_count, 1);
  });

  it('approves a sport_types correction', async () => {
    const sub = await call('POST', '/verifications/submit', {
      token: tokens.player,
      body: { courtId: COURT.zilker, fieldName: 'sport_types', newValue: ['Volleyball', 'Pickleball'], verificationType: 'correction' },
    });
    assert.equal(sub.status, 201, JSON.stringify(sub.body));
    const res = await call('PATCH', `/verifications/admin/${sub.body.verificationId}`, { token: tokens.moderator, body: { action: 'approve' } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.deepEqual((await call('GET', `/courts/${COURT.zilker}`)).body.sport_types, ['Volleyball', 'Pickleball']);
  });
});

describe('court suggestions', () => {
  let suggestionId;

  it('submits and lists my suggestions', async () => {
    const res = await call('POST', '/courts/suggest', {
      token: tokens.player,
      body: { name: 'Riverside Pickleball', address: '500 Riverside Dr, New York, NY', sportType: 'Pickleball', latitude: 40.81, longitude: -73.97, description: 'Six new courts' },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    suggestionId = res.body.suggestion.id;

    assert.equal((await call('POST', '/courts/suggest', { token: tokens.player, body: { name: 'x', address: 'y', sportType: 'Curling' } })).status, 400);

    const mine = await call('GET', '/courts/suggestions/my', { token: tokens.player });
    assert.equal(mine.status, 200);
    assert.deepEqual(mine.body.suggestions.map((s) => s.id), [suggestionId]);
    assert.equal(mine.body.suggestions[0].status, 'pending');
  });

  it('lets an admin approve it and creates the court', async () => {
    const list = await call('GET', '/discovery/admin/suggestions?status=pending&limit=100', { token: tokens.admin });
    assert.equal(list.status, 200);
    assert.ok(list.body.suggestions.some((s) => s.id === suggestionId));

    assert.equal((await call('PATCH', '/discovery/admin/suggestions/not-a-uuid', { token: tokens.admin, body: { status: 'approved' } })).status, 400);

    const res = await call('PATCH', `/discovery/admin/suggestions/${suggestionId}`, { token: tokens.admin, body: { status: 'approved', adminNotes: 'Looks good', createCourt: true } });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.suggestion.status, 'approved');
    assert.deepEqual(res.body.court.sport_types, ['Pickleball']);

    const court = await call('GET', `/courts/${res.body.court.id}`);
    assert.equal(court.status, 200);
    assert.equal(court.body.discovery_source, 'user_submission');
    assert.equal((await call('GET', '/courts/count')).body.total_count, 13);

    const mine = await call('GET', '/courts/suggestions/my', { token: tokens.player });
    assert.equal(mine.body.suggestions[0].admin_notes, 'Looks good');
  });
});

describe('admin courts', () => {
  it('creates and deletes a court (admin only)', async () => {
    const body = { name: 'Temp Court', address: '1 Test St', latitude: 30.1, longitude: -97.1, sport_types: ['Tennis'], court_count: 2 };
    assert.equal((await call('POST', '/courts', { token: tokens.player, body })).status, 403);

    const created = await call('POST', '/courts', { token: tokens.admin, body });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = created.body.id;
    await call('POST', `/courts/${id}/reviews`, { token: tokens.player, body: { rating: 4 } });
    await call('POST', `/users/saved-courts/${id}`, { token: tokens.player });

    assert.equal((await call('DELETE', `/courts/${id}`, { token: tokens.player })).status, 403);
    const del = await call('DELETE', `/courts/${id}`, { token: tokens.admin });
    assert.equal(del.status, 200);
    assert.equal(del.body.deletedCourt.id, id);
    assert.equal((await call('GET', `/courts/${id}`)).status, 404);
    assert.equal((await call('DELETE', `/courts/${id}`, { token: tokens.admin })).status, 404);
  });
});

// Google Places and Redis are not configured here, so only the paths that need neither are covered.
describe('admin jobs and geocode without external services', () => {
  it('reports the queue as disabled (admin only)', async () => {
    assert.equal((await call('GET', '/admin/jobs/status', { token: tokens.player })).status, 403);
    const res = await call('GET', '/admin/jobs/status', { token: tokens.admin });
    assert.equal(res.status, 200);
    assert.equal(res.body.queue.enabled, false);
  });

  it('validates geocode input before calling Google', async () => {
    assert.equal((await call('POST', '/discovery/geocode', { body: {} })).status, 400);
    assert.equal((await call('POST', '/discovery/reverse-geocode', { body: { latitude: 'x' } })).status, 400);
  });
});

describe('account', () => {
  it('deletes the account, its photo files, and revokes its token', async () => {
    const review = await call('POST', `/courts/${COURT.zilker}/reviews`, { token: tokens.newbie, body: { rating: 4 } });
    assert.equal(review.status, 201, JSON.stringify(review.body));
    const uploads = [
      await call('POST', `/courts/${COURT.zilker}/reviews/${review.body.id}/photos`, { token: tokens.newbie, form: await pngForm() }),
      await call('POST', `/courts/${COURT.zilker}/photos`, { token: tokens.newbie, form: await pngForm() }),
    ];
    const files = uploads.flatMap((up) => {
      assert.equal(up.status, 200, JSON.stringify(up.body));
      return up.body.photos.flatMap((p) => [p.file_path, p.thumbnail_path]);
    }).map((url) => path.join(UPLOADS, url.replace('/uploads/', '')));
    for (const f of files) assert.ok(fs.existsSync(f), f);

    const res = await call('DELETE', '/users/account', { token: tokens.newbie });
    assert.equal(res.status, 200);
    assert.equal((await call('GET', '/users/profile', { token: tokens.newbie })).status, 401);
    for (const f of files) assert.ok(!fs.existsSync(f), `${f} left behind`);
  });

  it('answers unknown API paths with JSON 404', async () => {
    const res = await call('GET', '/nope');
    assert.equal(res.status, 404);
    assert.equal(res.body.error, 'Not found');
  });
});
