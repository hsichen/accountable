import { execFileSync } from 'node:child_process'
import { type APIRequestContext, test as base } from '@playwright/test'
import { apiPort, root, serverEnvironment, startInTimeZone, timeZone } from './environment'

export { expect } from '@playwright/test'

type Fixtures = {
  /** Starts each test signed in as Local user. `test.use({ signedIn: false })` starts signed out. */
  signedIn: boolean
  signIn: void
  localToken: string
  /** The API, signed in as Local user, for setting up what a test needs. */
  api: APIRequestContext
  /** Call with a pattern when a test causes a console error on purpose. */
  allowConsoleErrors: (pattern: RegExp) => void
  realDatabaseBefore: number | null
  sampleData: void
}

export const test = base.extend<Fixtures>({
  sampleData: [
    async ({}, use) => {
      execFileSync('uv', ['run', 'python', '-m', 'backend.seed'], {
        cwd: root,
        env: { ...process.env, ...serverEnvironment },
        stdio: 'pipe',
      })
      await use()
    },
    { auto: true },
  ],

  signedIn: [true, { option: true }],

  localToken: async ({ request }, use) => {
    const answer = await request.post(`http://127.0.0.1:${apiPort}/api/local-sign-in`)
    await use(((await answer.json()) as { token: string }).token)
  },

  signIn: [
    async ({ signedIn, page, localToken }, use) => {
      if (signedIn) {
        // Once only, so signing out and reloading stays signed out, as it would for a person.
        await page.addInitScript((token) => {
          if (sessionStorage.getItem('e2e-signed-in')) return
          localStorage.setItem('accountable-local-token', token)
          sessionStorage.setItem('e2e-signed-in', 'yes')
        }, localToken)
      }
      await use()
    },
    { auto: true },
  ],

  api: async ({ playwright, localToken }, use) => {
    const api = await playwright.request.newContext({
      baseURL: `http://127.0.0.1:${apiPort}`,
      extraHTTPHeaders: { Authorization: `Bearer ${localToken}`, 'X-Time-Zone': timeZone },
    })
    await use(api)
    await api.dispose()
  },

  allowConsoleErrors: [
    async ({ page }, use) => {
      const sinceReady = Date.now() - Number(process.env.E2E_READY_AT)
      await page.clock.install({ time: new Date(startInTimeZone).getTime() + sinceReady })

      const allowed: RegExp[] = []
      const errors: string[] = []
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      page.on('pageerror', (error) => errors.push(String(error)))
      await use((pattern) => allowed.push(pattern))

      const unexpected = errors.filter((text) => !allowed.some((pattern) => pattern.test(text)))
      if (unexpected.length) throw new Error(`Unexpected console errors:\n${unexpected.join('\n')}`)
    },
    { auto: true },
  ],

  realDatabaseBefore: async ({}, use) => {
    const before = process.env.E2E_REAL_DATABASE
    await use(before ? Number(before) : null)
  },
})
