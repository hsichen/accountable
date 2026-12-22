import { defineConfig, devices } from '@playwright/test'
import { apiPort, outputDir, serverEnvironment, timeZone, webPort } from './e2e/environment'

export default defineConfig({
  testDir: 'e2e',
  // The light-mode screenshots are a one-off check with their own settings.
  testIgnore: 'screens/**',
  outputDir,
  globalSetup: './e2e/setup.ts',
  // One at a time, because every test shares one database.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  // In CI, also an HTML report with the traces of failed tests, which a failed run uploads.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    ...devices['Desktop Chrome'],
    channel: 'chrome',
    baseURL: `http://localhost:${webPort}`,
    viewport: { width: 1440, height: 900 },
    locale: 'en-US',
    timezoneId: timeZone,
    trace: 'retain-on-failure',
    // Everything is on this computer, so anything slower than this has gone wrong.
    actionTimeout: 5_000,
  },
  webServer: [
    {
      command: `uv run uvicorn backend.main:app --host 127.0.0.1 --port ${apiPort} --log-level warning`,
      url: `http://127.0.0.1:${apiPort}/openapi.json`,
      env: serverEnvironment,
      reuseExistingServer: false,
    },
    {
      command: 'npm run dev:frontend',
      url: `http://localhost:${webPort}`,
      env: serverEnvironment,
      reuseExistingServer: false,
    },
  ],
})
