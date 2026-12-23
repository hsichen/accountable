import { Agent } from 'node:http'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const port = Number(process.env.ACCOUNTABLE_PORT ?? 5280)
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8280)

export default defineConfig({
  plugins: [react()],
  // Tests can run while the app is open, so each port keeps its own prepared libraries.
  cacheDir: `node_modules/.vite-${port}`,
  server: {
    host: 'localhost',
    port,
    strictPort: true,
    proxy: {
      '/api': {
        target: `http://127.0.0.1:${apiPort}`,
        // A new connection for each request. Node keeps connections open to reuse them, and
        // reusing one the API server is closing loses the request, which then never answers.
        agent: new Agent({ keepAlive: false }),
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    env: { TZ: 'America/Los_Angeles' },
    setupFiles: ['src/test-setup.ts'],
    restoreMocks: true,
    // CI's 4-core runner runs every check side by side, and there a form test that types a whole
    // deal took up to 5.2s, against 0.5s on a Mac, over Vitest's default of 5s. 15s leaves room.
    testTimeout: 15_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      // main.tsx only mounts the app, which the end-to-end tests cover.
      exclude: ['src/**/*.test.{ts,tsx}', 'src/test-*.{ts,tsx}', 'src/main.tsx'],
      reporter: ['text-summary', 'text'],
      skipFull: true,
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
})
