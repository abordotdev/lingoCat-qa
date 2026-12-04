import { expect, test } from '../support/fixtures'
import { fullProgress, openRewards, seedProgress } from '../support/helpers'

test.describe('the German course', () => {
  test('switching language swaps the whole menu, and switching back restores it', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Niemiecki' }).click()

    await test.step('German shows its lessons and none of the English deck', async () => {
      await expect(page.getByRole('heading', { name: 'Niemiecki przed sprawdzianem' })).toBeVisible()
      await expect(page.getByRole('button', { name: /Powtórka przed sprawdzianem/ })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Moje słówka' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Dodaj fiszkę' })).toHaveCount(0)
    })

    await test.step('English comes back as it was', async () => {
      await page.getByRole('button', { name: 'Angielski' }).click()
      await expect(page.getByRole('button', { name: 'Moje słówka' })).toBeVisible()
    })
  })

  test('the chapter is one pool: one deck, four games, and the white cat shown as the prize', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Niemiecki' }).click()
    await expect(page.getByText('Za zrobioną powtórkę czeka nagroda: nowy, biały kot!')).toBeVisible()
    await expect(page.getByTestId('de-prize').getByRole('img', { name: 'Biały kot' })).toBeVisible()
    for (const name of ['Fiszki', 'Quiz', 'Napisz po niemiecku', 'Co słyszysz?', 'Ułóż zdanie'])
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await expect(page.getByText('Katharina')).toHaveCount(0)
  })

  test('the quiz crosses out a wrong answer and moves on after the right one', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Niemiecki' }).click()
    await page.getByRole('button', { name: /Quiz/ }).click()
    await expect(page.getByText('1/20')).toBeVisible()

    // The round is drawn at random, so the right answer is found by trying the options in turn.
    const options = page.locator('.quiz-options button')
    for (let index = 0; index < (await options.count()); index++) {
      await options.nth(index).click()
      if ((await page.locator('.quiz-options .answer-correct').count()) > 0) break
      await expect(options.nth(index)).toBeDisabled()
      await expect(page.getByText('SPRÓBUJ JESZCZE RAZ')).toBeVisible()
    }
    await expect(page.getByText('2/20')).toBeVisible()
  })

  test('the white cat replaces Mruczek in the room and can be swapped back', async ({ page, profile }) => {
    await seedProgress(page, profile.id, { ownedItems: [...fullProgress.ownedItems, 'cat-snow'], petSkin: 'snow' })
    await openRewards(page)
    const cat = page.getByTestId('pet-room').getByRole('img', { name: 'Mruczek' })

    await expect(cat).toHaveAttribute('src', '/assets/cat-snow.png')
    await expect(page.getByTestId('pet-room').getByTestId('snow-face')).toBeVisible()

    await page.getByTestId('skin-striped').click()
    await expect(cat).toHaveAttribute('src', '/assets/cat.png')
    await expect(page.getByTestId('pet-room').getByTestId('snow-face')).toHaveCount(0)
  })

  test('a squishy bought in the shop is squeezed from the cupboard', async ({ page, profile }) => {
    await seedProgress(page, profile.id)
    await openRewards(page)
    await page.getByTestId('shop-sq-frog').getByRole('button', { name: 'Kup' }).click()
    await page.getByTestId('closet-sq-frog').click()
    await expect(page.getByTestId('squishy-show')).toHaveText('🐸')
  })

  test('a stretchy squishy is pulled long instead of squashed, and the cube goes through the rainbow', async ({ page, profile }) => {
    await seedProgress(page, profile.id)
    await openRewards(page)
    await page.getByTestId('shop-sq-cube').getByRole('button', { name: 'Kup' }).click()
    await page.getByTestId('closet-sq-cube').click()
    await expect(page.getByTestId('squishy-show')).toHaveClass(/squishy-stretch/)
    await expect(page.getByTestId('squishy-show')).toHaveClass(/squishy-rainbow/)
  })

  test('the butter squishy says "płakał, płakał" when squeezed', async ({ page, profile, speech }) => {
    await seedProgress(page, profile.id)
    await openRewards(page)
    await page.getByTestId('shop-sq-butter').getByRole('button', { name: 'Kup' }).click()
    await page.getByTestId('closet-sq-butter').click()
    await expect.poll(() => speech.last()).toBe('płakał, płakał')
  })

  test('a squishy that is out is squeezed again by tapping it', async ({ page, profile, speech }) => {
    await seedProgress(page, profile.id)
    await openRewards(page)
    await page.getByTestId('shop-sq-butter').getByRole('button', { name: 'Kup' }).click()
    await page.getByTestId('closet-sq-butter').click()
    await expect.poll(async () => (await speech.words()).filter(word => word === 'płakał, płakał').length).toBe(1)
    // The squishy rides on the cat, which sways the whole time (pet-idle), so it is never "stable" to Playwright.
    const squishy = page.getByRole('button', { name: 'Ściśnij gniotka' })
    await squishy.click({ force: true })
    await squishy.click({ force: true })
    await expect.poll(async () => (await speech.words()).filter(word => word === 'płakał, płakał').length).toBe(3)
  })
})
