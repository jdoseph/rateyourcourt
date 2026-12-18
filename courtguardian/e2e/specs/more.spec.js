// Flows beyond the core list: ratings tab, data corrections, privacy, account deletion, mobile layout.
const {
  test, expect, api, newUser, uid, png, COURT, LOGINS, useToken, accountMenu, loginViaModal, openAuth,
} = require('../fixtures');

const HUDSON = '00000000-0000-4000-9000-000000000003';
const DOLORES = '00000000-0000-4000-9000-000000000005';

test('edit and delete a review from the Ratings tab', async ({ page }) => {
  const user = await newUser('rat');
  const comment = `Ratings tab review ${uid()}`;
  await api('POST', `/courts/${COURT.pier2}/reviews`, { token: user.token, body: { rating: 2, comment } });
  await useToken(page, user.token, '/profile?section=ratings');
  const item = page.getByRole('listitem').filter({ hasText: comment });
  await expect(item.getByRole('link', { name: 'Pier 2 Courts' })).toBeVisible();

  await item.getByRole('button', { name: 'Edit' }).click();
  const dialog = page.getByRole('dialog');
  const edited = `Edited in profile ${uid()}`;
  await dialog.getByRole('textbox').fill(edited);
  await dialog.getByRole('button', { name: 'Save review' }).click();
  await expect(page.getByText('Review updated.', { exact: true })).toBeVisible();
  const editedItem = page.getByRole('listitem').filter({ hasText: edited });
  await expect(editedItem).toBeVisible();

  // The court page shows the edit.
  await editedItem.getByRole('link', { name: 'Pier 2 Courts' }).click();
  await expect(page.getByRole('region', { name: /^Reviews/ }).getByText(edited)).toBeVisible();
  await page.goBack();

  await editedItem.getByRole('button', { name: /Delete/ }).click();
  await page.getByRole('dialog', { name: 'Delete review' }).getByRole('button', { name: /Delete/ }).click();
  await expect(page.getByText('Review deleted.', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No ratings yet' })).toBeVisible();
});

test('add a missing court detail, moderator approves it, the court shows it', async ({ page, otherPage: mod, isMobile }) => {
  const courtId = isMobile ? DOLORES : HUDSON; // one court per project, so the runs never race on the same field
  const user = await newUser('fix');
  await useToken(page, user.token, `/courts/${courtId}`);
  const section = page.locator('#verify');
  await section.getByRole('button', { name: 'Add details' }).click();
  await section.getByLabel('Field to verify').selectOption({ label: 'Website (missing)' });
  const url = `https://courts-${uid()}.example.com`;
  await section.getByLabel('Value to add').fill(url);
  await section.getByLabel('Notes (optional)').fill('From the park sign');
  await section.getByRole('button', { name: 'Submit' }).click();
  await expect(page.getByText('Thanks! Your verification was sent for review.')).toBeVisible();

  await mod.goto('/');
  await loginViaModal(mod, isMobile, LOGINS.moderator);
  await accountMenu(mod, 'moderator').click();
  await mod.getByRole('link', { name: 'Admin panel' }).click();
  await mod.getByRole('tab', { name: /Verify data/ }).click();
  const row = mod.getByRole('listitem').filter({ hasText: url });
  await expect(row).toContainText(`by ${user.username}`);
  await row.getByRole('button', { name: 'Approve & update' }).click();
  await expect(mod.getByText(/^Website updated for /)).toBeVisible();
  await expect(row).toHaveCount(0);

  await page.reload();
  await expect(page.locator('.court-specs').getByRole('link', { name: new URL(url).hostname })).toBeVisible();
});

test('privacy: hidden name on reviews and a private public profile', async ({ page, otherPage }) => {
  const user = await newUser('priv');
  const comment = `Private reviewer ${uid()}`;
  await api('POST', `/courts/${COURT.pier2}/reviews`, { token: user.token, body: { rating: 4, comment } });
  await useToken(page, user.token, '/profile?section=settings');
  const box = page.getByLabel('Show my avatar and name on my reviews and photos');
  await expect(box).toBeChecked();
  await box.uncheck();
  await page.getByRole('region', { name: 'Privacy' }).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Privacy settings saved.')).toBeVisible();
  await page.reload();
  await expect(box).not.toBeChecked();

  // Others see "Anonymous" and no profile link; the public profile hides reviews.
  await otherPage.goto(`/courts/${COURT.pier2}`);
  const item = otherPage.getByRole('region', { name: /^Reviews/ }).getByRole('listitem').filter({ hasText: comment });
  await expect(item.getByText('Anonymous')).toBeVisible();
  await expect(item.getByRole('link', { name: user.username })).toHaveCount(0);
  await otherPage.goto(`/players/${user.username}`);
  await expect(otherPage.getByText('This player keeps reviews private.')).toBeVisible();

  // The author still sees their own name, and the review modal says it posts anonymously.
  await page.goto(`/courts/${COURT.pier2}`);
  const own = page.getByRole('region', { name: /^Reviews/ }).getByRole('listitem').filter({ hasText: comment });
  await expect(own.getByText('You', { exact: true })).toBeVisible();
  await own.getByRole('button', { name: 'Edit your review' }).click();
  await expect(page.getByRole('dialog', { name: 'Edit your review' }).getByText(/Posting anonymously/)).toBeVisible();
});

test.describe('account deletion', () => {
  test.use({ allowedErrors: [/status of 401/] }); // the deleted account's login attempt

  test('delete account logs out and the login stops working', async ({ page, isMobile }) => {
    const user = await newUser('del');
    await useToken(page, user.token, '/profile?section=settings');
    await page.getByRole('region', { name: 'Delete account' }).getByRole('button', { name: 'Delete account' }).click();
    await page.getByRole('dialog', { name: 'Delete account' }).getByRole('button', { name: 'Delete account' }).click();
    await expect(page.getByText('Your account was deleted.')).toBeVisible();
    await expect(accountMenu(page, user.username)).toBeHidden();
    await expect(page).toHaveURL(/\/$/);

    const dialog = await openAuth(page, isMobile, 'login');
    await dialog.getByLabel('Email').fill(user.email);
    await dialog.getByLabel('Password').fill(user.password);
    await dialog.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(dialog.getByRole('alert')).toHaveText('Invalid credentials');
  });
});

test('"Add photos" on the court page opens the review form', async ({ page }) => {
  const user = await newUser('add');
  await useToken(page, user.token, `/courts/${COURT.piedmont}`);
  await page.getByRole('region', { name: /^Photos/ }).getByRole('button', { name: 'Add photos' }).click();
  const dialog = page.getByRole('dialog', { name: 'Write a review' });
  await expect(dialog).toBeVisible();
  // Rejected file type is explained, not silently dropped.
  await dialog.locator('input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') });
  await expect(dialog.getByRole('alert')).toContainText('notes.txt');
  await dialog.locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png() });
  await expect(dialog.getByText('1 of 3 selected')).toBeVisible();
  await dialog.getByRole('button', { name: 'Remove selected photo 1' }).click();
  await expect(dialog.getByText('1 of 3 selected')).toBeHidden();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
});

test('near me uses the browser location', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 37.7699, longitude: -122.459 });
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Quick searches' }).getByRole('button', { name: 'Near me' }).click();
  await expect(page).toHaveURL(/lat=37\.76990&lng=-122\.45900/);
  await expect(page.getByText(/near you, by distance/)).toBeVisible();
  const first = page.locator('main ul.ryc-list > li').first();
  await expect(first).toContainText('Golden Gate Park Tennis Center');
  await expect(first).toContainText('mi away');
  await page.getByRole('button', { name: 'Remove filter Near you' }).click();
  await expect(page).not.toHaveURL(/lat=/);
});

test('state code search matches whole words only', async ({ page }) => {
  await page.goto('/search?q=GA');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/\d+ courts?/);
  const rows = page.locator('main ul.ryc-list > li');
  await expect(rows.first()).toBeVisible();
  for (const row of await rows.all()) await expect(row).toContainText(/\bGA\b/);
});

test('no horizontal scroll at this width', async ({ page }) => {
  const user = await newUser('wide');
  for (const path of ['/', '/search?show=all', '/search?show=all&view=map', `/courts/${COURT.centralPark}`, '/players/player', '/about']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
    expect(scroll, `${path} overflows`).toBeLessThanOrEqual(width);
  }
  await useToken(page, user.token, '/profile');
  for (const section of ['profile', 'saved', 'ratings', 'suggestions', 'settings']) {
    await page.goto(`/profile?section=${section}`);
    await page.waitForLoadState('networkidle');
    const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
    expect(scroll, `profile ${section} overflows`).toBeLessThanOrEqual(width);
  }
  const admin = (await api('POST', '/auth/login', { body: { email: LOGINS.admin.email, password: LOGINS.admin.password } })).token;
  await useToken(page, admin, '/profile?section=admin');
  for (const tab of ['Discovery', 'Suggestions', 'Verify data', 'Photos', 'Courts', 'Jobs', 'Statistics']) {
    await page.getByRole('tab', { name: new RegExp(`^${tab}`) }).click();
    await page.waitForLoadState('networkidle');
    const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
    expect(scroll, `admin ${tab} overflows`).toBeLessThanOrEqual(width);
  }
});
