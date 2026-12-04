import type { Card, Progress } from '../types'

export type Profile = { id: string; name: string; createdAt: string; updatedAt: string }
export type ProfileState = { profile: Profile; progress: Progress; cards: Card[] }
export type ServerBackup = { id: string; takenAt: string }

/**
 * Everything the app is allowed to know about where its data lives. Both backends - the local
 * Fastify server and the hosted one - declare `const _contract: Backend = { ... }` at the bottom of
 * the file, so leaving a function out or changing its shape is a compile error rather than a bug
 * someone finds on a tablet.
 *
 * Two rules hold for every implementation:
 *   - it never throws to say "no connection". `isServerUp` answers that question, and the others
 *     are allowed to fail only for real problems, because the app keeps playing either way.
 *   - `pushState` is the whole state, not a patch. Cards missing from the list are deleted.
 */
export type Backend = {
  /** Whether the app has to ask who this is before it can sync. The local server trusts the machine. */
  NEEDS_LOGIN: boolean
  isServerUp(): Promise<boolean>
  listProfiles(): Promise<Profile[]>
  createProfile(name: string): Promise<Profile>
  fetchState(id: string): Promise<ProfileState>
  pushState(id: string, progress: Progress, cards: Card[]): Promise<ProfileState>
  listServerBackups(id: string): Promise<ServerBackup[]>
  createServerBackup(id: string): Promise<ServerBackup>
  restoreServerBackup(id: string, backupId: string): Promise<{ restored: string; cards: number }>
}

/** Who is playing, for a backend that serves more than one household. */
export type Account = { uid: string; nick: string }

/**
 * The login gate. Split from Backend because only one build has a login at all, and the alias
 * @auth decides which implementation ships - that is what keeps the Firebase SDK out of the local
 * bundle rather than merely unused in it.
 */
export type AuthGate = {
  /** Waits for the stored session to be restored, or for the answer that there is none. */
  restore(): Promise<Account | null>
  signIn(nick: string, password: string): Promise<Account>
  signOut(): Promise<void>
  /** A guest plays on browser storage alone and syncs nothing. */
  isGuest(): boolean
  enterGuest(): void
}
