import type { Card, Progress } from '../types'
import type { Backend, Profile, ProfileState, ServerBackup } from './contract'

export type { Profile, ProfileState, ServerBackup }

/** Every call is short-circuited by a timeout: the app must never hang because the server is down. */
async function call<T>(path: string, options: RequestInit = {}, timeoutMs = 4000): Promise<T> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(`/api${path}`, {
      ...options,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    })
    if (!response.ok) throw new Error(`API ${response.status}: ${path}`)
    return response.status === 204 ? (undefined as T) : ((await response.json()) as T)
  } finally {
    window.clearTimeout(timer)
  }
}

export async function isServerUp(): Promise<boolean> {
  try {
    await call('/health', {}, 1500)
    return true
  } catch {
    return false
  }
}

export const listProfiles = () => call<Profile[]>('/profiles')

export const createProfile = (name: string) => call<Profile>('/profiles', { method: 'POST', body: JSON.stringify({ name }) })

export const fetchState = (id: string) => call<ProfileState>(`/profiles/${id}/state`)

export const listServerBackups = (id: string) => call<ServerBackup[]>(`/profiles/${id}/backups`)

export const createServerBackup = (id: string) => call<ServerBackup>(`/profiles/${id}/backups`, { method: 'POST', body: '{}' })

export const restoreServerBackup = (id: string, backupId: string) =>
  call<{ restored: string; cards: number }>(`/profiles/${id}/backups/${backupId}/restore`, { method: 'POST', body: '{}' })

export const pushState = (id: string, progress: Progress, cards: Card[]) =>
  call<ProfileState>(`/profiles/${id}/state`, {
    method: 'PUT',
    body: JSON.stringify({ progress, cards: cards.map(({ profileId: _profileId, ...card }) => card) }),
  })

/** The server runs on this computer for this family, so there is nobody to tell apart. */
export const NEEDS_LOGIN = false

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
