import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { backupFileName, backupFilePrefix, backupFilesToDrop, FILE_BACKUP_KEEP } from '../src/domain/backup.ts'
import { db, DB_PATH, now, type CardRow, type ProfileRow } from './db.ts'

/**
 * The database file lives on one disk only, so the server also drops readable JSON copies next to
 * it. One file per child, always the newest FILE_BACKUP_KEEP of them, and only when something
 * actually changed - otherwise identical copies would pile up every quarter of an hour.
 * The files use the same format as the "save a backup" button in the app, so they load straight back in.
 */
export const BACKUP_DIR = resolve(process.env.LINGOCAT_BACKUP_DIR ?? join(dirname(DB_PATH), 'kopie'))

const CHECK_EVERY_MS = 15 * 60 * 1000

type Backup = { app: 'lingocat'; version: 2; exportedAt: string; profile: string; progress: unknown; cards: unknown[] }

function backupOf(profile: ProfileRow): Backup {
  const stored = db.prepare('SELECT data FROM progress WHERE profileId = ?').get(profile.id) as { data: string } | undefined
  const cards = db.prepare('SELECT * FROM cards WHERE profileId = ? ORDER BY id').all(profile.id) as CardRow[]
  return {
    app: 'lingocat',
    version: 2,
    exportedAt: now(),
    profile: profile.name,
    progress: JSON.parse(stored?.data ?? '{}'),
    cards: cards.map(({ profileId: _profileId, ...card }) => card),
  }
}

/** Everything except the timestamp - two copies taken a minute apart must compare as equal. */
const contentOf = (backup: Backup): string => JSON.stringify({ ...backup, exportedAt: '' })

function newestBackup(files: string[], profileName: string): string | undefined {
  const prefix = backupFilePrefix(profileName)
  return files
    .filter(file => file.startsWith(prefix) && file.endsWith('.json'))
    .sort()
    .pop()
}

/**
 * Writes a copy for every child whose data moved since the last one. Returns the files written.
 * `stamp` is a parameter so tests can place copies on different minutes without waiting.
 */
export function backupProfilesToFolder(stamp: string = now()): string[] {
  mkdirSync(BACKUP_DIR, { recursive: true })
  const profiles = db.prepare('SELECT * FROM profiles ORDER BY name').all() as ProfileRow[]
  const files = readdirSync(BACKUP_DIR)
  const written: string[] = []

  for (const profile of profiles) {
    const backup = { ...backupOf(profile), exportedAt: stamp }
    const previous = newestBackup(files, profile.name)
    if (previous) {
      try {
        const old = JSON.parse(readFileSync(join(BACKUP_DIR, previous), 'utf8')) as Backup
        if (contentOf(old) === contentOf(backup)) continue
      } catch {
        // A damaged copy is not worth keeping - write a fresh one over it.
      }
    }

    // Write to a temporary name first, so a crash mid-write cannot leave a half-file behind.
    const name = backupFileName(profile.name, stamp)
    const target = join(BACKUP_DIR, name)
    const temporary = `${target}.tmp`
    writeFileSync(temporary, JSON.stringify(backup, null, 2), 'utf8')
    renameSync(temporary, target)
    written.push(name)

    for (const stale of backupFilesToDrop([...readdirSync(BACKUP_DIR)], profile.name, FILE_BACKUP_KEEP)) {
      rmSync(join(BACKUP_DIR, stale), { force: true })
    }
  }
  return written
}

/** Runs one backup at startup and then keeps checking, without holding the process open. */
export function startFolderBackups(log: (message: string) => void = () => {}): NodeJS.Timeout {
  const run = () => {
    try {
      const written = backupProfilesToFolder()
      if (written.length) log(`backups written: ${written.join(', ')}`)
    } catch (error) {
      log(`could not write the backups: ${(error as Error).message}`)
    }
  }
  run()
  const timer = setInterval(run, CHECK_EVERY_MS)
  timer.unref()
  return timer
}
