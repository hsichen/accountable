/**
 * Starts the API with uvicorn, with the settings from .env when there is one. A setting already
 * in the environment wins over the file, so Render's dashboard decides there.
 *
 *   node scripts/backend.mjs           the API for `npm run dev`, at ACCOUNTABLE_API_PORT or 8280
 *   node scripts/backend.mjs --local   the same without the Supabase settings: SQLite and Local user
 *   node scripts/backend.mjs --serve   the built app and its API in one, at PORT or 8260, as on Render
 */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'

const root = join(import.meta.dirname, '..')
const { values } = parseArgs({
  options: { local: { type: 'boolean' }, serve: { type: 'boolean' } },
})

const settingsFile = join(root, '.env')
if (existsSync(settingsFile)) process.loadEnvFile(settingsFile)
if (values.local) {
  for (const name of ['DATABASE_URL', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY']) {
    delete process.env[name]
  }
}

// Render sends requests in from outside. On this computer, only this computer can reach it.
const host = process.env.RENDER ? '0.0.0.0' : '127.0.0.1'
const port = values.serve
  ? (process.env.PORT ?? '8260')
  : (process.env.ACCOUNTABLE_API_PORT ?? '8280')

const server = spawn(
  'uv',
  ['run', 'uvicorn', 'backend.main:app', '--host', host, '--port', port, '--log-level', 'warning'],
  { cwd: root, stdio: 'inherit' },
)
server.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)))
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.kill(signal))

// uvicorn says nothing at this log level when all is well, so say where the app is once it
// answers. Bringing the tables up to date comes first, and can take a few seconds on Supabase.
if (values.serve) {
  for (let tries = 0; tries < 120 && server.exitCode === null; tries++) {
    try {
      const { sign_in } = await (await fetch(`http://127.0.0.1:${port}/api/config`)).json()
      const how = sign_in === 'supabase' ? 'signing in with Supabase' : 'as Local user'
      console.log(`Accountable is running at http://localhost:${port}, ${how}`)
      break
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500))
    }
  }
}
