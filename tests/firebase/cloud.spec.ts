import { expect, test } from '@playwright/test'
import { addCard, createAccount, PASSWORD, setAccountCoins, signIn, waitForPush, wipeEmulators } from './support'

/**
 * The cloud build, against the emulators.
 *
 * Everything else in the suite runs on the household build, where `local.ts` and `auth-none.ts` are
 * substituted for the two cloud modules - so 256 lines of the code the children actually run had no
 * test at all. The failure that matters is silent: a rejected write is caught as "the server is down",
 * the app carries on looking healthy, and nothing reaches the database. That happened once already,
 * over a missing `ignoreUndefinedProperties`, and was found by hand in production.
 *
 * Every test here therefore checks the second browser, never the first. What one browser shows proves
 * only what is in its own memory.
 */
test.describe('the cloud build', () => {
  test.beforeEach(async () => wipeEmulators())

  test('a card written in one browser is in the account on another', async ({ page, browser }) => {
    await createAccount('ala')
    await signIn(page, 'ala')
    await addCard(page, 'kuchnia')
    await waitForPush(page)

    // A different browser: nothing of the first one's IndexedDB or Local Storage comes with it.
    const second = await browser.newContext()
    const other = await second.newPage()
    await signIn(other, 'ala')
    await other.getByRole('button', { name: 'Moje słówka' }).click()
    await expect(other.locator('.word-card', { hasText: 'kuchnia' })).toHaveCount(1)
    await second.close()
  })

  test('what the cat is wearing travels with the account', async ({ page, browser }) => {
    await createAccount('ala')
    await signIn(page, 'ala')
    await page.getByRole('button', { name: 'Nagrody' }).click()
    await page.getByTestId('pet-room').waitFor()
    const before = await page.locator('.coin-purse').textContent()
    await waitForPush(page)

    const second = await browser.newContext()
    const other = await second.newPage()
    await signIn(other, 'ala')
    await other.getByRole('button', { name: 'Nagrody' }).click()
    await other.getByTestId('pet-room').waitFor()
    await expect(other.locator('.coin-purse')).toHaveText(before ?? '')
    await second.close()
  })

  test('another account does not get those cards', async ({ page, browser }) => {
    await createAccount('ala')
    await createAccount('ola')
    await signIn(page, 'ala')
    await addCard(page, 'kuchnia')
    await waitForPush(page)

    const second = await browser.newContext()
    const other = await second.newPage()
    await signIn(other, 'ola')
    await other.getByRole('button', { name: 'Moje słówka' }).click()
    // Ola has the starter deck, so the assertion is about Ala's word specifically, not about emptiness.
    await expect(other.locator('.word-card', { hasText: 'pies' })).toHaveCount(1)
    await expect(other.locator('.word-card', { hasText: 'kuchnia' })).toHaveCount(0)
    await second.close()
  })

  /* 'kuchnia' rather than an invented word: the form fills English from the dictionary and cannot be
   * saved without it, so a word the dictionary does not know never gets as far as the cloud. */
  test('a guest keeps their cards off the account', async ({ page, browser }) => {
    await createAccount('ala')
    await page.goto('/')
    await page.getByRole('button', { name: 'Wejdź jako gość' }).click()
    await expect(page.locator('.app-shell')).toBeVisible()
    /*
     * A guest has no nick, so the app asks for a name before it lets anyone at the cards - a signed-in
     * child never sees this, which is why only this test has to answer it.
     */
    await page.getByLabel('Imię').fill('Gość')
    await page.getByRole('button', { name: 'Zaczynamy!' }).click()
    await addCard(page, 'kuchnia')
    await waitForPush(page)

    const second = await browser.newContext()
    const other = await second.newPage()
    await signIn(other, 'ala')
    await other.getByRole('button', { name: 'Moje słówka' }).click()
    await expect(other.locator('.word-card', { hasText: 'kuchnia' })).toHaveCount(0)
    await second.close()
  })

  test('signing out returns to the login gate', async ({ page }) => {
    await createAccount('ala')
    await signIn(page, 'ala')
    await page.getByRole('button', { name: 'Ustawienia' }).click()
    await page.getByRole('button', { name: 'Wyloguj' }).click()
    await expect(page.getByRole('heading', { name: 'Kto dziś gra?' })).toBeVisible()
    await expect(page.locator('.app-shell')).toHaveCount(0)
  })

  test('Odśwież takes the coins from the account', async ({ page }) => {
    await createAccount('ala')
    await signIn(page, 'ala')
    await waitForPush(page)
    await setAccountCoins('ala', 1003)
    await page.getByRole('button', { name: 'Odśwież' }).click()
    await expect(page.getByRole('heading', { name: /Cześć/ })).toBeVisible()
    await page.getByRole('button', { name: 'Nagrody' }).click()
    await expect(page.locator('.coin-purse')).toHaveText('⭐ 1003')
  })

  test('signing out then in takes the coins from the account', async ({ page }) => {
    await createAccount('ala')
    await signIn(page, 'ala')
    await waitForPush(page)
    await setAccountCoins('ala', 1003)
    await page.getByRole('button', { name: 'Ustawienia' }).click()
    await page.getByRole('button', { name: 'Wyloguj' }).click()
    await expect(page.getByRole('heading', { name: 'Kto dziś gra?' })).toBeVisible()
    await signIn(page, 'ala')
    await page.getByRole('button', { name: 'Nagrody' }).click()
    await expect(page.locator('.coin-purse')).toHaveText('⭐ 1003')
  })

  test('a wrong password is refused and says so', async ({ page }) => {
    await createAccount('ala')
    await page.goto('/')
    await page.getByLabel('Nick').fill('ala')
    await page.getByLabel('Hasło').fill(`${PASSWORD}-nie-to`)
    await page.getByRole('button', { name: 'Zaczynamy!' }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(page.locator('.app-shell')).toHaveCount(0)
  })
})
