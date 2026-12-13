import { existsSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

// Same root .env as next.config.ts and docker compose (ADMIN_TOKEN for the demo reset).
const rootEnvFile = path.join(import.meta.dirname, '../../.env');
if (existsSync(rootEnvFile)) process.loadEnvFile(rootEnvFile);

/*
 * Runs against the production build that `docker compose up -d --build --wait` starts on :3000
 * (postgres + api + web). Not `next dev`: dev skips gzip, so a proxy that buffers the seat
 * stream would pass here and break in the real app.
 *
 * iPhone 13 = WebKit, like a real iPhone. Where WebKit can't be installed, set
 * E2E_CHROMIUM_PATH to a Chromium binary: same viewport, touch and user agent.
 */
const chromiumPath = process.env.E2E_CHROMIUM_PATH;

export default defineConfig({
  testDir: './e2e',
  // Every test resets the one shared database: one at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 45_000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000',
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'iphone-13',
      use: {
        ...devices['iPhone 13'],
        ...(chromiumPath && {
          browserName: 'chromium',
          launchOptions: { executablePath: chromiumPath },
        }),
      },
    },
  ],
});
