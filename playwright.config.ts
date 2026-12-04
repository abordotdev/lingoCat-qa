import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  // Without this the default testMatch also picks up tests/unit/*.test.ts (Vitest files) and the run dies on collection.
  testMatch: '**/*.spec.ts',
  /*
   * tests/firebase belongs to playwright.firebase.config.ts: it drives a different build against the
   * Auth and Firestore emulators. Collected here it would run against the Fastify server instead,
   * where there is no login screen at all - and it would take CI with it, which runs this config.
   */
  testIgnore: '**/firebase/**',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  /*
   * The room scenes are driven by real timers — the speech bubble goes after 1.7s, the pose after 2.6s —
   * so an assertion that waits for one of them is racing a clock. Running fully parallel on a busy
   * machine, that race is occasionally lost, and a different test fails each time. One retry locally
   * (CI already had two) keeps the run honest without hiding a real failure: a genuine break fails
   * every attempt. The deterministic cure is fake timers around those scenes, which is a bigger change.
   */
  retries: process.env.CI ? 2 : 1,
  /*
   * Four, not the default half-the-cores - which is eight here. Measured on this suite: at eight,
   * two or three tests needed a retry every run and the whole thing took 2.1 minutes; at four,
   * nothing was retried and it took 1.8. The retries and the contention cost more than the extra
   * parallelism won. These tests wait on real animations and each holds an audio context, so they
   * are heavier than their count suggests.
   */
  workers: process.env.CI ? 1 : 4,
  reporter: [['html', { open: 'never' }], ['list']],
  // Tests run against the production build served by our own API server. The port and the database
  // are deliberately different from the ones the family uses, so a test run can never touch real data.
  webServer: {
    command: 'npm run build && node server/index.ts',
    url: 'http://127.0.0.1:5174/api/health',
    env: { PORT: '5174', LINGOCAT_DB: join(tmpdir(), `lingocat-test-${Date.now()}.db`) },
    reuseExistingServer: false,
    timeout: 120_000,
  },
  use: {
    baseURL: 'http://127.0.0.1:5174',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    locale: 'pl-PL',
  },
  expect: {
    /*
     * Ten seconds, not the default five. These tests wait on real animations - a reaction bubble lives
     * 1.7s, a scene 2.6s - and with eight browsers on one machine the page can be starved for longer
     * than five seconds at a stretch. Every assertion here starts before the click that triggers it, so
     * the poller is already watching; what it needed was permission to keep waiting. The cost is only
     * paid by a test that was going to fail anyway.
     */
    timeout: 10_000,
    toHaveScreenshot: { animations: 'disabled', maxDiffPixelRatio: 0.001 },
  },
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } } },
    { name: 'chromium-mobile', use: { ...devices['Pixel 7'] } },
  ],
})
