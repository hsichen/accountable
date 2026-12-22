import { existsSync, statSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { folder, realDatabase } from './environment'

// Runs once the servers are up, so the browser's clock ends up a moment behind the server's.
// A little behind is safe. Ahead would make "now" look like the future to the server.
export default function setup() {
  process.env.E2E_READY_AT = String(Date.now())
  process.env.E2E_REAL_DATABASE = existsSync(realDatabase)
    ? String(statSync(realDatabase).mtimeMs)
    : ''
  return () => rm(folder, { recursive: true, force: true })
}
