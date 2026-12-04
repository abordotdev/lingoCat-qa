import { defineConfig, devices } from '@playwright/test'

/**
 * The cloud build, driven against the Firebase emulators.
 *
 * Separate from playwright.config.ts because everything about it differs: a different build
 * (`--mode emulator`), a static preview instead of the Fastify server, a different port, and one
 * worker - the emulators are a single shared database and parallel accounts would tread on each
 * other. Run it through `npm run test:firebase`, which starts the emulators around it.
 */
export default defineConfig({
  testDir: './tests/firebase',
  testMatch: '**/*.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: 'line',
  use: {
    baseURL: 'http://127.0.0.1:5175',
    locale: 'pl-PL',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } },
    },
  ],
  webServer: {
    /*
     * --host 127.0.0.1 is not optional. Without it vite preview binds to 'localhost', which Windows
     * resolves to ::1 first, while Playwright waits on the IPv4 address and times out. The same
     * mismatch is why the child's launcher opens 127.0.0.1 rather than localhost.
     */
    command: 'npx vite preview --outDir dist-emulator --host 127.0.0.1 --port 5175 --strictPort',
    url: 'http://127.0.0.1:5175',
    reuseExistingServer: false,
    timeout: 60_000,
  },
})
