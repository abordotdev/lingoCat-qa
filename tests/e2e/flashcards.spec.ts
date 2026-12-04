import { expect, test } from '../support/fixtures'
import { openCardForm, saveCardForm, seedCards } from '../support/helpers'

test.describe('flashcards', () => {
  test('adds a card and lands in the library', async ({ page }) => {
    await page.goto('/')
    await openCardForm(page)
    await page.getByLabel('Po polsku').fill('ciasto')
    await expect(page.getByLabel('Po angielsku')).toHaveValue('cake')
    await expect(page.getByLabel(/Dział dobierany/)).toHaveValue('Jedzenie')
    await saveCardForm(page)
    await expect(page.getByText('cake', { exact: true })).toBeVisible()
  })

  test('changing the Polish word re-reads the translation, and says so when no icon is free', async ({ page }) => {
    await page.goto('/')
    await openCardForm(page)
    await page.getByLabel('Po polsku').fill('pies')
    await expect(page.getByLabel('Po angielsku')).toHaveValue('dog')
    await expect(page.locator('.auto-emoji')).toContainText('🐶')

    /*
     * One icon belongs to one word, so a word that would have to borrow a taken one gets none and
     * the form says as much - the child then picks a picture themselves. Both of these lost theirs
     * to a better fit: the frying pan wears the pan icon, the sofa wears the sofa.
     */
    await page.getByLabel('Po polsku').fill('kuchnia')
    await expect(page.getByLabel('Po angielsku')).toHaveValue('kitchen')
    await expect(page.locator('.auto-emoji')).toContainText('Nie znalazłam ikony')

    await page.getByLabel('Po polsku').fill('pokój')
    await expect(page.getByLabel('Po angielsku')).toHaveValue('room')
    await expect(page.locator('.auto-emoji')).toContainText('Nie znalazłam ikony')
  })

  test('recognises school vocabulary from several categories', async ({ page }) => {
    await page.goto('/')
    await openCardForm(page)
    const cases = [
      ['różowy', 'pink', 'Kolory', '🩷'],
      ['chomik', 'hamster', 'Zwierzęta', '🐹'],
      ['tańczyć', 'dance', 'Czynności', '💃'],
    ]
    for (const [polish, english, category, emoji] of cases) {
      await page.getByLabel('Po polsku').fill(polish)
      await expect(page.getByLabel('Po angielsku')).toHaveValue(english)
      await expect(page.getByLabel(/Dział dobierany/)).toHaveValue(category)
      await expect(page.locator('.auto-emoji')).toContainText(emoji)
    }
  })

  test('recognises spaghettini and doughnut, each with the icon it owns', async ({ page }) => {
    await page.goto('/')
    await openCardForm(page)
    await page.getByLabel('Po polsku').fill('spaghettini')
    await expect(page.getByLabel('Po angielsku')).toHaveValue('spaghettini')
    // The plate of pasta went to "makaron"; spaghettini has the bowl. tests/unit/vocabulary.test.ts agrees.
    await expect(page.locator('.auto-emoji')).toContainText('🍜')
    await page.getByLabel('Po polsku').fill('pączek')
    await expect(page.getByLabel('Po angielsku')).toHaveValue('doughnut')
    await expect(page.locator('.auto-emoji')).toContainText('🍩')
  })

  test('lets the child save their own translation instead of the suggestion', async ({ page }) => {
    await page.goto('/')
    await openCardForm(page)
    await page.getByLabel('Po polsku').fill('pisak')
    await expect(page.getByLabel('Po angielsku')).toHaveValue('felt-tip pen')
    await page.getByLabel('Po angielsku').fill('marker')
    await saveCardForm(page)
    await expect(page.getByText('marker', { exact: true })).toBeVisible()
  })

  test('edits an existing card without losing the learning progress', async ({ page, profile }) => {
    await page.goto('/')
    await seedCards(page, profile.id, [
      { id: 'do-edycji', polish: 'pisak', english: 'felt-tip pen', category: 'Szkoła', emoji: '🖊️', level: 3 },
    ])
    await page.getByRole('button', { name: 'Moje słówka' }).click()

    await page.getByTestId('edit-do-edycji').click()
    await expect(page.getByRole('heading', { name: 'Popraw słówko' })).toBeVisible()
    await expect(page.getByLabel('Po polsku')).toHaveValue('pisak')

    await page.getByLabel('Po angielsku').fill('marker')
    await page.locator('.modal').getByRole('button', { name: 'Zapisz zmiany' }).click()

    await expect(page.getByText('marker', { exact: true })).toBeVisible()
    await expect(page.getByText('felt-tip pen')).toHaveCount(0)
    const saved = await page.evaluate(async () => {
      const db = await new Promise<IDBDatabase>(resolve => {
        const request = indexedDB.open('lingocat-db')
        request.onsuccess = () => resolve(request.result)
      })
      return new Promise<{ english: string; level: number }>(resolve => {
        const request = db.transaction('cards').objectStore('cards').get('do-edycji')
        request.onsuccess = () => resolve(request.result)
      })
    })
    expect(saved.english).toBe('marker')
    expect(saved.level).toBe(3)
  })

  test('blocks adding a card that already exists', async ({ page }) => {
    await page.goto('/')
    await openCardForm(page)
    await page.getByLabel('Po polsku').fill('pies')
    await expect(page.getByRole('alert')).toContainText('Ta fiszka już jest w bazie: pies — dog')
    await expect(page.locator('.modal').getByRole('button', { name: 'Fiszka już istnieje' })).toBeDisabled()
  })

  /*
   * The set is a free text field, so the only thing between "Sprawdzian - dom" and a second set that
   * differs by one character is the child retyping it exactly.
   *
   * This asserted the <datalist> options existed in the DOM, and passed while the feature was in
   * practice invisible: a datalist has no affordance, so nothing appears until you happen to type the
   * first letters of a set you already have - and someone typing a name from memory never finds out
   * they did not have to. The sets are buttons now and the test presses one, which is the thing that
   * was actually broken.
   */
  test('every set already in use can be picked when the next card is added', async ({ page }) => {
    await page.goto('/')

    await openCardForm(page)
    await page.getByLabel('Po polsku').fill('kuchnia')
    await page.getByLabel('Zestaw do nauki').fill('Sprawdzian – dom')
    await saveCardForm(page)

    await openCardForm(page)
    await page.getByLabel('Po polsku').fill('ogród')
    await page.getByLabel('Zestaw do nauki').fill('Kartkówka – ogród')
    await saveCardForm(page)

    await openCardForm(page)
    // Empty to start with: the field no longer carries the last set into the next card.
    await expect(page.getByLabel('Zestaw do nauki')).toHaveValue('')

    const offered = page.getByTestId('known-sets').getByRole('button')
    await expect(offered).toHaveText(['Kartkówka – ogród', 'Sprawdzian – dom'])

    await offered.filter({ hasText: 'Sprawdzian' }).click()
    await expect(page.getByLabel('Zestaw do nauki')).toHaveValue('Sprawdzian – dom')

    // Pressing the chosen one again lets go of it, so a card can be left out of every set.
    await offered.filter({ hasText: 'Sprawdzian' }).click()
    await expect(page.getByLabel('Zestaw do nauki')).toHaveValue('')
  })

  test('a card is not deleted until the question is answered', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Moje słówka' }).click()
    const card = page.locator('.word-card', { hasText: 'pies' })
    await expect(card).toHaveCount(1)

    await page.getByRole('button', { name: 'Usuń: pies' }).click()
    await expect(page.getByRole('alertdialog')).toContainText('Usunąć fiszkę „pies"?')
    await page.getByRole('button', { name: 'Zostaw' }).click()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    await expect(card).toHaveCount(1)

    await page.getByRole('button', { name: 'Usuń: pies' }).click()
    await page.getByRole('button', { name: 'Usuń fiszkę' }).click()
    await expect(card).toHaveCount(0)
  })

  test('a study set narrows the material in review and games', async ({ page }) => {
    await page.goto('/')
    await openCardForm(page)
    await page.getByLabel('Po polsku').fill('kuchnia')
    await page.getByLabel('Zestaw do nauki').fill('Sprawdzian – dom')
    await saveCardForm(page)
    await page.getByRole('button', { name: /Powtórka/ }).click()
    await page.getByLabel('Zakres materiału').selectOption({ label: 'Sprawdzian – dom' })
    await expect(page.locator('.study-scope')).toContainText('1 fiszka')
    await expect(page.locator('.flashcard')).toContainText('kuchnia')
    await page.getByRole('button', { name: 'Gry' }).click()
    await expect(page.getByLabel('Zakres materiału')).toHaveValue('set:Sprawdzian – dom')
    /*
     * "kuchnia" is one of the words the dictionary has no free icon for, so its card carries the shared
     * fallback note and the picture game has nothing it could ask about. The tile says so rather than
     * opening on an empty round. The set still narrows the material, which the counter shows.
     */
    await expect(page.getByRole('button', { name: /Co widzisz/ })).toBeDisabled()
    await page.getByRole('button', { name: /Napisz słówko/ }).click()
    await expect(page.locator('.game-session-header b')).toHaveText('1/1')
    await expect(page.locator('.quiz')).toContainText('kuchnia')
  })
})
