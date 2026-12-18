const {
  test, expect, newUser, png, uid, COURT, useToken, accountMenu,
} = require('../fixtures');

const reviewsSection = (page) => page.getByRole('region', { name: /^Reviews/ });
const reviewWith = (page, text) => reviewsSection(page).getByRole('listitem').filter({ hasText: text });

test('write a review with a photo, edit it, delete it', async ({ page }) => {
  const user = await newUser('rev');
  await useToken(page, user.token, `/courts/${COURT.chastain}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Chastain Park Padel' })).toBeVisible();

  await reviewsSection(page).getByRole('button', { name: /Write (a|the first) review/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Write a review' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('Rating').selectOption({ label: '4 stars: Good' });
  const comment = `Good padel walls ${uid()}`;
  await dialog.getByLabel('Comment').fill(comment);
  await dialog.locator('input[type=file]').setInputFiles({ name: 'court.png', mimeType: 'image/png', buffer: png() });
  await expect(dialog.getByText('1 of 3 selected')).toBeVisible();
  await expect(dialog.getByRole('img', { name: 'Selected upload 1' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Post review' }).click();

  await expect(dialog).toBeHidden();
  await expect(page.getByText('Review posted.', { exact: true })).toBeVisible();
  const item = reviewWith(page, comment);
  await expect(item).toBeVisible();
  await expect(item.getByText('You', { exact: true })).toBeVisible();
  const thumb = item.getByRole('button', { name: /^Open photo 1 from/ });
  await expect(thumb).toBeVisible();
  await expect.poll(() => thumb.locator('img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  const photoUrl = await thumb.locator('img').evaluate((img) => img.src);

  // The photo opens in the lightbox and shows up in the court's Photos section.
  await thumb.click();
  const lightbox = page.getByRole('dialog', { name: /Review photo 1 of 1/ });
  await expect(lightbox).toBeVisible();
  await expect(lightbox.getByRole('button', { name: 'Report' })).toHaveCount(0); // never on your own photo
  await lightbox.getByRole('button', { name: 'Close photo viewer' }).click();
  await expect(lightbox).toBeHidden();
  await expect(page.getByRole('region', { name: /^Photos/ }).getByRole('button', { name: /^Open photo 1 of/ }).first()).toBeVisible();

  // Edit: new rating and comment; the existing photo is listed.
  await item.getByRole('button', { name: 'Edit your review' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit your review' });
  await expect(edit.getByLabel('Comment')).toHaveValue(comment);
  await expect(edit.getByRole('img', { name: 'Your upload 1' })).toBeVisible();
  const edited = `Edited: walls are great ${uid()}`;
  await edit.getByLabel('Comment').fill(edited);
  await edit.getByLabel('Rating').selectOption({ label: '5 stars: Excellent' });
  await edit.getByRole('button', { name: 'Save changes' }).click();
  await expect(edit).toBeHidden();
  await expect(page.getByText('Review updated.', { exact: true })).toBeVisible();
  await expect(reviewWith(page, edited)).toBeVisible();
  await expect(reviewWith(page, comment)).toHaveCount(0);
  await page.reload();
  await expect(reviewWith(page, edited)).toBeVisible();

  // The header button now edits instead of writing a second review.
  await expect(reviewsSection(page).getByRole('button', { name: 'Edit your review' }).first()).toBeVisible();

  // Delete with confirmation.
  await reviewWith(page, edited).getByRole('button', { name: 'Delete your review' }).click();
  const confirm = page.getByRole('dialog', { name: 'Delete review' });
  await confirm.getByRole('button', { name: 'Delete review' }).click();
  await expect(page.getByText('Review deleted.', { exact: true })).toBeVisible();
  await expect(reviewWith(page, edited)).toHaveCount(0);
  await page.reload();
  await expect(reviewsSection(page)).toBeVisible();
  await expect(reviewWith(page, edited)).toHaveCount(0);
  // Deleting the review deletes its photo files too.
  expect((await fetch(photoUrl)).status).toBe(404);
});

test('helpful vote on another review', async ({ page }) => {
  const user = await newUser('vote');
  await useToken(page, user.token, `/courts/${COURT.centralPark}`);
  const item = reviewWith(page, 'Clay courts in great shape');
  const button = item.getByRole('button', { name: /^Helpful/ });
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  const before = Number((await button.textContent()).match(/\d+/)?.[0] || 0);

  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await expect(button).toHaveText(`Helpful · ${before + 1}`);
  await page.reload();
  await expect(button).toHaveAttribute('aria-pressed', 'true');

  // "Most helpful" sort keeps the vote state.
  await reviewsSection(page).getByRole('button', { name: 'Most helpful' }).click();
  await expect(reviewsSection(page).getByRole('button', { name: 'Most helpful' })).toHaveAttribute('aria-pressed', 'true');
  await expect(button).toHaveAttribute('aria-pressed', 'true');

  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(button).toHaveText(before ? `Helpful · ${before}` : 'Helpful');
});

test('logged out: helpful and write review open the login modal', async ({ page }) => {
  await page.goto(`/courts/${COURT.centralPark}`);
  await reviewWith(page, 'Clay courts in great shape').getByRole('button', { name: /^Helpful/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Log in' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await reviewsSection(page).getByRole('button', { name: 'Log in to write a review' }).click();
  await expect(dialog).toBeVisible();
});

test('post a condition report', async ({ page }) => {
  const user = await newUser('cond');
  await useToken(page, user.token, `/courts/${COURT.piedmont}`);
  const section = page.getByRole('region', { name: 'Conditions' });
  const form = section.getByRole('form', { name: 'Report conditions' });
  const report = form.getByRole('button', { name: 'Report' });
  await expect(report).toBeDisabled();

  // Busy and Quiet cannot both be picked.
  await form.getByRole('button', { name: 'Busy' }).click();
  await form.getByRole('button', { name: 'Quiet' }).click();
  await expect(form.getByRole('button', { name: 'Busy' })).toHaveAttribute('aria-pressed', 'false');
  await form.getByRole('button', { name: 'Busy' }).click();
  await expect(form.getByRole('button', { name: 'Quiet' })).toHaveAttribute('aria-pressed', 'false');
  await form.getByRole('button', { name: 'Nets down' }).click();
  const note = `Court 3 net torn ${uid()}`;
  await form.getByLabel('Note (optional)').fill(note);
  await report.click();

  await expect(page.getByText('Thanks. Your report is up for 6 hours.')).toBeVisible();
  const row = section.getByRole('listitem').filter({ hasText: note });
  await expect(row).toContainText('Busy · nets down');
  await expect(row).toContainText(user.username);
  await expect(form.getByRole('button', { name: 'Busy' })).toHaveAttribute('aria-pressed', 'false');
  await expect(form.getByLabel('Note (optional)')).toHaveValue('');
  await page.reload();
  await expect(section.getByRole('listitem').filter({ hasText: note })).toBeVisible();
});

test('save a court, add a note, see it on the Saved tab', async ({ page }) => {
  const user = await newUser('save');
  await useToken(page, user.token, `/courts/${COURT.zilker}`);
  const save = page.getByRole('button', { name: 'Save', exact: true });
  await expect(save).toHaveAttribute('aria-pressed', 'false');
  await save.click();
  await expect(page.getByText('Court saved to your profile.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toHaveAttribute('aria-pressed', 'true');

  await accountMenu(page, user.username).click();
  await page.getByRole('link', { name: 'Saved courts' }).click();
  await expect(page).toHaveURL(/section=saved/);
  const item = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Zilker Park Courts' }) });
  await expect(item).toBeVisible();

  await item.getByRole('button', { name: 'Add note for Zilker Park Courts' }).click();
  const note = `Gate code 4321 ${uid()}`;
  await item.getByLabel('Note for Zilker Park Courts').fill(note);
  await item.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(item.getByText(note)).toBeVisible();
  await expect(item.getByRole('button', { name: 'Edit note for Zilker Park Courts' })).toBeVisible();

  // Survives a reload and a tab switch.
  await page.reload();
  await expect(item.getByText(note)).toBeVisible();
  const tabs = page.getByRole('navigation', { name: 'Profile sections' });
  await tabs.getByRole('button', { name: 'Overview' }).click();
  await tabs.getByRole('button', { name: 'Saved' }).click();
  await expect(item.getByText(note)).toBeVisible();

  // The court link goes back to the court; then remove it from the list.
  await item.getByRole('link', { name: 'Zilker Park Courts' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Zilker Park Courts' })).toBeVisible();
  await page.goBack();
  await item.getByRole('button', { name: 'Remove Zilker Park Courts' }).click();
  await page.getByRole('dialog', { name: 'Remove saved court' }).getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('Removed "Zilker Park Courts" from saved courts.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No saved courts yet' })).toBeVisible();
});
