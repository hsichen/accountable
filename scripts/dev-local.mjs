/**
 * `npm run dev:local`: a second copy of the app at http://localhost:5270, on the local SQLite file
 * as the stand-in Local user, whatever .env holds. It runs beside `npm run dev`, and ui-check uses
 * it, so checking the screens never needs a real password.
 */
import { join } from 'node:path'
import concurrently from 'concurrently'

const env = { ACCOUNTABLE_PORT: '5270', ACCOUNTABLE_API_PORT: '8270' }

const { result } = concurrently(
  [
    { name: 'backend', command: 'node scripts/backend.mjs --local', env },
    { name: 'frontend', command: 'npm run --silent dev:frontend', env },
  ],
  { cwd: join(import.meta.dirname, '..'), killOthersOn: ['failure', 'success'] },
)
result.then(
  () => process.exit(0),
  () => process.exit(1),
)
