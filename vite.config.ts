import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const from = (path: string) => fileURLToPath(new URL(path, import.meta.url))

/*
 * Two builds out of one source tree:
 *
 *   vite build              the household setup - the Fastify server on this computer
 *   vite build --mode web   the tablets - Firestore in the cloud
 *
 * Only the module behind @backend differs. An alias rather than an `if` on purpose: this way the
 * Firebase SDK is never reachable from the local build and cannot end up in its bundle, instead of
 * relying on the bundler to shake it back out.
 *
 * The react plugin was in package.json but had no config file to be registered in, so `npm run dev`
 * reloaded the whole page on every edit instead of doing React Fast Refresh.
 */
export default defineConfig(({ mode }) => {
  /*
   * A third mode for the tests: the cloud build with the emulators in place of the real project. It is
   * an alias like the other two, not a flag - so the tablets' build cannot contain the emulator code
   * even by accident, which is the same reasoning that keeps Firebase out of the household build.
   */
  const emulator = mode === 'emulator'
  const web = mode === 'web' || emulator
  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@backend': from(emulator ? './src/backend/firebase-emulator.ts' : web ? './src/backend/firebase.ts' : './src/backend/local.ts'),
        '@auth': from(
          emulator ? './src/backend/auth-firebase-emulator.ts' : web ? './src/backend/auth-firebase.ts' : './src/backend/auth-none.ts',
        ),
      },
    },
    build: {
      outDir: emulator ? 'dist-emulator' : web ? 'dist-web' : 'dist',
      rollupOptions: {
        output: {
          /*
           * The Firebase SDK is its own file. It is well over half the tablet build and it changes
           * only when the dependency is upgraded, so keeping it apart means a deploy of the app
           * itself does not make every tablet download it again - which is what happened on each of
           * a dozen deploys in one afternoon. The local build has no Firebase in it at all and is
           * left as one file.
           */
          manualChunks: web
            ? (id: string) => (id.includes('node_modules/@firebase') || id.includes('node_modules/firebase') ? 'firebase' : undefined)
            : undefined,
        },
      },
    },
  }
})
