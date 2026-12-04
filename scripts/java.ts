import { existsSync, readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { homedir } from 'node:os'

/**
 * Finds a JDK for the Firebase emulators, which are a Java program.
 *
 * Nothing else in LingoCat needs Java, so it is not assumed to be on PATH and nothing is installed
 * on the machine: a JDK unzipped into ~/.jdk21 is enough. Returns '' when java is already on PATH,
 * the folder to prepend when one was found, and null after printing what to install.
 */
const CANDIDATES = [join(homedir(), '.jdk21'), 'C:/Program Files/Microsoft', 'C:/Program Files/Eclipse Adoptium', 'C:/Program Files/Java']

export function findJava(): string | null {
  if (spawnSync('java', ['-version'], { shell: true }).status === 0) return ''
  for (const root of CANDIDATES) {
    if (!existsSync(root)) continue
    for (const entry of readdirSync(root)) {
      const bin = join(root, entry, 'bin')
      if (existsSync(join(bin, 'java.exe')) || existsSync(join(bin, 'java'))) {
        console.log(`java: ${bin}`)
        return bin
      }
    }
  }
  console.error(
    [
      'The Firebase emulators need a JDK and there is none on this machine.',
      '',
      'Either install one:            winget install EclipseAdoptium.Temurin.21.JDK',
      `or unzip a portable one into:  ${join(homedir(), '.jdk21')}`,
      '  (https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jdk/hotspot/normal/eclipse)',
      '',
      'Nothing else in LingoCat uses Java; only the emulator commands do.',
    ].join('\n'),
  )
  return null
}
