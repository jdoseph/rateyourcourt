const { test, expect, COURT, openAuth } = require('../fixtures');

test('home lists, search with sport tab and query, map, court page', async ({ page }) => {
  await page.goto('/');
  const topRated = page.getByRole('region', { name: 'Top rated' });
  await expect(topRated.getByRole('listitem').first()).toBeVisible();
  await expect(page.getByRole('region', { name: 'Most reviewed' }).getByRole('listitem').first()).toBeVisible();
  // Ranked: ratings and review counts never go up down the list.
  const labels = async (region) => page.getByRole('region', { name: region }).getByRole('img', { name: /^Rated|^No reviews/ }).evaluateAll(
    (els) => els.map((el) => el.getAttribute('aria-label')),
  );
  const ratings = (await labels('Top rated')).map((l) => Number(l.match(/Rated ([\d.]+)/)?.[1] || 0));
  expect(ratings).toEqual([...ratings].sort((a, b) => b - a));
  const counts = (await labels('Most reviewed')).map((l) => Number(l.match(/from (\d+)/)?.[1] || 0));
  expect(counts).toEqual([...counts].sort((a, b) => b - a));
  expect(counts[0]).toBeGreaterThan(0);

  // Hero search: query only, then narrow with the sport tab on the results page.
  const search = page.getByRole('search', { name: 'Search courts' }).first();
  await search.getByLabel('Court name or state').fill('Park');
  await search.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/\/search\?q=Park/);
  const heading = page.getByRole('heading', { level: 1 });
  await expect(heading).toHaveText(/\d+ courts?/);
  const results = page.locator('main ul.ryc-list > li');
  await expect(results.first()).toBeVisible();
  for (const row of await results.all()) await expect(row).toContainText(/Park/i); // name or address

  const sportTabs = page.getByRole('group', { name: 'Filter by sport' });
  await sportTabs.getByRole('button', { name: /^Tennis/ }).click();
  await expect(page).toHaveURL(/sport=Tennis/);
  await expect(sportTabs.getByRole('button', { name: /^Tennis/ })).toHaveAttribute('aria-current', 'true');
  await expect(results.first()).toBeVisible();
  for (const row of await results.all()) await expect(row).toContainText('Tennis');

  // Map view: markers, popup, link to the court.
  await page.getByRole('group', { name: 'Results view' }).getByRole('button', { name: 'Map' }).click();
  await expect(page).toHaveURL(/view=map/);
  const map = page.getByRole('region', { name: /^Map of \d+ courts?/ });
  await expect(map).toBeVisible();
  await expect(map.locator('.court-map__marker').first()).toBeVisible();
  await map.locator('.court-map__marker').first().click({ force: true });
  const popupLink = map.locator('.leaflet-popup-content a');
  await expect(popupLink).toBeVisible();
  const courtName = await popupLink.textContent();
  await popupLink.click();
  await expect(page).toHaveURL(/\/courts\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(courtName);

  // Back to the results keeps the query and the map view.
  await page.getByRole('link', { name: '← Search' }).click();
  await expect(page).toHaveURL(/q=Park.*sport=Tennis|sport=Tennis.*q=Park/);
  await page.getByRole('group', { name: 'Results view' }).getByRole('button', { name: 'List' }).click();
  await expect(page).not.toHaveURL(/view=map/);

  // Court page from the list.
  await results.first().getByRole('link').click();
  await expect(page.getByRole('heading', { level: 2, name: /^Reviews/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Conditions' })).toBeVisible();
});

test('Back from a court restores the loaded results and scroll position', async ({ page }) => {
  await page.goto('/search?show=all');
  const results = page.locator('main ul.ryc-list > li');
  await expect(results.first()).toBeVisible();
  const rows = await results.count();
  const last = results.last();
  await last.scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => window.scrollY);
  expect(y).toBeGreaterThan(0);
  await page.waitForTimeout(100); // let the scroll position be saved

  await last.getByRole('link').first().click();
  await expect(page).toHaveURL(/\/courts\/[0-9a-f-]+$/);
  const refetches = [];
  page.on('request', (req) => { if (/\/courts(\?|\/count)/.test(req.url())) refetches.push(req.url()); });
  await page.goBack();
  await expect(results).toHaveCount(rows);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(y - 5);
  expect(refetches, 'restored from the saved list, not reloaded').toEqual([]);
});

test('hero sport select and quick links', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('search', { name: 'Search courts' }).first();
  await search.getByLabel('Sport').selectOption('Pickleball');
  await search.getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/sport=Pickleball/);
  for (const row of await page.locator('main ul.ryc-list > li').all()) await expect(row).toContainText('Pickleball');

  await page.getByRole('link', { name: 'Rate Your Court' }).click();
  await page.getByRole('navigation', { name: 'Quick searches' }).getByRole('link', { name: 'Basketball' }).click();
  await expect(page).toHaveURL(/sport=Basketball/);
  await expect(page.locator('main ul.ryc-list > li').first()).toContainText('Basketball');

  // Removing the only filter falls back to every court.
  await page.getByRole('link', { name: 'Rate Your Court' }).click();
  await page.getByRole('link', { name: 'See all top rated courts' }).click();
  await expect(page).toHaveURL(/sort=rating/);
  await page.getByRole('button', { name: 'Remove filter Top rated' }).click();
  await expect(page).toHaveURL(/show=all/);
});

test('public profile from a review username', async ({ page }) => {
  await page.goto(`/courts/${COURT.centralPark}`);
  const reviews = page.getByRole('region', { name: /^Reviews/ });
  await reviews.getByRole('link', { name: 'moderator' }).click();
  await expect(page).toHaveURL(/\/players\/moderator$/);
  await expect(page.getByRole('heading', { level: 1, name: 'moderator' })).toBeVisible();
  await expect(page.getByText(/Member since/)).toBeVisible();
  await page.getByRole('link', { name: 'Central Park Tennis Center' }).click();
  await expect(page).toHaveURL(new RegExp(`/courts/${COURT.centralPark}$`));
});

test.describe('not found', () => {
  test.use({ allowedErrors: [/status of 404/] }); // Chrome logs every 404 response

  test('unknown player and unknown court show not-found states', async ({ page }) => {
  await page.goto('/players/nobody_here_e2e');
  await expect(page.getByRole('heading', { level: 1, name: 'Player not found' })).toBeVisible();
  await page.goto('/courts/00000000-0000-4000-9000-0000000000ff');
  await expect(page.getByRole('heading', { level: 1, name: 'Court not found' })).toBeVisible();
  });
});

test('theme toggle persists across reloads', async ({ page, isMobile }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-bs-theme', 'light');
  if (isMobile) {
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: 'Dark theme' }).click();
  } else {
    await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  }
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.goto('/about');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  if (isMobile) {
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.getByRole('button', { name: 'Light theme' }).click();
  } else {
    await page.getByRole('button', { name: 'Switch to light theme' }).click();
  }
  await expect(html).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'light');
});

const luminance = (rgb) => {
  const [r, g, b] = rgb.match(/\d+/g).map(Number);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};

test('dark mode renders dark surfaces with light text', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const path of ['/', '/search?show=all', `/courts/${COURT.centralPark}`, '/about']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    const colors = await page.evaluate(() => {
      const body = getComputedStyle(document.body);
      const h1 = getComputedStyle(document.querySelector('h1'));
      return { bg: body.backgroundColor, fg: h1.color };
    });
    expect(luminance(colors.bg), `${path} background ${colors.bg}`).toBeLessThan(0.25);
    expect(luminance(colors.fg), `${path} heading ${colors.fg}`).toBeGreaterThan(0.6);
  }
  // Dialogs and form fields follow the theme too.
  await page.goto(`/courts/${COURT.centralPark}`);
  await page.getByRole('button', { name: 'Log in to write a review' }).click();
  const dialog = page.getByRole('dialog', { name: 'Log in' });
  await expect(dialog).toBeVisible();
  const modal = await dialog.evaluate((el) => {
    const content = getComputedStyle(el.querySelector('.modal-content'));
    const input = getComputedStyle(el.querySelector('input'));
    return { bg: content.backgroundColor, fg: content.color, input: input.backgroundColor, inputFg: input.color };
  });
  expect(luminance(modal.bg), `modal ${modal.bg}`).toBeLessThan(0.25);
  expect(luminance(modal.fg), `modal text ${modal.fg}`).toBeGreaterThan(0.6);
  expect(luminance(modal.input), `input ${modal.input}`).toBeLessThan(0.3);
  expect(luminance(modal.inputFg), `input text ${modal.inputFg}`).toBeGreaterThan(0.6);
  await page.keyboard.press('Escape');

  // An explicit light choice wins over the OS setting.
  await page.evaluate(() => localStorage.setItem('theme', 'light'));
  await page.reload();
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(luminance(bg)).toBeGreaterThan(0.75);
});

test('keyboard only: search with Enter, auth modal opens and closes with Esc', async ({ page, isMobile }) => {
  await page.goto('/');
  // Tab from the top of the page to the search box.
  const input = page.getByRole('search', { name: 'Search courts' }).first().getByLabel('Court name or state');
  let reached = false;
  for (let i = 0; i < 25 && !reached; i++) {
    await page.keyboard.press('Tab');
    reached = await input.evaluate((el) => el === document.activeElement);
  }
  expect(reached, 'search box reachable with Tab').toBe(true);
  await page.keyboard.type('Zilker');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/q=Zilker/);
  await expect(page.getByRole('link', { name: /Zilker Park Courts/ })).toBeVisible();

  // Open the court with the keyboard.
  await page.getByRole('link', { name: /Zilker Park Courts/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Zilker Park Courts' })).toBeVisible();

  // Auth modal: reach the trigger by Tab, open with Enter, close with Esc, focus returns.
  const trigger = isMobile ? page.getByRole('button', { name: 'Menu' }) : page.getByRole('banner').getByRole('button', { name: 'Log in', exact: true });
  await page.keyboard.press('Shift+Tab'); // leave whatever has focus
  let onTrigger = false;
  await page.locator('body').focus();
  await page.evaluate(() => document.activeElement?.blur());
  for (let i = 0; i < 25 && !onTrigger; i++) {
    await page.keyboard.press('Tab');
    onTrigger = await trigger.evaluate((el) => el === document.activeElement);
  }
  expect(onTrigger, 'auth trigger reachable with Tab').toBe(true);
  await page.keyboard.press('Enter');
  if (isMobile) {
    const item = page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Log in', exact: true });
    await expect(item).toBeVisible();
    await page.keyboard.press('ArrowDown');
    for (let i = 0; i < 6 && !(await item.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('ArrowDown');
    await expect(item).toBeFocused();
    await page.keyboard.press('Enter');
  }
  const dialog = page.getByRole('dialog', { name: 'Log in' });
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.contains(document.activeElement)), 'focus moved into the dialog').toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('no console errors on any page', async ({ page, isMobile }) => {
  for (const path of ['/', '/search', '/search?show=all', '/search?q=GA', '/search?sport=Tennis&view=map', `/courts/${COURT.centralPark}`,
    `/courts/${COURT.pier2}`, '/players/player', '/about', '/profile', '/does-not-exist']) {
    await page.goto(path);
    await expect(page.locator('main h1').first()).toBeVisible();
    await page.waitForLoadState('networkidle');
  }
  await openAuth(page, isMobile, 'register');
});
