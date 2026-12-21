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
    proxy: { '/api': `http://127.0.0.1:${apiPort}` },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    env: { TZ: 'America/Los_Angeles' },
    setupFiles: ['src/test-setup.ts'],
    restoreMocks: true,
  },
})
