import { getApps, initializeApp } from 'firebase/app'
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut as endSession, type User } from 'firebase/auth'
import type { Account, AuthGate } from './contract'
import { emailToNick, firebaseConfig, nickToEmail } from './firebase-config'

// firebase.ts has already called initializeApp; a second call for the same config would throw.
const app = getApps()[0] ?? initializeApp(firebaseConfig)
const auth = getAuth(app)

/**
 * Guest mode lives in sessionStorage rather than localStorage on purpose: closing the tab ends it,
 * so a guest never quietly becomes the permanent state of a shared tablet.
 */
const GUEST_KEY = 'lingocat-guest'

const toAccount = (user: User): Account => ({ uid: user.uid, nick: emailToNick(user.email) })

/**
 * Firebase restores a stored session asynchronously, and asking for `currentUser` before it has
 * finished reports nobody. This waits for the first answer, whatever it is, and then stops
 * listening - the app only needs to know who was already signed in when it started.
 */
export function restore(): Promise<Account | null> {
  return new Promise(resolve => {
    const stop = onAuthStateChanged(auth, user => {
      stop()
      resolve(user ? toAccount(user) : null)
    })
  })
}

/** The nick is turned into an address because Firebase logs people in by e-mail; see firebase-config.ts. */
export async function signIn(nick: string, password: string): Promise<Account> {
  const credential = await signInWithEmailAndPassword(auth, nickToEmail(nick), String(password ?? ''))
  leaveGuest()
  return toAccount(credential.user)
}

export async function signOut(): Promise<void> {
  leaveGuest()
  await endSession(auth)
}

export const isGuest = (): boolean => {
  try {
    return sessionStorage.getItem(GUEST_KEY) === '1'
  } catch {
    return false // private browsing refuses sessionStorage; treating that as "not a guest" is safe.
  }
}

export const enterGuest = (): void => {
  try {
    sessionStorage.setItem(GUEST_KEY, '1')
  } catch {
    /* see isGuest */
  }
}

const leaveGuest = () => {
  try {
    sessionStorage.removeItem(GUEST_KEY)
  } catch {
    /* see isGuest */
  }
}

/** Compile-time proof that this module covers the whole gate; see contract.ts. */
const _gate: AuthGate = { restore, signIn, signOut, isGuest, enterGuest }
void _gate
