import { spawnSync } from 'node:child_process'
import { findJava } from './java.ts'

/**
 * Runs the Firestore rules tests inside the emulator.
 *
 *   npm run test:rules
 *
 * Kept out of `npm test` because the emulator needs a JDK, and the unit suite has to stay something
 * that runs in two seconds with nothing installed. The JDK goes on PATH for the emulator's own
 * process only, so nothing on the machine changes.
 */
const bin = findJava()
if (bin === null) process.exit(1)

const env = { ...process.env }
if (bin) {
  env.PATH = `${bin}${process.platform === 'win32' ? ';' : ':'}${env.PATH ?? ''}`
  env.JAVA_HOME = `${bin}/..`
}

/*
 * One command string rather than an argument array: with shell:true the array is flattened onto the
 * command line, which split the test command into arguments of its own and the CLI complained about
 * too many of them. The quotes have to survive into the shell, so they are part of the string.
 */
const command = [
  'npx firebase-tools emulators:exec',
  '--only firestore',
  '--project lingocat-rules-test',
  '"npx vitest run --config vitest.rules.config.ts"',
].join(' ')

const result = spawnSync(command, { stdio: 'inherit', shell: true, env })
process.exit(result.status ?? 1)
