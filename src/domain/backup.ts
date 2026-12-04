/** Pure rules behind the safety net: when to snapshot, what to drop, when to nag about a backup. */

/** The database keeps daily copies now, so the file-backup nudge only has to cover disk loss. */
export const BACKUP_REMINDER_DAYS = 30

export function needsSnapshot(newestTakenAt: string | undefined, now: number, minAgeHours: number): boolean {
  if (!newestTakenAt) return true
  const age = now - new Date(newestTakenAt).getTime()
  return !Number.isFinite(age) || age >= minAgeHours * 3600_000
}

/** Keeps the newest `limit` snapshots and returns the keys of the ones to delete. */
export function snapshotsToDrop(takenAt: string[], limit: number): string[] {
  return [...takenAt].sort().slice(0, Math.max(0, takenAt.length - limit))
}

/** How many automatic file copies per child stay in the backup folder. */
export const FILE_BACKUP_KEEP = 2

/** File names have to survive Windows, so Polish letters and spaces are flattened away. */
const POLISH_LETTERS: Record<string, string> = { ą: 'a', ć: 'c', ę: 'e', ł: 'l', ń: 'n', ó: 'o', ś: 's', ź: 'z', ż: 'z' }

const flatten = (name: string): string =>
  name
    .toLowerCase()
    .replace(/./g, letter => POLISH_LETTERS[letter] ?? letter)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'profil'

/** Prefix shared by every automatic copy of one child, used both to write and to find them. */
export const backupFilePrefix = (profileName: string): string => `kopia-${flatten(profileName)}-`

/** Timestamp first in the name, so sorting the file names alphabetically sorts them by date. */
export function backupFileName(profileName: string, iso: string): string {
  const stamp = iso.slice(0, 16).replace('T', '-').replace(':', '')
  return `${backupFilePrefix(profileName)}${stamp}.json`
}

/** Returns the file names to delete so that only the newest `keep` copies of one child remain. */
export function backupFilesToDrop(files: string[], profileName: string, keep = FILE_BACKUP_KEEP): string[] {
  const prefix = backupFilePrefix(profileName)
  return snapshotsToDrop(
    files.filter(file => file.startsWith(prefix) && file.endsWith('.json')),
    keep,
  )
}

export function daysSince(iso: string | null | undefined, now: number): number | null {
  if (!iso) return null
  const elapsed = now - new Date(iso).getTime()
  return Number.isFinite(elapsed) ? Math.floor(elapsed / 86_400_000) : null
}

export function shouldRemindAboutBackup(lastBackupAt: string | null | undefined, now: number): boolean {
  const days = daysSince(lastBackupAt, now)
  return days === null || days >= BACKUP_REMINDER_DAYS
}

export type BackupCheck = { ok: true } | { ok: false; reason: string }

const isCard = (card: unknown): boolean => {
  const value = card as Record<string, unknown>
  return (
    Boolean(value) &&
    typeof value.id === 'string' &&
    typeof value.polish === 'string' &&
    value.polish.length > 0 &&
    typeof value.english === 'string' &&
    value.english.length > 0
  )
}

/**
 * A backup file replaces everything a child has, so it is checked before it is trusted:
 * right app, known version, sane progress numbers and cards that actually look like cards.
 */
export function validateBackup(data: unknown): BackupCheck {
  const backup = data as Record<string, unknown>
  if (!backup || typeof backup !== 'object') return { ok: false, reason: 'Plik nie zawiera danych LingoCata.' }
  if (backup.app !== 'lingocat') return { ok: false, reason: 'To nie jest plik z kopią LingoCata.' }
  if (backup.version !== 1 && backup.version !== 2) return { ok: false, reason: 'Ta kopia pochodzi z nowszej wersji aplikacji.' }
  if (!Array.isArray(backup.cards)) return { ok: false, reason: 'W kopii brakuje listy fiszek.' }
  if (backup.cards.length > 5000) return { ok: false, reason: 'Kopia zawiera podejrzanie dużo fiszek.' }
  const brokenCard = backup.cards.findIndex(card => !isCard(card))
  if (brokenCard >= 0) return { ok: false, reason: `Fiszka numer ${brokenCard + 1} w pliku jest uszkodzona.` }

  if (backup.version === 2) {
    const progress = backup.progress as Record<string, unknown>
    if (!progress || typeof progress !== 'object') return { ok: false, reason: 'W kopii brakuje postępu.' }
    const meters = ['fed', 'energy', 'cleanliness', 'fun'] as const
    for (const meter of meters) {
      const value = progress[meter]
      if (value !== undefined && (typeof value !== 'number' || value < 0 || value > 100))
        return { ok: false, reason: `Wartość „${meter}" w kopii jest poza zakresem 0–100.` }
    }
    for (const counter of ['coins', 'lessons', 'games', 'correctAnswers', 'streak'] as const) {
      const value = progress[counter]
      if (value !== undefined && (typeof value !== 'number' || value < 0))
        return { ok: false, reason: `Wartość „${counter}" w kopii jest ujemna.` }
    }
  }
  return { ok: true }
}
