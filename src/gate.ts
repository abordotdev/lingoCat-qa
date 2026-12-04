/*
 * A shared passphrase in front of the whole site, for the web build only.
 *
 * It is not what protects anybody's data - firestore.rules does that, and no account can be created
 * from the app anyway. The gate does one narrower job: it keeps the address from being something a
 * stranger can simply open and look at.
 *
 * Only the SHA-256 hash lives here. That is enough to check an answer and not enough to recover the
 * passphrase, which matters because this file is committed and public.
 *
 * Set or change it with:  npm run gate:set "the passphrase"
 * An empty hash means no gate at all, which is the state until somebody sets one.
 */
export const GATE_HASH = ''

/** Storing the hash rather than a flag means changing the passphrase locks everybody out again. */
const GATE_KEY = 'lingocat-gate'

export async function digest(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

/** Never in the way while working: the gate exists for the public address, not for this machine. */
export function gateRequired(): boolean {
  if (!GATE_HASH) return false
  return !['localhost', '127.0.0.1', ''].includes(location.hostname)
}

export function isUnlocked(): boolean {
  if (!gateRequired()) return true
  try {
    return localStorage.getItem(GATE_KEY) === GATE_HASH
  } catch {
    return false
  }
}

/** Unlocking is remembered per device, so the passphrase is typed once and not at every visit. */
export async function tryUnlock(passphrase: string): Promise<boolean> {
  if ((await digest(String(passphrase ?? ''))) !== GATE_HASH) return false
  try {
    localStorage.setItem(GATE_KEY, GATE_HASH)
  } catch {
    /* private browsing: they get in now and will be asked again next time */
  }
  return true
}
