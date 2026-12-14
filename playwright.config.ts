import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60000,
  expect: { timeout: 10000 },
  use: { baseURL: 'http://localhost:5188', trace: 'retain-on-failure' },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: process.env.PLAYWRIGHT_CHANNEL },
    },
  ],
  webServer: [
    {
      command: 'npx tsx tests/support/server.ts',
      url: 'http://127.0.0.1:5099/api/v1/health',
      timeout: 180000,
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev -w frontend -- --host localhost --port 5188 --bypass-lock',
      url: 'http://localhost:5188',
      env: { API_PROXY_TARGET: 'http://127.0.0.1:5099', VITE_TEST_RUN: 'true' },
      timeout: 60000,
      reuseExistingServer: false,
    },
  ],
});
