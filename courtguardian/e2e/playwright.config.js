const { defineConfig, devices } = require('@playwright/test');
const { CLIENT } = require('./env');

// Uses the installed Google Chrome (channel: 'chrome'); no Playwright browser download.
module.exports = defineConfig({
  testDir: './specs',
  globalSetup: require.resolve('./global-setup'),
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 4,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: CLIENT,
    channel: 'chrome',
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
    // 390px wide phone viewport, still in Chrome.
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, channel: 'chrome' } },
  ],
});
