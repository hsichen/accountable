import { join } from 'node:path'
import { defineConfig } from '@playwright/test'
import shared from '../../playwright.config'
import { root } from '../environment'

// A one-off check that light mode looks exactly as it did, run by hand and not by npm run check:
// npx playwright test --config e2e/screens/playwright.config.ts
// The first run saves the baselines, and later runs compare with them, pixel for pixel.
export default defineConfig({
  ...shared,
  testDir: '.',
  testIgnore: [],
  globalSetup: '../setup.ts',
  snapshotPathTemplate: '{testDir}/baselines/{arg}{ext}',
  expect: {
    toHaveScreenshot: {
      threshold: 0,
      maxDiffPixels: 0,
      animations: 'disabled',
      caret: 'hide',
      stylePath: join(import.meta.dirname, 'hide-user-menu.css'),
    },
  },
  webServer: [shared.webServer].flat().map((server) => ({ ...server!, cwd: root })),
})
