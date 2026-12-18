const fs = require('fs');
const {
  test, expect, newUser, uid, COURT, openAuth, loginViaModal, logoutViaMenu, accountMenu, useToken,
} = require('../fixtures');

const openSettings = async (page, username) => {
  await accountMenu(page, username).click();
  await page.getByRole('link', { name: 'Account settings' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Password' })).toBeVisible();
};

test.describe('register and log in', () => {
  test.use({ allowedErrors: [/status of 401/] }); // the deliberate wrong password

  test('register in the modal, log out, log back in', async ({ page, isMobile }) => {
  const username = `new_${uid()}`;
  const password = 'Register123';
  await page.goto('/');
  const dialog = await openAuth(page, isMobile, 'register');

  // Client-side validation first.
  await dialog.getByRole('button', { name: 'Create account' }).click();
  await expect(dialog.getByText('Username is required')).toBeVisible();

  await dialog.getByLabel('Username').fill(username);
  await dialog.getByLabel('Email').fill(`${username}@example.test`);
  // A weak password shows the rule error once the field is left, and the checklist tracks each rule.
  await dialog.getByLabel('Password', { exact: true }).fill('weakpass');
  await dialog.getByLabel('Username').focus();
  await expect(dialog.getByText('Password does not meet the rules below')).toBeVisible();
  await dialog.getByLabel('Password', { exact: true }).fill(password);
  await expect(dialog.getByText('Password does not meet the rules below')).toBeHidden();
  await expect(dialog.locator('.auth-rules li[data-met="true"]')).toHaveCount(3);
  await dialog.getByRole('button', { name: 'Show password' }).click();
  await expect(dialog.getByLabel('Password', { exact: true })).toHaveAttribute('type', 'text');
  await dialog.getByRole('button', { name: 'Create account' }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByRole('status').getByText(`Welcome, ${username}`)).toBeVisible();
  await expect(page.getByRole('status').getByText('Your account is ready.')).toBeVisible();
  await expect(accountMenu(page, username)).toBeVisible();

  await logoutViaMenu(page, username);
  if (!isMobile) await expect(page.getByRole('banner').getByRole('button', { name: 'Log in', exact: true })).toBeVisible();

  // Wrong password shows the server's message, then the right one works.
  const login = await openAuth(page, isMobile, 'login');
  await login.getByLabel('Email').fill(`${username}@example.test`);
  await login.getByLabel('Password').fill('WrongPass123');
  await login.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(login.getByRole('alert')).toBeVisible();
  await login.getByRole('button', { name: 'Close' }).click();
  await expect(login).toBeHidden();

  await loginViaModal(page, isMobile, { email: `${username}@example.test`, password, username });
  await expect(page.getByRole('status').getByText(`Welcome back, ${username}`)).toBeVisible();
  // Logging out earlier cleared the sign-up toast, so only one toast is on screen.
  await expect(page.locator('.ryc-toast')).toHaveCount(1);

  // The session survives a reload.
  await page.reload();
  await expect(accountMenu(page, username)).toBeVisible();
  });
});

test.describe('register errors', () => {
  test.use({ allowedErrors: [/status of 409/] });

  test('duplicate username is reported in the modal', async ({ page, isMobile }) => {
    const taken = await newUser('dup');
    await page.goto('/');
    const dialog = await openAuth(page, isMobile, 'register');
    await dialog.getByLabel('Username').fill(taken.username);
    await dialog.getByLabel('Email').fill(`other_${uid()}@example.test`);
    await dialog.getByLabel('Password', { exact: true }).fill('Register123');
    await dialog.getByRole('button', { name: 'Create account' }).click();
    await expect(dialog.getByRole('alert')).toHaveText('Username is already taken');
    await expect(dialog.getByLabel('Username')).toBeFocused();
    await expect(dialog).toBeVisible();
    // Switch to the login form from inside the modal.
    await dialog.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Log in' })).toBeVisible();
  });
});

test('change username', async ({ page }) => {
  const user = await newUser('ren');
  await useToken(page, user.token, '/profile');
  await expect(page.getByRole('heading', { level: 1, name: user.username })).toBeVisible();
  const next = `renamed_${uid()}`;
  await page.getByRole('button', { name: 'Change username' }).click();
  await page.getByLabel('Username').fill(next);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Username updated.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: next })).toBeVisible();
  await expect(accountMenu(page, next)).toBeVisible();

  // Persists on reload and on the public profile.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: next })).toBeVisible();
  await page.getByRole('link', { name: 'View public profile' }).click();
  await expect(page).toHaveURL(new RegExp(`/players/${next}$`));
  await expect(page.getByRole('heading', { level: 1, name: next })).toBeVisible();
});

test.describe('invalid username', () => {
  test.use({ allowedErrors: [/status of 409/] });

  test('taken username shows an inline error', async ({ page }) => {
    const user = await newUser('ren');
    await useToken(page, user.token, '/profile');
    await page.getByRole('button', { name: 'Change username' }).click();
    await page.getByLabel('Username').fill('player');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.locator('#profile-username-error')).toHaveText('Username already taken');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByLabel('Username')).toHaveValue(user.username);
  });
});

test.describe('revoked sessions', () => {
  test.use({ allowedErrors: [/status of 401/] }); // the other device's revoked token

  // The other device, still on the old token, clicks Save on a court page: the 401 logs it out in place.
  async function expectLoggedOutOnNextAction(other, username) {
    await expect(other.getByRole('button', { name: 'Save', exact: true })).toBeVisible();
    await other.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(accountMenu(other, username)).toBeHidden();
    await expect(other.getByRole('button', { name: 'Save', exact: true })).toBeHidden(); // logged-out court page has no Save
    await expect(other.getByRole('button', { name: 'Log in to write a review' })).toBeVisible();
    expect(await other.evaluate(() => localStorage.getItem('token'))).toBeNull();
  }

  test('change password: this tab stays in, the old token is rejected', async ({ page, otherPage, isMobile }) => {
    const user = await newUser('pw');
    await useToken(page, user.token, '/');
    await openSettings(page, user.username);

    // A second device signed in with the same (soon old) token.
    await useToken(otherPage, user.token, `/courts/${COURT.pier2}`);
    await expect(accountMenu(otherPage, user.username)).toBeVisible();

    await page.getByLabel('Current password').fill(user.password);
    await page.getByLabel('New password', { exact: true }).fill('Changed123');
    await page.getByLabel('Confirm new password').fill('Changed123');
    await page.getByRole('button', { name: 'Update password' }).click();
    await expect(page.getByText('Password updated.')).toBeVisible();
    await expect(page.getByLabel('Current password')).toHaveValue('');

    // This tab keeps working on the new token, without a reload and after one.
    await page.getByRole('button', { name: 'Download my data' }).click();
    await expect(accountMenu(page, user.username)).toBeVisible();
    await page.reload();
    await expect(accountMenu(page, user.username)).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('token'))).not.toBe(user.token);

    await expectLoggedOutOnNextAction(otherPage, user.username);

    // The new password logs in.
    await logoutViaMenu(page, user.username);
    await loginViaModal(page, isMobile, { email: user.email, password: 'Changed123', username: user.username });
  });

  test('log out of all devices', async ({ page, otherPage }) => {
    const user = await newUser('all');
    await useToken(page, user.token, '/');
    await useToken(otherPage, user.token, `/courts/${COURT.pier2}`);
    await expect(accountMenu(otherPage, user.username)).toBeVisible();

    await openSettings(page, user.username);
    await page.getByRole('button', { name: 'Log out of all devices' }).click();
    await expect(page.getByText('Logged out of all other devices.')).toBeVisible();

    // This device stays in, before and after a reload.
    await page.getByRole('button', { name: 'Download my data' }).click();
    await expect(accountMenu(page, user.username)).toBeVisible();
    await page.reload();
    await expect(accountMenu(page, user.username)).toBeVisible();

    await expectLoggedOutOnNextAction(otherPage, user.username);
  });
});

test.describe('password errors', () => {
  test.use({ allowedErrors: [/status of 400/] });

  test('wrong current password is refused', async ({ page }) => {
    const user = await newUser('pw');
    await useToken(page, user.token, '/');
    await openSettings(page, user.username);
    await page.getByLabel('Current password').fill('NotMyPass123');
    await page.getByLabel('New password', { exact: true }).fill('Changed123');
    await page.getByLabel('Confirm new password').fill('Changed123');
    await page.getByRole('button', { name: 'Update password' }).click();
    await expect(page.locator('.pf-alert')).toHaveText('Current password is incorrect');
    await page.reload();
    await expect(accountMenu(page, user.username)).toBeVisible(); // still signed in
  });
});

test('download my data', async ({ page }) => {
  const user = await newUser('dl');
  await useToken(page, user.token, '/');
  await openSettings(page, user.username);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download my data' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^rate-your-court-data-\d{4}-\d{2}-\d{2}\.json$/);
  const data = JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  expect(data.profile.username).toBe(user.username);
  expect(data.profile.email).toBe(user.email);
  expect(JSON.stringify(data)).not.toContain('password');
  await expect(page.getByRole('button', { name: 'Download my data' })).toBeEnabled();
});

test('profile tabs all render', async ({ page }) => {
  const user = await newUser('tabs');
  await useToken(page, user.token, '/profile');
  const tabs = page.getByRole('navigation', { name: 'Profile sections' });
  for (const [tab, heading] of [['Saved', 'Saved courts'], ['Ratings', null], ['Suggestions', 'My suggestions'], ['Settings', 'Password'], ['Overview', 'Account']]) {
    await tabs.getByRole('button', { name: tab, exact: true }).click();
    await expect(tabs.getByRole('button', { name: tab, exact: true })).toHaveAttribute('aria-current', 'page');
    if (heading) await expect(page.getByRole('heading', { level: 2, name: heading, exact: true })).toBeVisible();
  }
  await page.getByRole('main').getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(accountMenu(page, user.username)).toBeHidden();
});
