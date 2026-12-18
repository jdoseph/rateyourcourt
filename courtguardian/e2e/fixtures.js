// Shared test fixture: fails a test on any console.error or uncaught page error, answers third-party requests locally,
// and gives each test its own client IP so the server's per-IP rate limits never couple tests together.
const base = require('@playwright/test');
const zlib = require('zlib');
const { API } = require('./env');

const { expect } = base;

const LOGINS = {
  admin: { email: 'admin@courtguardian.dev', password: 'AdminPass123', username: 'admin' },
  moderator: { email: 'moderator@courtguardian.dev', password: 'ModPass123', username: 'moderator' },
  player: { email: 'player@courtguardian.dev', password: 'PlayerPass123', username: 'player' },
};

const COURT = {
  centralPark: '00000000-0000-4000-9000-000000000001', // NY Tennis, reviews by player and moderator
  pier2: '00000000-0000-4000-9000-000000000002',
  goldenGate: '00000000-0000-4000-9000-000000000004',
  zilker: '00000000-0000-4000-9000-000000000009',
  piedmont: '00000000-0000-4000-9000-000000000011',
  chastain: '00000000-0000-4000-9000-000000000012',
};

const randomIp = () => `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 254) + 1).join('.')}`;
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// Node-side API call (setup shortcuts only; every flow under test is clicked in the browser).
async function api(method, path, { token, body, ip = randomIp() } = {}) {
  const headers = { 'X-Forwarded-For': ip };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${API}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = (res.headers.get('content-type') || '').includes('json') ? await res.json() : null;
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(data)}`);
  return data;
}

const apiLogin = async (who) => (await api('POST', '/auth/login', { body: { email: LOGINS[who].email, password: LOGINS[who].password } })).token;

// A fresh user, so tests that change passwords or log out everywhere never affect each other.
async function newUser(prefix = 'u') {
  const username = `${prefix}_${uid()}`.slice(0, 40);
  const user = { username, email: `${username}@example.test`, password: 'E2ePass123' };
  const { token } = await api('POST', '/auth/register', { body: user });
  return { ...user, token };
}

// A review with one photo by a fresh user, made through the API (the subject here is the report, not the upload).
async function reviewWithPhoto(courtId) {
  const author = await newUser('pho');
  const review = await api('POST', `/courts/${courtId}/reviews`, { token: author.token, body: { rating: 3, comment: `Photo review ${uid()}` } });
  const form = new FormData();
  form.append('photos', new Blob([png(80, 60, [200, 60, 60])], { type: 'image/png' }), 'net.png');
  const res = await fetch(`${API}/courts/${courtId}/reviews/${review.id}/photos`, {
    method: 'POST', headers: { Authorization: `Bearer ${author.token}`, 'X-Forwarded-For': '10.9.9.9' }, body: form,
  });
  if (!res.ok) throw new Error(`photo upload -> ${res.status} ${await res.text()}`);
  const [photo] = (await res.json()).photos;
  return { author, review, photo };
}

// Solid-colour PNG, built in memory.
function png(width = 64, height = 48, [r, g, b] = [40, 140, 90]) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array(width).fill([r, g, b]).flat())]);
  const raw = Buffer.concat(Array(height).fill(row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const BLANK_TILE = png(1, 1, [200, 200, 200]);

// Collects console.error / pageerror and gives the page its own client IP.
async function instrument(page, allowedErrors) {
  const errors = [];
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (!allowedErrors.some((re) => re.test(text))) errors.push(`console.error: ${text} (${msg.location().url})`);
  });
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.stack || err.message}`));
  const ip = randomIp();
  await page.route(`${API}/**`, (route) => route.continue({ headers: { ...route.request().headers(), 'x-forwarded-for': ip } }));
  // Hermetic: third-party hosts (fonts, icon CSS, map tiles) can stall the load event, so answer them locally.
  await page.route(/^https?:\/\/(?!localhost[:/])/, (route) => {
    const url = route.request().url();
    if (/tile\.openstreetmap\.org/.test(url)) return route.fulfill({ contentType: 'image/png', body: BLANK_TILE });
    return route.fulfill({ contentType: /css/.test(url) ? 'text/css' : 'text/plain', body: '' });
  });
  return errors;
}

const test = base.test.extend({
  // Patterns for console errors a test provokes on purpose (e.g. a revoked token's 401).
  allowedErrors: async ({}, use) => { await use([]); },

  page: async ({ page, allowedErrors }, use, testInfo) => {
    const errors = await instrument(page, allowedErrors);
    await use(page);
    expect(errors, `browser errors in "${testInfo.title}"`).toEqual([]);
  },

  // A second, separate browser session (another device or another user) with the same checks as `page`.
  otherPage: async ({ browser, allowedErrors }, use, testInfo) => {
    const mobile = testInfo.project.name === 'mobile';
    const context = await browser.newContext({
      ...(mobile && { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }),
    });
    const page = await context.newPage();
    const errors = await instrument(page, allowedErrors);
    await use(page);
    await context.close();
    expect(errors, `browser errors (second session) in "${testInfo.title}"`).toEqual([]);
  },

  isMobile: async ({}, use, testInfo) => { await use(testInfo.project.name === 'mobile'); },
});

// Nav controls differ by width: desktop shows Log in / Sign up / theme; mobile puts them in the Menu dropdown.
async function openAuth(page, isMobile, mode = 'login') {
  const label = mode === 'login' ? 'Log in' : 'Sign up';
  if (isMobile) {
    const nav = page.getByRole('navigation', { name: 'Main' });
    await nav.getByRole('button', { name: 'Menu' }).click();
    await nav.getByRole('button', { name: label, exact: true }).click();
  } else {
    await page.getByRole('banner').getByRole('button', { name: label, exact: true }).click();
  }
  const dialog = page.getByRole('dialog', { name: mode === 'login' ? 'Log in' : 'Create account' });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function loginViaModal(page, isMobile, { email, password, username }) {
  const dialog = await openAuth(page, isMobile, 'login');
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Password').fill(password);
  await dialog.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(accountMenu(page, username)).toBeVisible();
}

const accountMenu = (page, username) => page.getByRole('button', { name: `Account menu for ${username}` });

async function logoutViaMenu(page, username) {
  await accountMenu(page, username).click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Log out', exact: true }).click();
  await expect(accountMenu(page, username)).toBeHidden();
}

// Starts the browser session with a token from the API (for tests whose subject is not the login form).
async function useToken(page, token, path = '/') {
  await page.goto('/');
  await page.evaluate((t) => localStorage.setItem('token', t), token);
  await page.goto(path);
}

module.exports = {
  test, expect, api, apiLogin, newUser, reviewWithPhoto, png, uid, LOGINS, COURT, API, openAuth, loginViaModal, logoutViaMenu, accountMenu, useToken,
};
