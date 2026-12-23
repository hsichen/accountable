import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Playwright reads its settings once in the main process and again in each worker.
// Workers inherit the environment, so the first one to get here decides.
process.env.E2E_FOLDER ??= mkdtempSync(join(tmpdir(), 'accountable-e2e-'))

export const root = join(import.meta.dirname, '..')
export const folder = process.env.E2E_FOLDER
export const realDatabase = join(root, 'data', 'accountable.db')

// npm test runs everything in one go. To run several files side by side while working, give
// each run its own number, and it gets its own servers and database: E2E_SLOT=1 npx playwright test deals
const slot = Number(process.env.E2E_SLOT ?? 0)
export const webPort = 5281 + slot
export const apiPort = 8281 + slot
export const outputDir = join(root, 'test-results', String(slot))
export const timeZone = 'America/Los_Angeles'
/** The tests start at 10:00 on Dec 18 in Los Angeles, which is 18:00 UTC. */
export const startInTimeZone = '2026-12-18T10:00:00-08:00'
const startInUtc = new Date(startInTimeZone).toISOString().slice(0, 19)

export const serverEnvironment = {
  ACCOUNTABLE_DB: join(folder, 'accountable.db'),
  ACCOUNTABLE_NOW: startInUtc,
  ACCOUNTABLE_PORT: String(webPort),
  ACCOUNTABLE_API_PORT: String(apiPort),
  // Empty, so the tests run as Local user on their own SQLite file whatever the settings file or
  // the shell holds, and never reach Supabase.
  DATABASE_URL: '',
  SUPABASE_URL: '',
  SUPABASE_PUBLISHABLE_KEY: '',
}
