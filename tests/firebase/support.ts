import { expect, type Page } from '@playwright/test'
import { AUTH_EMAIL_DOMAIN } from '../../src/backend/firebase-config'

/**
 * Shared steps for the cloud tests. The app has no sign-up form on purpose - accounts are made by
 * hand in the Firebase console - so a test account is created straight in the Auth emulator's REST
 * API, which is the emulator's stand-in for that console.
 */
const AUTH_HOST = 'http://127.0.0.1:9099'

export const PASSWORD = 'test-haslo-123'

/** Creates the account behind a nick. The emulator accepts any API key. */
export async function createAccount(nick: string): Promise<void> {
  const response = await fetch(`${AUTH_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=anything`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `${nick}@${AUTH_EMAIL_DOMAIN}`, password: PASSWORD, returnSecureToken: true }),
  })
  if (!response.ok) throw new Error(`could not create ${nick}: ${response.status} ${await response.text()}`)
}

/** Everything the emulators hold, so one test cannot leave an account behind for the next. */
export async function wipeEmulators(): Promise<void> {
  await fetch(`${AUTH_HOST}/emulator/v1/projects/lingocat-app/accounts`, { method: 'DELETE' })
  await fetch('http://127.0.0.1:8080/emulator/v1/projects/lingocat-app/databases/(default)/documents', { method: 'DELETE' })
}

export async function signIn(page: Page, nick: string): Promise<void> {
  await page.goto('/')
  await page.getByLabel('Nick').fill(nick)
  await page.getByLabel('Hasło').fill(PASSWORD)
  await page.getByRole('button', { name: 'Zaczynamy!' }).click()
  await expect(page.locator('.app-shell')).toBeVisible()
}

export async function addCard(page: Page, polish: string): Promise<void> {
  await page.locator('header').getByRole('button', { name: 'Dodaj fiszkę' }).click()
  await page.getByLabel('Po polsku').fill(polish)
  await page.locator('.modal').getByRole('button', { name: 'Dodaj fiszkę' }).click()
  await expect(page.locator('.word-card', { hasText: polish })).toHaveCount(1)
}

/**
 * The app pushes to the cloud 1.5s after the last change, and a failed push is swallowed as "the
 * server is down". Waiting the debounce out is the whole point of these tests: what follows has to
 * observe what actually reached Firestore, not what the first browser still has in memory.
 */
export async function waitForPush(page: Page): Promise<void> {
  await page.waitForTimeout(2500)
}

const FIRESTORE_HOST = 'http://127.0.0.1:8080'

/** Writes coins on the account document the way a console edit would, not through the app. */
export async function setAccountCoins(nick: string, coins: number): Promise<void> {
  const listed = await fetch(`${AUTH_HOST}/emulator/v1/projects/lingocat-app/accounts`)
  if (!listed.ok) throw new Error(`could not list accounts: ${listed.status} ${await listed.text()}`)
  const email = `${nick}@${AUTH_EMAIL_DOMAIN}`
  const uid = ((await listed.json()).users as { localId?: string; email?: string }[] | undefined)?.find(
    user => user.email === email,
  )?.localId
  if (!uid) throw new Error(`no Auth user for ${nick}`)
  const path = `${FIRESTORE_HOST}/v1/projects/lingocat-app/databases/(default)/documents/users/${uid}`
  const response = await fetch(`${path}?updateMask.fieldPaths=progress.coins`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { progress: { mapValue: { fields: { coins: { integerValue: String(coins) } } } } } }),
  })
  if (!response.ok) throw new Error(`could not set coins for ${nick}: ${response.status} ${await response.text()}`)
}
