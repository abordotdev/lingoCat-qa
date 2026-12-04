import type { Account, AuthGate } from './contract'

/*
 * The local build never asks who is playing. The server runs on this computer, for this family, and
 * there is nobody to tell apart - so this module answers "no login here" and does nothing else.
 * It exists so App.tsx can call the same functions in both builds without knowing which one it is
 * running in, and so the Firebase SDK stays out of the local bundle entirely.
 */

export const restore = async (): Promise<Account | null> => null

export const signIn = async (_nick: string, _password: string): Promise<Account> => {
  throw new Error('The local build has no login; @auth resolves to auth-none.ts here.')
}

export const signOut = async (): Promise<void> => {}

export const isGuest = (): boolean => false

export const enterGuest = (): void => {}

/** Compile-time proof that this module covers the whole gate; see contract.ts. */
const _gate: AuthGate = { restore, signIn, signOut, isGuest, enterGuest }
void _gate
