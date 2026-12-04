import { expect, test } from '../support/fixtures'
import { seedCards, seedProgress } from '../support/helpers'

test.describe('games and review', () => {
  test('the listening game plays a word and checks the Polish translation', async ({ page, speech }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Gry' }).click()
    await page.getByRole('button', { name: /Co słyszysz/ }).click()
    await expect(page.locator('header h1')).toHaveText('Gra: Co słyszysz?')
    await expect.poll(speech.last).toBeTruthy()
    const spoken = await speech.last()
    const translations: Record<string, string> = {
      dog: 'pies',
      cat: 'kot',
      apple: 'jabłko',
      sun: 'słońce',
      book: 'książka',
      car: 'samochód',
    }
    await page.getByRole('button', { name: translations[spoken!], exact: true }).click()
    await expect(page.locator('.answer-correct')).toBeVisible()
    await page.getByRole('button', { name: 'Odtwórz słowo ponownie' }).click()
    await expect.poll(async () => (await speech.words()).length).toBeGreaterThan(1)
  })

  test('a finished review can be restarted without going back to the start screen', async ({ page, profile }) => {
    await page.goto('/')
    await expect(page.locator('main h1')).toBeVisible()
    await seedCards(page, profile.id, [{ id: 'repeat-card', polish: 'pokój', english: 'room', category: 'Dom', emoji: '🛋️' }])
    await page.getByRole('button', { name: /Powtórka/ }).click()
    await page.locator('.flashcard').click()
    await page.getByRole('button', { name: 'Umiem!' }).click()
    await page.getByRole('button', { name: 'Otwórz skrzynię' }).click()
    await page.getByRole('button', { name: 'Super!' }).click()
    await page.getByRole('button', { name: /Jeszcze raz/ }).click()
    await expect(page.locator('.flashcard')).toBeVisible()
    await expect(page.locator('header h1')).toHaveText('Czas na powtórkę')
  })

  /*
   * A child who cannot spell a word does not learn it by being told "try again" forever. On the third
   * miss the word is shown and read out, no point is scored, and the round moves on. The test types
   * something wrong three times rather than twice on purpose: the first two must NOT give it away.
   */
  test('three wrong spellings and the game shows the word', async ({ page, speech }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Gry' }).click()
    await page.getByRole('button', { name: /Napisz słówko/ }).click()

    const polish = (await page.locator('.quiz>h2').textContent())?.replace(/^.*„|”.*$/g, '') || ''
    const answers: Record<string, string> = { pies: 'dog', kot: 'cat', jabłko: 'apple', słońce: 'sun', książka: 'book', samochód: 'car' }
    const correct = answers[polish]
    const input = page.locator('.typing-answer input')

    for (const attempt of [1, 2]) {
      await input.fill(`zle${attempt}`)
      await input.press('Enter')
      await expect(page.locator('.feedback')).toContainText('Jeszcze nie')
      await expect(page.locator('.feedback')).not.toContainText(correct)
    }

    await input.fill('zle3')
    await input.press('Enter')
    await expect(page.locator('.feedback')).toContainText(`Poprawnie jest: „${correct}"`)
    // Not dressed up as a success: the panel used to read POPRAWNA PISOWNIA in green over the giveaway.
    await expect(page.locator('.feedback')).not.toContainText('POPRAWNA PISOWNIA')
    await expect(page.locator('.feedback')).toHaveClass(/revealed/)
    await expect.poll(speech.last).toBe(correct)
    // No point for a word that had to be shown.
    await expect(page.locator('.game-session-header b')).toHaveText('1/6')
  })

  test('a game shows its name, a way back, and keeps the input focused', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Gry' }).click()
    await page.getByRole('button', { name: /Napisz słówko/ }).click()
    await expect(page.locator('header h1')).toHaveText('Gra: Napisz słówko')
    await expect(page.locator('.game-session-header')).toContainText('Napisz słówko')
    await expect(page.getByRole('button', { name: 'Wróć do wyboru gry' })).toBeVisible()
    await expect(page.locator('.typing-answer input')).toBeFocused()
    const polish = (await page.locator('.quiz>h2').textContent())?.replace(/^.*„|”.*$/g, '') || ''
    const answers: Record<string, string> = { pies: 'dog', kot: 'cat', jabłko: 'apple', słońce: 'sun', książka: 'book', samochód: 'car' }
    await page.locator('.typing-answer input').fill(answers[polish])
    await page.locator('.typing-answer input').press('Enter')
    await expect(page.locator('.typing-answer input')).toBeFocused({ timeout: 4500 })
    await page.getByRole('button', { name: 'Wróć do wyboru gry' }).click()
    await expect(page.locator('.game-grid')).toBeVisible()
  })

  test('turning a card over starts the English voice', async ({ page, speech }) => {
    await page.goto('/')
    await page
      .locator('.sidebar')
      .getByRole('button', { name: /Powtórka/ })
      .click()
    await page.locator('.flashcard').click()
    await expect.poll(async () => (await speech.words()).length).toBe(1)
  })

  test('finishing a game always shows the reward chest', async ({ page, profile }) => {
    await seedProgress(page, profile.id)
    await page.goto('/')
    await page.getByRole('button', { name: 'Gry' }).click()
    await page.getByRole('button', { name: /Co widzisz/ }).click()
    // The deck decides how many rounds a game has, so the count is read from the screen.
    const counter = page.locator('.game-session-header>b')
    const rounds = Number((await counter.textContent())!.split('/')[1])
    expect(rounds).toBeGreaterThan(1)
    for (let round = 0; round < rounds; round++) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const available = page.locator('.quiz-options button:not(:disabled)').first()
        await available.click()
        if (await page.locator('.answer-correct').count()) break
      }
      await expect(page.locator('.answer-correct')).toBeVisible()
      if (round < rounds - 1) await expect(counter).toHaveText(`${round + 2}/${rounds}`, { timeout: 4500 })
    }
    await expect(page.locator('.reward-chest')).toBeVisible({ timeout: 5000 })
    await expect(page.locator('.chest-box')).toHaveCSS('background-image', /reward-chest\.png/)
  })

  test('the matching game pairs Polish words with English ones', async ({ page, profile }) => {
    await page.goto('/')
    await seedCards(page, profile.id, [
      { id: 'p1', polish: 'lalka', english: 'doll', emoji: '🪆', category: 'Zabawki' },
      { id: 'p2', polish: 'schody', english: 'stairs', emoji: '🪜', category: 'Dom' },
      { id: 'p3', polish: 'mydło', english: 'soap', emoji: '🧼', category: 'Łazienka' },
    ])
    await page.getByRole('button', { name: 'Gry' }).click()
    await page.getByRole('button', { name: /Dopasuj pary/ }).click()

    await expect(page.locator('.game-session-header b')).toHaveText('0/3')

    // A wrong pair is rejected and neither card stays selected.
    await page.getByTestId('pair-pl-p1').click()
    await page.getByTestId('pair-en-p2').click()
    await expect(page.getByTestId('pair-pl-p1')).toHaveClass(/wrong/)
    await expect(page.locator('.game-session-header b')).toHaveText('0/3')
    // Clicks are ignored while the red flash lasts, so wait for it to clear.
    await expect(page.getByTestId('pair-pl-p1')).not.toHaveClass(/wrong/)

    for (const [index, id] of ['p1', 'p2', 'p3'].entries()) {
      await page.getByTestId(`pair-pl-${id}`).click()
      await page.getByTestId(`pair-en-${id}`).click()
      // The last match ends the round, so the counter is only there for the first two.
      if (index < 2) await expect(page.locator('.game-session-header b')).toHaveText(`${index + 1}/3`)
    }

    // One mistake costs a point: three pairs minus one wrong try.
    await expect(page.getByRole('heading', { name: 'Wynik: 2/3' })).toBeVisible()
  })

  test('duplicate flower cards produce a single correct answer', async ({ page, profile }) => {
    await page.goto('/')
    await expect(page.locator('main h1')).toBeVisible()
    await seedCards(page, profile.id, [
      { id: 'flower-a', polish: 'kwiat', english: 'flower', category: 'Natura', emoji: '🌷' },
      { id: 'flower-b', polish: 'kwiat', english: 'flower', category: 'Natura', emoji: '🌷' },
    ])
    await page.getByRole('button', { name: 'Gry' }).click()
    await page.getByRole('button', { name: /Co widzisz/ }).click()
    await expect(page.locator('.quiz-options button')).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'flower' })).toBeVisible()
    await page.getByRole('button', { name: 'flower' }).click()
    await expect(page.locator('.answer-correct')).toBeVisible()
  })
})
