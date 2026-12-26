import { defineConfig } from '@playwright/test';

/* Tests run against the built site (npm run build, then vite preview) at phone size, in light and dark.
   CHROME_PATH can point at an installed Chrome; in CI Playwright's own Chromium is used. */
const exe = process.env.CHROME_PATH;
/* The creature goes by the local hour (curled up at night), so the tests run in a time zone where it is early afternoon.
   Etc/GMT names run backwards: Etc/GMT-3 is three hours ahead of UTC. Workers inherit it. */
process.env.E2E_TZ ||= (h => 'Etc/GMT' + (h > 0 ? '-' + h : '+' + -h))(13 - new Date().getUTCHours());
process.env.TZ = process.env.E2E_TZ;
const common = {
  viewport: { width: 390, height: 844 },
  serviceWorkers: 'block',
  timezoneId: process.env.E2E_TZ,
  launchOptions: { args: ['--no-sandbox'], ...(exe ? { executablePath: exe } : {}) },
};
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.js',
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  // The reference screenshots live in tests/reference, named like ar_front_light.png.
  snapshotPathTemplate: 'tests/reference/{arg}{ext}',
  use: { baseURL: 'http://localhost:4173/staunchcards/', reducedMotion: 'reduce', ...common },
  projects: [
    { name: 'light', use: { colorScheme: 'light' } },
    { name: 'dark', use: { colorScheme: 'dark' } },
  ],
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4173/staunchcards/',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
