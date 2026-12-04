import { describe, expect, it } from 'vitest'
import {
  backupFileName,
  backupFilesToDrop,
  daysSince,
  needsSnapshot,
  shouldRemindAboutBackup,
  snapshotsToDrop,
  validateBackup,
} from '../../src/domain/backup'

const now = new Date('2026-08-14T20:00:00.000Z').getTime()
const hoursAgo = (hours: number) => new Date(now - hours * 3600_000).toISOString()

describe('state snapshots', () => {
  it('takes the first snapshot when there is none yet', () => {
    expect(needsSnapshot(undefined, now, 20)).toBe(true)
  })

  it('does not take a second snapshot on the same day', () => {
    expect(needsSnapshot(hoursAgo(3), now, 20)).toBe(false)
  })

  it('takes another one once the newest has aged', () => {
    expect(needsSnapshot(hoursAgo(21), now, 20)).toBe(true)
  })

  it('keeps the three newest and hands the rest over for deletion', () => {
    const takenAt = [hoursAgo(96), hoursAgo(72), hoursAgo(48), hoursAgo(24), hoursAgo(1)]
    expect(snapshotsToDrop(takenAt, 3)).toEqual([hoursAgo(96), hoursAgo(72)])
  })

  it('deletes nothing when there are only three snapshots', () => {
    expect(snapshotsToDrop([hoursAgo(48), hoursAgo(24), hoursAgo(1)], 3)).toEqual([])
  })
})

describe('validating a loaded backup', () => {
  const card = { id: 'c1', polish: 'lalka', english: 'doll', level: 0, dueAt: '2026-08-15T10:00:00.000Z' }
  const backup = {
    app: 'lingocat',
    version: 2,
    exportedAt: '2026-08-15T10:00:00.000Z',
    progress: { coins: 50, fed: 80 },
    settings: {},
    cards: [card],
  }

  it('accepts a valid backup', () => {
    expect(validateBackup(backup)).toEqual({ ok: true })
  })

  it('accepts an older version 1 backup', () => {
    expect(validateBackup({ app: 'lingocat', version: 1, progress: {}, cards: [card] })).toEqual({ ok: true })
  })

  it.each([
    ['an empty file', null],
    ['a file from another app', { app: 'inna', version: 2, cards: [] }],
    ['a newer backup version', { app: 'lingocat', version: 99, cards: [] }],
    ['no card list', { app: 'lingocat', version: 2, progress: {} }],
    ['a card without a translation', { app: 'lingocat', version: 2, progress: {}, cards: [{ id: 'x', polish: 'kot' }] }],
    ['fullness above one hundred', { app: 'lingocat', version: 2, progress: { fed: 300 }, cards: [] }],
    ['negative coins', { app: 'lingocat', version: 2, progress: { coins: -10 }, cards: [] }],
    ['no progress in version 2', { app: 'lingocat', version: 2, cards: [] }],
  ])('rejects: %s', (_label, file) => {
    const result = validateBackup(file)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason.length).toBeGreaterThan(10)
  })
})

describe('backup reminder', () => {
  it('reminds when there has never been a backup', () => {
    expect(shouldRemindAboutBackup(null, now)).toBe(true)
  })

  it('stays quiet right after a backup is saved', () => {
    expect(shouldRemindAboutBackup(hoursAgo(2), now)).toBe(false)
  })

  it('stays quiet for the first month, because the database keeps backups as it goes', () => {
    expect(shouldRemindAboutBackup(hoursAgo(24 * 20), now)).toBe(false)
  })

  it('reminds after a month', () => {
    expect(shouldRemindAboutBackup(hoursAgo(24 * 31), now)).toBe(true)
  })

  it('counts the days since the last backup', () => {
    expect(daysSince(hoursAgo(50), now)).toBe(2)
    expect(daysSince(null, now)).toBeNull()
  })
})

describe('automatic backups in a folder', () => {
  it('names the file after the child and the date, without Polish characters', () => {
    expect(backupFileName('Ala', '2026-08-16T14:32:05.000Z')).toBe('kopia-ala-2026-08-16-1432.json')
    expect(backupFileName('Zośka Łąka', '2026-01-02T09:05:00.000Z')).toBe('kopia-zoska-laka-2026-01-02-0905.json')
  })

  it('sorting the names alphabetically sorts the backups by date', () => {
    const names = ['2026-08-16T14:32:00.000Z', '2026-01-02T09:05:00.000Z', '2026-08-16T09:05:00.000Z'].map(iso =>
      backupFileName('Ala', iso),
    )
    expect([...names].sort()).toEqual([names[1], names[2], names[0]])
  })

  it('keeps the two newest backups of a child and points at the rest for deletion', () => {
    const files = [
      'kopia-ala-2026-08-14-1000.json',
      'kopia-ala-2026-08-15-1000.json',
      'kopia-ala-2026-08-16-1000.json',
      'kopia-ola-2026-08-10-1000.json',
    ]
    expect(backupFilesToDrop(files, 'Ala')).toEqual(['kopia-ala-2026-08-14-1000.json'])
  })

  it('leaves the siblings backups and foreign files alone', () => {
    const files = ['kopia-ola-2026-08-10-1000.json', 'kopia-ola-2026-08-11-1000.json', 'notatki.txt', 'kopia-ala-2026-08-16-1000.json']
    expect(backupFilesToDrop(files, 'Ala')).toEqual([])
    expect(backupFilesToDrop(files, 'Ola')).toEqual([])
  })

  it('with a single backup there is nothing to delete', () => {
    expect(backupFilesToDrop(['kopia-ala-2026-08-16-1000.json'], 'Ala')).toEqual([])
    expect(backupFilesToDrop([], 'Ala')).toEqual([])
  })
})
