import { spawnSync } from 'node:child_process'
import { findJava } from './java.ts'

/**
 * The cloud build, end to end, against the Auth and Firestore emulators.
 *
 *   npm run test:firebase
 *
 * Builds with `--mode emulator` first: that mode aliases @backend and @auth to wrappers which point
 * the Firebase app at the emulators. The tablets' build (`--mode web`) resolves the aliases to the
 * real modules and cannot contain the emulator code at all - the same reasoning that keeps Firebase
 * out of the household build, and the reason this is an alias and not a runtime flag.
 */
const bin = findJava()
if (bin === null) process.exit(1)

const env = { ...process.env }
if (bin) {
  env.PATH = `${bin}${process.platform === 'win32' ? ';' : ':'}${env.PATH ?? ''}`
  env.JAVA_HOME = `${bin}/..`
}

const build = spawnSync('npx vite build --mode emulator', { stdio: 'inherit', shell: true, env })
if (build.status !== 0) process.exit(build.status ?? 1)

const command = [
  'npx firebase-tools emulators:exec',
  '--only auth,firestore',
  '--project lingocat-app',
  '"npx playwright test --config playwright.firebase.config.ts"',
].join(' ')

const result = spawnSync(command, { stdio: 'inherit', shell: true, env })
process.exit(result.status ?? 1)
