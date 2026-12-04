import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

/*
 * Writes the SHA-256 of a passphrase into src/gate.ts. Only the hash is stored, so the passphrase
 * itself never enters the repository - and nobody, including whoever wrote this, can read it back
 * out of the committed file.
 *
 *   npm run gate:set "the passphrase"      set or change it
 *   npm run gate:set                       remove the gate entirely
 */
const GATE_FILE = 'src/gate.ts'
const passphrase = process.argv[2] ?? ''

if (passphrase === '--help' || passphrase === '-h') {
  console.log('Usage: npm run gate:set "the passphrase"   (pass nothing to remove the gate)')
  process.exit(0)
}

const hash = passphrase ? createHash('sha256').update(passphrase, 'utf8').digest('hex') : ''
const source = readFileSync(GATE_FILE, 'utf8')
const line = /export const GATE_HASH = '.*'/

if (!line.test(source)) {
  console.error(`${GATE_FILE}: no GATE_HASH line to replace.`)
  process.exit(1)
}

writeFileSync(GATE_FILE, source.replace(line, `export const GATE_HASH = '${hash}'`), 'utf8')

console.log(
  hash
    ? `${GATE_FILE}: gate set. Anyone opening the public address now needs the passphrase.\nRebuild with: npm run build:web`
    : `${GATE_FILE}: gate removed. The public address opens without a passphrase.`,
)
