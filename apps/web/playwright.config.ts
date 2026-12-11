import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3000';
const apiURL = new URL(process.env.PLAYWRIGHT_API_URL ?? 'http://127.0.0.1:3001/api/v1');
const webPort = new URL(baseURL).port || '3000';
const apiPort = apiURL.port || '3001';
const skipWebServer = process.env.PLAYWRIGHT_SKIP_WEBSERVER === '1';

/**
 * The browser resolves only loopback hosts, so no journey reaches a map tile server, image CDN,
 * routing service or payment gateway. Payments use the SANDBOX adapter; the planner runs in fixture
 * mode (set below for the API this config starts).
 */
const OFFLINE_EXCEPT_LOOPBACK =
  '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1';

/** The WP-30 journeys (docs/testing.md section 2) run at both widths; older specs at desktop. */
const JOURNEYS = /journeys\/.*\.spec\.ts$/;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // Journeys drive up to four browser contexts each against one API and one web server.
  workers: isCI ? 1 : 2,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL,
    trace: 'on-first-retry',
    launchOptions: {
      args: [OFFLINE_EXCEPT_LOOPBACK],
      ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
        ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
        : {}),
    },
  },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts$/ },
    {
      name: 'desktop-1280',
      dependencies: ['setup'],
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'mobile-360',
      dependencies: ['setup'],
      testMatch: JOURNEYS,
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 360, height: 800 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: skipWebServer
    ? undefined
    : [
        {
          command: isCI ? 'pnpm --filter @coastline/api start' : 'pnpm --filter @coastline/api dev',
          url: `${apiURL.origin}/health/ready`,
          // No model key: the Nautix guide answers in FALLBACK mode (journey 8 asserts its reply).
          env: { PORT: apiPort, TOUR_PLANNER_PROVIDER_MODE: 'fixture', GEMINI_API_KEY: '' },
          reuseExistingServer: !isCI,
          timeout: 120_000,
          cwd: '../..',
        },
        {
          command: isCI
            ? 'pnpm --filter @coastline/web start'
            : `pnpm --filter @coastline/web predev && pnpm --filter @coastline/web exec next dev --port ${webPort}`,
          env: { PORT: webPort },
          url: baseURL,
          reuseExistingServer: !isCI,
          timeout: 120_000,
          cwd: '../..',
        },
      ],
});
