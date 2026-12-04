import type { Card } from './types'
import type { Progress } from './types'
import { starterCards } from './data'
import { applyPetDecay } from './domain/pet'
import { needsSnapshot, snapshotsToDrop, validateBackup } from './domain/backup'
export { applyPetDecay } from './domain/pet'

const DB_NAME = 'lingocat-db'
const DB_VERSION = 2
const STORE = 'cards'
const SNAPSHOT_STORE = 'snapshots'
const HANDLE_STORE = 'handles'
const LEGACY_PROGRESS_KEY = 'lingocat-progress-v1'
const ACTIVE_PROFILE_KEY = 'lingocat-profile'

/** Progress is stored per child; the un-suffixed key belongs to the state from before profiles. */
export function activeProfileId(): string {
  return localStorage.getItem(ACTIVE_PROFILE_KEY) ?? ''
}

/**
 * The shortcut opens a fresh window each time the app is started, and every window gets its own session
 * storage — so this flag is how the app tells "somebody just started me" apart from "the page was
 * reloaded while a child was playing". The first case greets whoever sat down with the picker; the
 * second one drops them straight back where they were.
 */
const SESSION_PROFILE_KEY = 'lingocat-session-profile'

export function profileChosenThisSession(): boolean {
  return !!sessionStorage.getItem(SESSION_PROFILE_KEY)
}

export function rememberProfileForSession(id: string): void {
  sessionStorage.setItem(SESSION_PROFILE_KEY, id)
}

/** Sign-out is not a mid-play refresh — the next boot must load the account from the cloud. */
export function forgetProfileForSession(): void {
  sessionStorage.removeItem(SESSION_PROFILE_KEY)
}

export function setActiveProfile(id: string): void {
  localStorage.setItem(ACTIVE_PROFILE_KEY, id)
}

function progressKey(profileId = activeProfileId()): string {
  return profileId ? `${LEGACY_PROGRESS_KEY}:${profileId}` : LEGACY_PROGRESS_KEY
}

/** True when the browser still holds pre-profile data worth moving into a child's profile. */
export async function hasDataToMigrate(): Promise<boolean> {
  const untagged = (await readAll<Card>(STORE)).some(card => !card.profileId)
  return Boolean(localStorage.getItem(LEGACY_PROGRESS_KEY)) || untagged
}

/** Moves the old single-user state into the given profile. Runs once, right after it is created. */
export async function migrateLegacyDataTo(profileId: string): Promise<void> {
  const legacy = localStorage.getItem(LEGACY_PROGRESS_KEY)
  if (legacy && !localStorage.getItem(progressKey(profileId))) localStorage.setItem(progressKey(profileId), legacy)
  localStorage.removeItem(LEGACY_PROGRESS_KEY)
  const cards = await readAll<Card>(STORE)
  await Promise.all(cards.filter(card => !card.profileId).map(card => saveStoredCard({ ...card, profileId })))
}
const LAST_BACKUP_KEY = 'lingocat-last-backup'
/** How many in-app snapshots to keep, and how old the newest may get before a new one is taken. */
export const SNAPSHOT_LIMIT = 3
const SNAPSHOT_MIN_AGE_HOURS = 20
export const defaultProgress: Progress = {
  lessons: 0,
  games: 0,
  correctAnswers: 0,
  streak: 0,
  lastActiveDate: '',
  coins: 0,
  milk: 1,
  treats: 0,
  iceCream: 0,
  cake: 0,
  pizza: 0,
  hotDog: 0,
  kibble: 0,
  fed: 65,
  energy: 70,
  cleanliness: 70,
  fun: 70,
  petName: 'Mruczek',
  ownedItems: [],
  equippedItem: '',
  equippedItems: [],
  petUpdatedAt: Date.now(),
}

/** Dev server only: `?coins=500` (or `?monety=500`) tops up stars for testing the shop. */
function devCoinBonus(): number {
  if (!import.meta.env.DEV) return 0
  const params = new URLSearchParams(location.search)
  const value = params.get('coins') ?? params.get('monety')
  return value === null ? 0 : Number(value) || 2000
}

export function loadProgress(): Progress {
  let progress = defaultProgress
  try {
    const stored = JSON.parse(localStorage.getItem(progressKey()) || '') as Progress
    progress = { ...defaultProgress, ...stored }
    if (stored.equippedItems === undefined) progress.equippedItems = stored.equippedItem ? [stored.equippedItem] : []
  } catch {
    /* first run — keep the default progress */
  }
  const bonus = devCoinBonus()
  const decayed = applyPetDecay(bonus ? { ...progress, coins: (progress.coins || 0) + bonus } : progress)
  localStorage.setItem(progressKey(), JSON.stringify(decayed))
  return decayed
}

export function saveProgress(progress: Progress) {
  localStorage.setItem(progressKey(), JSON.stringify(progress))
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    // Upgrades only ever add stores, so cards saved by older versions survive.
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) db.createObjectStore(SNAPSHOT_STORE, { keyPath: 'takenAt' })
      if (!db.objectStoreNames.contains(HANDLE_STORE)) db.createObjectStore(HANDLE_STORE, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function readAll<T>(store: string): Promise<T[]> {
  return openDatabase().then(
    db =>
      new Promise<T[]>((resolve, reject) => {
        const request = db.transaction(store).objectStore(store).getAll()
        request.onsuccess = () => {
          db.close()
          resolve(request.result as T[])
        }
        request.onerror = () => {
          db.close()
          reject(request.error)
        }
      }),
  )
}

async function writeRecord(store: string, value: unknown, remove: IDBValidKey[] = []): Promise<void> {
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite')
    if (value !== undefined) tx.objectStore(store).put(value)
    remove.forEach(key => tx.objectStore(store).delete(key))
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

async function getAll(): Promise<Card[]> {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).getAll()
    request.onsuccess = () => {
      db.close()
      resolve(request.result)
    }
    request.onerror = () => {
      db.close()
      reject(request.error)
    }
  })
}

/** Cards of the active child only; a fresh profile gets its own copy of the starter deck. */
export async function loadStoredCards(): Promise<Card[]> {
  const profileId = activeProfileId()
  const mine = (await getAll()).filter(card => (card.profileId ?? '') === profileId)
  if (mine.length) return mine
  // Starter ids are fixed, so they are prefixed per profile to avoid two children sharing a record.
  const starters = starterCards.map(card => ({ ...card, id: profileId ? `${profileId}-${card.id}` : card.id, profileId }))
  await Promise.all(starters.map(saveStoredCard))
  return starters
}

/** Overwrites one child's local copy with what the server returned. */
export async function replaceLocalState(profileId: string, progress: Progress, cards: Card[]): Promise<void> {
  localStorage.setItem(progressKey(profileId), JSON.stringify(progress))
  const mine = (await getAll()).filter(card => (card.profileId ?? '') === profileId)
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    mine.forEach(card => tx.objectStore(STORE).delete(card.id))
    cards.forEach(card => tx.objectStore(STORE).put({ ...card, profileId }))
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

const SETTINGS_KEYS = ['lingocat-user-name', 'lingocat-voice', 'lingocat-study-scope', 'lingocat-last-study-set']

export type Backup = {
  app: 'lingocat'
  version: 2
  exportedAt: string
  /** Readable progress: coins, rewards and pet stats can be checked by opening the file. */
  progress: Progress
  settings: Record<string, string>
  cards: Card[]
}

/** Version 1 stored raw Local Storage strings; still accepted on import. */
type LegacyBackup = { app: 'lingocat'; version: 1; exportedAt: string; progress: Record<string, string>; cards: Card[] }

/** The browser is the only place this data lives, so Settings can write it out to a file. */
export async function createBackup(): Promise<Backup> {
  const stored = localStorage.getItem(progressKey())
  const settings = Object.fromEntries(
    SETTINGS_KEYS.filter(key => localStorage.getItem(key) !== null).map(key => [key, localStorage.getItem(key)!]),
  )
  return {
    app: 'lingocat',
    version: 2,
    exportedAt: new Date().toISOString(),
    progress: stored ? { ...defaultProgress, ...(JSON.parse(stored) as Progress) } : defaultProgress,
    settings,
    cards: await loadStoredCards(),
  }
}

/**
 * Restores a backup into the child that is currently playing. Siblings' data and the chosen
 * profile stay untouched, which is why this does not go through clearEverything().
 */
export async function restoreBackup(backup: Backup | LegacyBackup): Promise<void> {
  const check = validateBackup(backup)
  if (!check.ok) throw new Error(check.reason)
  const profileId = activeProfileId()
  const progress = backup.version === 2 ? backup.progress : (JSON.parse(backup.progress[LEGACY_PROGRESS_KEY] ?? '{}') as Progress)
  const settings =
    backup.version === 2
      ? backup.settings
      : Object.fromEntries(Object.entries(backup.progress).filter(([key]) => key !== LEGACY_PROGRESS_KEY))
  Object.entries(settings ?? {}).forEach(([key, value]) => localStorage.setItem(key, value))
  await replaceLocalState(profileId, { ...defaultProgress, ...progress }, backup.cards)
}

/** Wipes progress and cards — powers "Zacznij od nowa" in Settings and a clean start before a demo. */
export async function clearEverything(): Promise<void> {
  Object.keys(localStorage)
    .filter(key => key.startsWith('lingocat-'))
    .forEach(key => localStorage.removeItem(key))
  await new Promise<void>(resolve => {
    const request = indexedDB.deleteDatabase(DB_NAME)
    request.onsuccess = request.onerror = request.onblocked = () => resolve()
  })
}

/**
 * An id for a new card.
 *
 * `crypto.randomUUID` only exists in a secure context, which the app normally is - https on the
 * tablets, 127.0.0.1 at home. It is not one when the dev server is opened over the home network by
 * its address, and there the call does not return anything odd, it throws: the button that makes a
 * card simply did nothing and said nothing. Every path that tries the app on the device it is used
 * on goes through plain http, so this needs a way through that does not depend on the context.
 */
export function newCardId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const random = Math.random().toString(36).slice(2, 10)
  return `card-${Date.now().toString(36)}-${random}`
}

export async function saveStoredCard(card: Card): Promise<void> {
  const stamped: Card = card.profileId === undefined ? { ...card, profileId: activeProfileId() } : card
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put(stamped)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function deleteStoredCard(id: string): Promise<void> {
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export type Snapshot = { takenAt: string; progress: Progress; cards: Card[] }

/** Snapshots live in the same database, so an accidental reset or a bad import can be undone. */
export async function takeSnapshotIfDue(now = Date.now()): Promise<void> {
  const snapshots = await listSnapshots()
  if (!needsSnapshot(snapshots[0]?.takenAt, now, SNAPSHOT_MIN_AGE_HOURS)) return
  const snapshot: Snapshot = { takenAt: new Date(now).toISOString(), progress: loadProgress(), cards: await getAll() }
  const drop = snapshotsToDrop([...snapshots.map(item => item.takenAt), snapshot.takenAt], SNAPSHOT_LIMIT)
  await writeRecord(SNAPSHOT_STORE, snapshot, drop)
}

/** Newest first. */
export async function listSnapshots(): Promise<Snapshot[]> {
  const snapshots = await readAll<Snapshot>(SNAPSHOT_STORE)
  return snapshots.sort((a, b) => b.takenAt.localeCompare(a.takenAt))
}

export async function restoreSnapshot(takenAt: string): Promise<void> {
  const snapshot = (await listSnapshots()).find(item => item.takenAt === takenAt)
  if (!snapshot) throw new Error('Snapshot not found')
  localStorage.setItem(progressKey(), JSON.stringify(snapshot.progress))
  const db = await openDatabase()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).clear()
    snapshot.cards.forEach(card => tx.objectStore(STORE).put(card))
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export function lastBackupAt(): string | null {
  return localStorage.getItem(LAST_BACKUP_KEY)
}

export function markBackupDone(now = new Date()): void {
  localStorage.setItem(LAST_BACKUP_KEY, now.toISOString())
}

/** Ask the browser not to evict our data when the disk gets full. */
export async function keepStoragePersistent(): Promise<void> {
  await navigator.storage?.persist?.().catch(() => false)
}

type WritableFile = { write(data: string): Promise<void>; close(): Promise<void> }
type DirectoryHandle = {
  name: string
  queryPermission?(descriptor: { mode: 'readwrite' }): Promise<PermissionState>
  requestPermission?(descriptor: { mode: 'readwrite' }): Promise<PermissionState>
  getFileHandle(name: string, options?: { create?: boolean }): Promise<{ createWritable(): Promise<WritableFile> }>
}

const AUTO_BACKUP_FILE = 'lingocat-kopia-auto.json'

function directoryPicker() {
  return (window as unknown as { showDirectoryPicker?: (options?: { mode?: string }) => Promise<DirectoryHandle> }).showDirectoryPicker
}

export function canUseBackupFolder(): boolean {
  return Boolean(directoryPicker())
}

async function storedFolder(): Promise<DirectoryHandle | undefined> {
  const records = await readAll<{ id: string; handle: DirectoryHandle }>(HANDLE_STORE)
  return records.find(record => record.id === 'folder')?.handle
}

export async function backupFolderName(): Promise<string | null> {
  return (await storedFolder())?.name ?? null
}

/** Asks for a folder once; the handle is remembered so later saves need no clicks. */
export async function chooseBackupFolder(): Promise<string | null> {
  const picker = directoryPicker()
  if (!picker) return null
  const handle = await picker({ mode: 'readwrite' })
  await writeRecord(HANDLE_STORE, { id: 'folder', handle })
  return handle.name
}

/** Chrome may drop the permission between sessions; this re-asks and needs a user gesture. */
export async function ensureFolderPermission(): Promise<boolean> {
  const handle = await storedFolder()
  if (!handle) return false
  const state = (await handle.queryPermission?.({ mode: 'readwrite' })) ?? 'granted'
  if (state === 'granted') return true
  return ((await handle.requestPermission?.({ mode: 'readwrite' })) ?? 'denied') === 'granted'
}

/** Writes the backup into the chosen folder; returns false when no folder or no permission. */
export async function saveBackupToFolder(): Promise<boolean> {
  const handle = await storedFolder()
  if (!handle) return false
  const state = (await handle.queryPermission?.({ mode: 'readwrite' })) ?? 'granted'
  if (state !== 'granted') return false
  const file = await handle.getFileHandle(AUTO_BACKUP_FILE, { create: true })
  const writable = await file.createWritable()
  await writable.write(JSON.stringify(await createBackup(), null, 2))
  await writable.close()
  markBackupDone()
  return true
}

export function optimizeImage(file: File, maxSize = 512, quality = 0.76): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => {
      const image = new Image()
      image.onerror = () => reject(new Error('Nie udało się odczytać zdjęcia.'))
      image.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(image.width, image.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(image.width * scale))
        canvas.height = Math.max(1, Math.round(image.height * scale))
        canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/webp', quality))
      }
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}
