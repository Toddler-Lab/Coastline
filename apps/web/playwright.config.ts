import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3000';
const apiURL = new URL(process.env.PLAYWRIGHT_API_URL ?? 'http://127.0.0.1:3001/api/v1');
const webPort = new URL(baseURL).port || '3000';
const apiPort = apiURL.port || '3001';
const skipWebServer = process.env.PLAYWRIGHT_SKIP_WEBSERVER === '1';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
      : undefined,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: skipWebServer
    ? undefined
    : [
        {
          command: isCI ? 'pnpm --filter @coastline/api start' : 'pnpm --filter @coastline/api dev',
          url: `${apiURL.origin}/health/ready`,
          env: { PORT: apiPort, TOUR_PLANNER_PROVIDER_MODE: 'fixture' },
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
