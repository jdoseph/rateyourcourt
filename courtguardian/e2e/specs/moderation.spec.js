const {
  test, expect, api, newUser, png, uid, COURT, LOGINS, useToken, loginViaModal, accountMenu,
} = require('../fixtures');
const { API } = require('../env');

const openAdminTab = async (page, username, tab) => {
  await accountMenu(page, username).click();
  await page.getByRole('link', { name: 'Admin panel' }).click();
  await page.getByRole('tab', { name: tab }).click();
  await expect(page.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true');
};

// A review with one photo by a fresh user, made through the API (the subject here is the report, not the upload).
async function reviewWithPhoto(courtId) {
  const author = await newUser('pho');
  const review = await api('POST', `/courts/${courtId}/reviews`, { token: author.token, body: { rating: 3, comment: `Photo review ${uid()}` } });
  const form = new FormData();
  form.append('photos', new Blob([png(80, 60, [200, 60, 60])], { type: 'image/png' }), 'net.png');
  const res = await fetch(`${API}/courts/${courtId}/reviews/${review.id}/photos`, {
    method: 'POST', headers: { Authorization: `Bearer ${author.token}`, 'X-Forwarded-For': '10.9.9.9' }, body: form,
  });
  expect(res.ok, await res.clone().text()).toBe(true);
  return { author, review };
}

test('report a photo, then a moderator approves it in the Photos tab', async ({ page, otherPage: mod, isMobile }) => {
  const { author, review } = await reviewWithPhoto(COURT.goldenGate);
  const reporter = await newUser('rep');
  await useToken(page, reporter.token, `/courts/${COURT.goldenGate}`);

  const item = page.getByRole('region', { name: /^Reviews/ }).getByRole('listitem').filter({ hasText: review.comment });
  await item.getByRole('button', { name: /^Open photo 1 from/ }).click();
  const lightbox = page.getByRole('dialog', { name: /Review photo 1 of 1/ });
  await expect(lightbox.getByRole('img', { name: /Upload 1 of 1/ })).toBeVisible();
  await lightbox.getByRole('button', { name: 'Report' }).click();

  const dialog = page.getByRole('dialog', { name: 'Report photo' });
  const send = dialog.getByRole('button', { name: 'Report' });
  await expect(send).toBeDisabled();
  await dialog.getByLabel('Not this court').check();
  const note = `Shows a parking lot ${uid()}`;
  await dialog.getByLabel('Note (optional)').fill(note);
  await send.click();
  await expect(page.getByText('Thanks. A moderator will look at this photo.')).toBeVisible();
  await expect(dialog).toBeHidden();
  await lightbox.getByRole('button', { name: 'Close photo viewer' }).click();

  // Moderator, in a separate browser session, logs in through the modal.
  await mod.goto('/');
  await loginViaModal(mod, isMobile, LOGINS.moderator);
  await openAdminTab(mod, 'moderator', 'Photos');

  const row = mod.getByRole('listitem').filter({ hasText: note });
  await expect(row).toBeVisible();
  await expect(row).toContainText(`by ${author.username}`);
  await expect(row).toContainText('1 report');
  await expect(row).toContainText('Not this court');
  await expect(row.getByRole('link', { name: 'Golden Gate Park Tennis Center' })).toBeVisible();
  await row.getByRole('button', { name: 'Approve' }).click();
  await expect(mod.getByText('Photo approved.')).toBeVisible();
  await expect(row).toHaveCount(0);

  // Approval clears the report: the queue stays empty for it after a reload.
  await mod.reload();
  await mod.getByRole('tab', { name: 'Photos' }).click();
  await expect(mod.getByRole('heading', { level: 3, name: /^Photos/ })).toBeVisible();
  await expect(mod.getByRole('listitem').filter({ hasText: note })).toHaveCount(0);

  // The photo is still visible to everyone.
  await page.reload();
  await expect(item.getByRole('button', { name: /^Open photo 1 from/ })).toBeVisible();
});

test('suggest a court with coordinates, admin approves it, it shows up in search', async ({ page, otherPage: admin, context, isMobile }) => {
  const user = await newUser('sug');
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 40.8101, longitude: -73.9621 });
  // Reverse geocoding calls Google; the test server has no key, so answer it here.
  await page.route(`${API}/discovery/reverse-geocode`, (route) => route.fulfill({ json: { formatted_address: '500 Riverside Dr, New York, NY 10027' } }));

  await useToken(page, user.token, '/');
  const section = page.getByRole('region', { name: 'Search by location' });
  await section.getByRole('button', { name: 'Search by location' }).click();
  await section.getByRole('group', { name: 'Mode' }).getByRole('button', { name: 'Suggest a court' }).click();

  const name = `E2E Riverside Courts ${uid()}`;
  await section.getByLabel('Court name *').fill(name);
  await section.getByRole('button', { name: 'Use my location' }).click();
  await expect(section.getByText('Location: 40.81010, -73.96210')).toBeVisible();
  await expect(section.getByLabel('Address *')).toHaveValue('500 Riverside Dr, New York, NY 10027');
  await section.getByLabel('Sport').selectOption('Basketball');
  await section.getByLabel('Description (optional)').fill('Two full courts by the river');
  await section.getByRole('button', { name: 'Submit suggestion' }).click();
  await expect(page.getByText('Court suggestion submitted. A moderator will review it soon.')).toBeVisible();
  await expect(section.getByLabel('Court name *')).toHaveValue('');

  // The suggester sees it as pending.
  await accountMenu(page, user.username).click();
  await page.getByRole('link', { name: 'My suggestions' }).click();
  const mine = page.getByRole('listitem').filter({ hasText: name });
  await expect(mine).toContainText('Pending review');

  // Admin approves in a separate session.
  await admin.goto('/');
  await loginViaModal(admin, isMobile, LOGINS.admin);
  await openAdminTab(admin, 'admin', 'Suggestions');
  const row = admin.getByRole('listitem').filter({ hasText: name });
  await expect(row).toContainText('40.81010, -73.96210');
  await expect(row).toContainText(`by ${user.username}`);
  await row.getByRole('button', { name: 'Approve & create court' }).click();
  await expect(admin.getByText(`"${name}" approved and added as a court.`)).toBeVisible();
  await expect(row).toHaveCount(0);

  // The suggester's list shows it approved; search finds the new court.
  await page.reload();
  await expect(mine).toContainText('Approved');
  const search = page.getByRole('search', { name: 'Search courts' });
  await page.getByRole('link', { name: 'Rate Your Court' }).click();
  await search.first().getByLabel('Court name or state').fill(name);
  await search.first().getByRole('button', { name: 'Search' }).click();
  const result = page.getByRole('link', { name: new RegExp(name) });
  await expect(result).toBeVisible();
  await expect(result).toContainText('Basketball');
  await result.click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText('500 Riverside Dr, New York, NY 10027').first()).toBeVisible();
  await expect(page.getByRole('region', { name: `Map showing ${name}` })).toBeVisible();
});
