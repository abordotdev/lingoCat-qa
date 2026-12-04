import { initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  initializeFirestore,
  orderBy,
  query,
  setDoc,
  writeBatch,
  type WriteBatch,
} from 'firebase/firestore'
import { snapshotsToDrop } from '../domain/backup'
import { SNAPSHOT_LIMIT } from '../storage'
import type { Card, Progress } from '../types'
import type { Backend, Profile, ProfileState, ServerBackup } from './contract'
import { emailToNick, firebaseConfig } from './firebase-config'

export type { Profile, ProfileState, ServerBackup }

const app = initializeApp(firebaseConfig)
const auth = getAuth(app)
/*
 * initializeFirestore rather than the plain getter, for ignoreUndefinedProperties. Card and Progress
 * are mostly optional fields, and Firestore refuses a whole document that holds a single undefined
 * value - which the app then swallowed as "the server is down" and quietly stopped syncing.
 */
const db = initializeFirestore(app, { ignoreUndefinedProperties: true })

/*
 * One document per card, deliberately. Cards can carry a photo the child took, stored inline as a
 * base64 data URL of roughly 30-80 kB, and a Firestore document may not exceed 1 MB. Everything in
 * one document would start refusing writes at around twenty photos.
 */
const cardsOf = (uid: string) => collection(db, 'users', uid, 'cards')
const snapshotsOf = (uid: string) => collection(db, 'users', uid, 'snapshots')

/** A batch tops out at 500 operations, so long decks are committed in pieces. */
const BATCH_LIMIT = 400

function requireUser(id: string) {
  const user = auth.currentUser
  if (!user) throw new Error('Not signed in.')
  // The security rules refuse this anyway; failing here makes the reason obvious in the console.
  if (user.uid !== id) throw new Error(`Signed in as ${user.uid}, refusing to touch ${id}.`)
  return user
}

async function commitAll(operations: Array<(batch: WriteBatch) => void>) {
  for (let start = 0; start < operations.length; start += BATCH_LIMIT) {
    const batch = writeBatch(db)
    operations.slice(start, start + BATCH_LIMIT).forEach(apply => apply(batch))
    await batch.commit()
  }
}

/** profileId is who the card belongs to, which the path already says; storing it again would drift. */
const forStorage = ({ profileId: _profileId, id: _id, ...card }: Card) => card

/**
 * Whether the state can be synced at all. For this backend that means "somebody is signed in":
 * a guest keeps playing on browser storage, exactly as the app already does when the local server
 * is down.
 */
export async function isServerUp(): Promise<boolean> {
  return !!auth.currentUser
}

/** An account is one learner, so the list is the signed-in person or nobody. */
export async function listProfiles(): Promise<Profile[]> {
  const user = auth.currentUser
  if (!user) return []
  const stored = (await getDoc(doc(db, 'users', user.uid))).data() ?? {}
  return [
    {
      id: user.uid,
      name: emailToNick(user.email),
      createdAt: (stored.createdAt as string) ?? '',
      updatedAt: (stored.updatedAt as string) ?? '',
    },
  ]
}

/** There is no sign-up form on purpose: accounts are made by hand in the Firebase console. */
export async function createProfile(_name: string): Promise<Profile> {
  throw new Error('Accounts are created in the Firebase console, not from the app.')
}

export async function fetchState(id: string): Promise<ProfileState> {
  const user = requireUser(id)
  const [stored, cards] = await Promise.all([getDoc(doc(db, 'users', id)), getDocs(cardsOf(id))])
  const data = stored.data() ?? {}
  return {
    profile: {
      id,
      name: emailToNick(user.email),
      createdAt: (data.createdAt as string) ?? '',
      updatedAt: (data.updatedAt as string) ?? '',
    },
    progress: (data.progress ?? {}) as Progress,
    cards: cards.docs.map(entry => ({ ...(entry.data() as Card), id: entry.id, profileId: id })),
  }
}

export async function pushState(id: string, progress: Progress, cards: Card[]): Promise<ProfileState> {
  const user = requireUser(id)
  const now = new Date().toISOString()
  const existing = await getDocs(cardsOf(id))
  const wanted = new Set(cards.map(card => card.id))

  const operations: Array<(batch: WriteBatch) => void> = [
    batch => batch.set(doc(db, 'users', id), { progress, updatedAt: now, createdAt: now, nick: emailToNick(user.email) }, { merge: true }),
    // A card the child deleted has to go from the cloud too, or the next fetch brings it back.
    ...existing.docs.filter(entry => !wanted.has(entry.id)).map(entry => (batch: WriteBatch) => batch.delete(entry.ref)),
    ...cards.map(card => (batch: WriteBatch) => batch.set(doc(cardsOf(id), card.id), forStorage(card))),
  ]
  await commitAll(operations)
  return fetchState(id)
}

export async function listServerBackups(id: string): Promise<ServerBackup[]> {
  requireUser(id)
  const stored = await getDocs(query(snapshotsOf(id), orderBy('takenAt', 'desc')))
  return stored.docs.map(entry => ({ id: entry.id, takenAt: entry.data().takenAt as string }))
}

/**
 * The once-a-day rule lives in App.tsx, which asks `needsSnapshot` before calling this, so the job
 * here is only to take the copy and drop whatever falls past the limit.
 *
 * Photos are left out of a snapshot: the whole deck goes into one document, and a handful of
 * base64 images would push it over the 1 MB ceiling. Restoring brings back the words, the levels
 * and the progress; a photo the child added would have to be picked again.
 */
export async function createServerBackup(id: string): Promise<ServerBackup> {
  requireUser(id)
  const state = await fetchState(id)
  const takenAt = new Date().toISOString()
  const entry = doc(snapshotsOf(id))
  await setDoc(entry, {
    takenAt,
    progress: state.progress,
    cards: state.cards.map(({ image: _image, ...card }) => card),
  })

  const kept = await listServerBackups(id)
  const drop = new Set(
    snapshotsToDrop(
      kept.map(item => item.takenAt),
      SNAPSHOT_LIMIT,
    ),
  )
  await Promise.all(kept.filter(item => drop.has(item.takenAt)).map(item => deleteDoc(doc(snapshotsOf(id), item.id))))

  return { id: entry.id, takenAt }
}

export async function restoreServerBackup(id: string, backupId: string): Promise<{ restored: string; cards: number }> {
  requireUser(id)
  const stored = await getDoc(doc(snapshotsOf(id), backupId))
  if (!stored.exists()) throw new Error(`No such backup: ${backupId}`)
  const data = stored.data()
  const cards = (data.cards ?? []) as Card[]
  await pushState(id, (data.progress ?? {}) as Progress, cards)
  return { restored: data.takenAt as string, cards: cards.length }
}

/** The cloud holds several families, so the app has to know whose data it is asking for. */
export const NEEDS_LOGIN = true

/** Compile-time proof that this module covers the whole contract; see contract.ts. */
const _contract: Backend = {
  NEEDS_LOGIN,
  isServerUp,
  listProfiles,
  createProfile,
  fetchState,
  pushState,
  listServerBackups,
  createServerBackup,
  restoreServerBackup,
}
void _contract
