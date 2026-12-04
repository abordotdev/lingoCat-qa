import { expect, test } from '../support/fixtures'

test.describe('navigation and settings', () => {
  test('opens every main tab', async ({ page }) => {
    await page.goto('/')
    for (const name of ['Moje słówka', 'Powtórka', 'Gry', 'Nagrody', 'Ustawienia']) {
      await page
        .locator('.sidebar')
        .getByRole('button', { name: new RegExp(name) })
        .click({ force: true })
      await expect(page.locator('main h1')).toBeVisible()
    }
  })

  test('settings offer a voice picker and a voice sample', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Ustawienia' }).click()
    // One picker and one sample button for the English voice, and the same for the German voice.
    await expect(page.getByRole('combobox')).toHaveCount(2)
    await expect(page.getByLabel('Niemiecki głos')).toBeVisible()
    await expect(page.getByRole('button', { name: /Posłuchaj próbki/ })).toHaveCount(2)
  })
})
