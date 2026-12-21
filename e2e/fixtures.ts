import { execFileSync } from 'node:child_process'
import { test as base } from '@playwright/test'
import { root, serverEnvironment, startInTimeZone } from './environment'

export { expect } from '@playwright/test'

type Fixtures = {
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
