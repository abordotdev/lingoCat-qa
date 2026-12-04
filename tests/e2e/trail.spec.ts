import { readFileSync } from 'node:fs'
import { encodeFriend } from '../../src/domain/friendCode'
import { TRAIL_PACKS } from '../../src/domain/trail'
import { expect, test } from '../support/fixtures'
import { seedProgress } from '../support/helpers'

/*
 * Read rather than imported: Playwright's loader wants an import attribute on a JSON module and the
 * project's tsconfig does not allow one, so a plain read keeps this file working under both.
 */
const dictionary = JSON.parse(readFileSync(new URL('../../src/data/dictionary.json', import.meta.url), 'utf8')) as {
  pl: string
  en: string
}[]

/** The English the test expects, straight from the dictionary the trail builds its cards from. */
const english = (polish: string): string => {
  const word = dictionary.find(entry => entry.pl === polish)
  if (!word) throw new Error(`słowa "${polish}" nie ma w słowniku`)
  return word.en.toLowerCase()
}

/** The sidebar, not the buttons on the trail - both say "Gry" now. */
const navTo = (page: import('@playwright/test').Page, label: string) => page.locator('nav').getByRole('button', { name: label }).click()

const openTrail = async (page: import('@playwright/test').Page) => {
  await page.goto('/')
  await expect(page.locator('main h1')).toBeVisible()
  await page.getByTestId('trail-card').click()
  await expect(page.getByTestId('stop-0')).toBeVisible()
}

/** Writes every word of a pack correctly, in whatever order the test asks for them. */
const passTheTest = async (page: import('@playwright/test').Page, stop: number) => {
  for (let step = 0; step < TRAIL_PACKS[stop].length; step++) {
    const asked = await page.locator('.trail-test h2').textContent()
    await page.getByTestId('test-answer').fill(english(asked ?? ''))
    await page.getByTestId('test-check').click()
  }
}

test.describe('the autumn trail', () => {
  test.beforeEach(async ({ page, profile }) => {
    await seedProgress(page, profile.id)
  })

  test('a stop hands over its pack, takes the test and pays the prize', async ({ page }) => {
    await openTrail(page)

    await test.step('only the first stop is open, and every prize is on show', async () => {
      await expect(page.getByTestId('stop-0')).toHaveClass(/trail-open/)
      await expect(page.getByTestId('stop-1')).toHaveClass(/trail-locked/)
      await expect(page.getByTestId('stop-7')).toContainText('Czapka czarownicy')
    })

    await test.step('starting the stop drops ten cards in and points the learning at them', async () => {
      await page.getByTestId('trail-start').click()
      await page.getByTestId('trail-games').click()
      await expect(page.getByLabel('Zakres materiału')).toHaveValue('set:Jesień 1')
      await expect(page.locator('.study-scope span').last()).toHaveText('10 fiszek')
      await navTo(page, 'Start')
    })

    /*
     * The rule the whole test rests on. A miss must not end the test and must not skip the word: it
     * goes to the back of the queue, the counter does not move, and the spelling is shown - the child
     * has to write it correctly later anyway.
     */
    await test.step('a wrong answer costs a place in the queue and nothing else', async () => {
      await page.getByTestId('trail-card').click()
      await page.getByTestId('trail-test').click()
      const asked = await page.locator('.trail-test h2').textContent()
      await page.getByTestId('test-answer').fill('zupelnie-nie-to')
      await page.getByTestId('test-check').click()
      await expect(page.locator('.trail-test-top span')).toHaveText('0 z 10')
      await expect(page.getByTestId('test-verdict')).toContainText(english(asked ?? ''))
      await expect(page.locator('.trail-test h2')).not.toHaveText(asked ?? '')
    })

    await test.step('ten right answers pass the stop and put the prize in the wardrobe', async () => {
      await passTheTest(page, 0)
      await page.getByTestId('test-done').click()
      await expect(page.getByTestId('stop-0')).toHaveClass(/trail-passed/)
      await expect(page.getByTestId('stop-1')).toHaveClass(/trail-open/)
      await expect(page.locator('.trail-top p')).toContainText('Czapka z pomponem')
      await navTo(page, 'Nagrody')
      await expect(page.getByTestId('closet-a_wreath')).toBeVisible()
    })

    /*
     * One stop, one piece of clothing. The wardrobe is where this can go wrong without anyone
     * noticing: a prize handed out too early costs nothing to the code and takes away the whole
     * reason to walk the rest of the trail.
     */
    await test.step('and only that one - the other eleven stay locked away', async () => {
      const stillLocked = [
        'a_bobble',
        'a_collar',
        'a_earmuffs',
        'a_jumper',
        'a_band',
        'a_dots',
        'a_witch',
        'a_crown',
        'a_rowan',
        'a_tailbow',
        'a_mittens',
      ]
      for (const id of stillLocked) await expect(page.getByTestId(`closet-${id}`)).toHaveCount(0)
    })
  })

  /* Kafelek trasy leży poniżej statystyk, więc przy wejściu na tablecie w ogóle go nie widać. */
  test('the violet card points down to the trail and goes there', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('main h1')).toBeVisible()
    await page.getByTestId('hero-trail').click()
    await expect(page.locator('.trail-route')).toBeVisible()
  })

  /*
   * The four for finishing arrive together with the eighth stop's own prize, and not one stop
   * earlier. Walking the trail is checked here from the state rather than by writing eighty words.
   */
  test('the last stop pays its own prize and the four for finishing', async ({ page, profile }) => {
    await seedProgress(page, profile.id, { trailPassed: 7, trailPacks: [0, 1, 2, 3, 4, 5, 6, 7] })
    await openTrail(page)
    await expect(page.getByTestId('stop-7')).toHaveClass(/trail-open/)

    await page.getByTestId('trail-test').click()
    await passTheTest(page, 7)
    await page.getByTestId('test-done').click()

    await expect(page.locator('.trail-top h2')).toHaveText('Cała trasa przeszła!')
    await navTo(page, 'Nagrody')
    for (const id of ['a_witch', 'a_crown', 'a_rowan', 'a_tailbow', 'a_mittens']) {
      await expect(page.getByTestId(`closet-${id}`)).toBeVisible()
    }
  })

  /*
   * Leaving halfway starts the test over. Ten words are a few minutes and there is no limit on
   * attempts, so nothing is lost - and the test cannot be spread over ten days one word at a time,
   * which is what saving the queue would allow.
   */
  test('a test left halfway starts again from the beginning', async ({ page }) => {
    await openTrail(page)
    await page.getByTestId('trail-start').click()
    await page.getByTestId('trail-test').click()

    const asked = await page.locator('.trail-test h2').textContent()
    await page.getByTestId('test-answer').fill(english(asked ?? ''))
    await page.getByTestId('test-check').click()
    await expect(page.locator('.trail-test-top span')).toHaveText('1 z 10')

    await page.getByRole('button', { name: '← Przerwij' }).click()
    await page.getByTestId('trail-test').click()
    await expect(page.locator('.trail-test-top span')).toHaveText('0 z 10')
  })

  /*
   * A right answer used to say nothing at all - the counter moved and that was it - which read as the
   * test not accepting the word. Both answers now leave the same kind of mark and name the word they
   * are about, because by the time it is read the next word is already on the screen.
   */
  test('both a right and a wrong answer say so', async ({ page }) => {
    await openTrail(page)
    await page.getByTestId('trail-start').click()
    await page.getByTestId('trail-test').click()

    const first = await page.locator('.trail-test h2').textContent()
    await page.getByTestId('test-answer').fill(english(first ?? ''))
    await page.getByTestId('test-check').click()
    await expect(page.getByTestId('test-verdict')).toHaveClass(/trail-answer-ok/)
    await expect(page.getByTestId('test-verdict')).toContainText(first ?? '')

    await page.getByTestId('test-answer').fill('zupelnie-nie-to')
    await page.getByTestId('test-check').click()
    await expect(page.getByTestId('test-verdict')).toHaveClass(/trail-answer-no/)
  })

  /*
   * A word written correctly is read out. The child has just spelled it, which is the one moment she
   * is certain to be looking at it, so it is the cheapest place in the whole app to hear how it
   * sounds. A miss stays silent - the point there is the spelling, not the sound.
   */
  test('a word written correctly is read out loud', async ({ page, speech }) => {
    await openTrail(page)
    await page.getByTestId('trail-start').click()
    await page.getByTestId('trail-test').click()

    const asked = await page.locator('.trail-test h2').textContent()
    await page.getByTestId('test-answer').fill(english(asked ?? ''))
    await page.getByTestId('test-check').click()
    await expect.poll(async () => await speech.last()).toBe(english(asked ?? ''))

    const spokenSoFar = (await speech.words()).length
    await page.getByTestId('test-answer').fill('zupelnie-nie-to')
    await page.getByTestId('test-check').click()
    await expect(page.getByTestId('test-verdict')).toHaveClass(/trail-answer-no/)
    expect(await speech.words()).toHaveLength(spokenSoFar)
  })

  /* The four seasonal things were in the shop from the start - in one row with sixty others. */
  test('the seasonal things have a shelf of their own', async ({ page }) => {
    await page.goto('/')
    await navTo(page, 'Nagrody')
    const shelf = page.getByTestId('shop-season')
    await expect(shelf).toBeVisible()
    await expect(shelf.locator('article')).toHaveCount(4)
    await expect(shelf).toContainText('Dynia')
    await expect(page.getByTestId('shop-pumpkin')).toHaveCount(1)
  })

  /*
   * Which words the games use depends on the door the child came through: the trail is about one
   * pack, the home screen is about everything she knows. Before this, whatever was chosen last stuck.
   */
  test('the games follow the way in: the whole deck from home, the pack from the trail', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('main h1')).toBeVisible()
    await page.getByTestId('trail-card').click()
    await page.getByTestId('trail-start').click()
    await page.getByTestId('trail-games').click()
    await expect(page.getByLabel('Zakres materiału')).toHaveValue('set:Jesień 1')

    await navTo(page, 'Start')
    await page.getByRole('button', { name: /Zagraj i poćwicz/ }).click()
    await expect(page.getByLabel('Zakres materiału')).toHaveValue('all')

    // Menu po lewej to ta sama droga co kafelek: prowadzi do całej talii, nie do jednej paczki.
    await navTo(page, 'Start')
    await page.getByTestId('trail-card').click()
    await page.getByTestId('trail-learn').click()
    await expect(page.getByLabel('Zakres materiału')).toHaveValue('set:Jesień 1')
    await navTo(page, 'Gry')
    await expect(page.getByLabel('Zakres materiału')).toHaveValue('all')
    await navTo(page, 'Powtórka')
    await expect(page.getByLabel('Zakres materiału')).toHaveValue('all')
  })

  /* Leaving the trail mid-test must not drop the child back into it - an interrupted test starts over. */
  test('coming back to the trail shows the route, not the test that was left', async ({ page }) => {
    await openTrail(page)
    await page.getByTestId('trail-start').click()
    await page.getByTestId('trail-test').click()
    await expect(page.locator('.trail-test')).toBeVisible()

    await navTo(page, 'Gry')
    await navTo(page, 'Start')
    await page.getByTestId('trail-card').click()

    await expect(page.locator('.trail-route')).toBeVisible()
    await expect(page.locator('.trail-test')).toHaveCount(0)
  })

  test('the prize cannot be bought in the shop', async ({ page }) => {
    await page.goto('/')
    await navTo(page, 'Nagrody')
    await expect(page.getByTestId('shop-crown')).toBeVisible()
    await expect(page.getByTestId('shop-a_wreath')).toHaveCount(0)
  })

  test.describe('racing a friend', () => {
    test('a code pasted out of a message puts her on the trail', async ({ page }) => {
      await openTrail(page)
      const mine = await page.getByTestId('my-code').inputValue()
      const hers = `${mine.split('~')[0]}~Zosia`

      await page.getByTestId('friend-code').fill(`czesc! moj kod to ${hers} pokaz swoj`)
      await page.getByTestId('show-friend').click()

      await expect(page.getByTestId('friend-pin-Zosia')).toBeVisible()
      await expect(page.locator('.trail-friend-list li')).toContainText('przystanek 1 z 8')
    })

    /*
     * The friend on the trail is her cat, not a line of text. The code carries the outfit for exactly
     * this, and without drawing it the whole feature was a sentence saying somebody was somewhere.
     */
    test('she arrives as her cat, wearing what the code carried', async ({ page }) => {
      await openTrail(page)
      await page.getByTestId('friend-code').fill(encodeFriend({ stops: 1, items: ['a_wreath', 'a_jumper'], nick: 'Zosia' }))
      await page.getByTestId('show-friend').click()

      const pin = page.getByTestId('friend-pin-Zosia')
      await expect(pin).toBeVisible()
      await expect(pin.locator('img')).toBeVisible()
      await expect(pin.locator('[data-testid="accessory-a_wreath"]')).toBeVisible()
      await expect(pin.locator('[data-testid="accessory-a_jumper"]')).toBeVisible()
      await expect(page.getByTestId('stop-1')).toContainText('Zosia')
    })

    /*
     * A code is a photograph, so a newer one replaces the older: the same friend must not stand at two
     * stops at once. She is recognised by her nick, because that is all the code carries.
     */
    test('a newer code from the same friend moves her, it does not add a second one', async ({ page }) => {
      await openTrail(page)
      await page.getByTestId('friend-code').fill(encodeFriend({ stops: 1, items: [], nick: 'Zosia' }))
      await page.getByTestId('show-friend').click()
      await expect(page.getByTestId('stop-1')).toContainText('Zosia')

      await page.getByTestId('friend-code').fill(encodeFriend({ stops: 5, items: [], nick: 'Zosia' }))
      await page.getByTestId('show-friend').click()

      await expect(page.getByTestId('stop-5')).toContainText('Zosia')
      await expect(page.getByTestId('stop-1')).not.toContainText('Zosia')
      await expect(page.locator('.trail-pin')).toHaveCount(1)
      await expect(page.locator('.trail-friend-list li')).toHaveCount(1)
    })

    test('a code with a character knocked out of it is refused', async ({ page }) => {
      await openTrail(page)
      const mine = await page.getByTestId('my-code').inputValue()
      const broken = `${mine[0] === 'A' ? 'B' : 'A'}${mine.split('~')[0].slice(1)}`

      await page.getByTestId('friend-code').fill(broken)
      await page.getByTestId('show-friend').click()

      await expect(page.locator('.toast')).toContainText('uszkodzony')
      await expect(page.locator('.trail-friend-list li')).toHaveCount(0)
    })
  })
})
