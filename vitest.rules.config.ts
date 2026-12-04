import { defineConfig } from 'vitest/config'

/**
 * The rules tests are kept out of `npm test` on purpose: they need the Firestore emulator, which needs
 * a JDK, and the unit suite has to stay something that runs in two seconds with nothing installed.
 * `npm run test:rules` starts the emulator around this config.
 */
export default defineConfig({
  test: {
    include: ['tests/rules/**/*.test.ts'],
    // One emulator, one database: parallel files would clear each other's data between assertions.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
})
