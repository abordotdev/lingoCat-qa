import { expect, test } from '../support/fixtures'
import { dragOntoCat, fullProgress, openFridge, openRewards, seedProgress } from '../support/helpers'

test.describe('the pet room: care', () => {
  test.beforeEach(async ({ page, profile }) => {
    await seedProgress(page, profile.id)
    await openRewards(page)
  })

  test('kibble lands in the bowl and feeds the cat', async ({ page }) => {
    await test.step('buy the bowl', async () => {
      await page.getByTestId('shop-bowl').getByRole('button', { name: 'Kup' }).click()
      await expect(page.getByTestId('decor-bowl')).toHaveText('🍚')
    })

    await test.step('buy the food, which fills both the bowl and the fridge', async () => {
      await openFridge(page)
      await page.getByRole('button', { name: 'Kup: Karma' }).click()
      await expect(page.getByTestId('decor-bowl')).toHaveText('🍲')
      await expect(page.getByTestId('fridge-kibble')).toContainText('1')
    })

    await test.step('feeding raises the fullness meter', async () => {
      const fed = expect(page.getByText(/Karma było pyszne/i)).toBeVisible()
      await page.getByTestId('fridge-kibble').click()
      await fed
      await expect(page.locator('.hunger-meter small')).toHaveText('18%')
    })
  })

  test('clicking the bowl feeds the cat, and an empty bowl says so', async ({ page }) => {
    await page.getByTestId('shop-bowl').getByRole('button', { name: 'Kup' }).click()
    const empty = expect(page.getByText(/Miska jest pusta/)).toBeVisible()
    await page.getByTestId('decor-bowl').click()
    await empty

    await openFridge(page)
    await page.getByRole('button', { name: 'Kup: Karma' }).click()
    const eaten = expect(page.getByText(/Karma było pyszne/i)).toBeVisible()
    await page.getByTestId('decor-bowl').click()
    await eaten
  })

  test('clicking the milk feeds the cat', async ({ page }) => {
    await openFridge(page)
    /*
     * The eating animation lasts 1.5s. Asserting it after the click is a race the test loses whenever
     * the machine is busy - the class has already gone by the first poll, and the feed itself worked.
     * Starting the expectation first means it is already watching when the class appears.
     */
    const eating = expect(page.locator('.pet-world')).toHaveClass(/pet-world-eating/)
    await page.getByTestId('fridge-milk').click()
    await eating
    await expect(page.getByText(/Mleko było pyszne/i)).toBeVisible()
    await expect(page.getByTestId('fridge-milk')).toContainText('3')
  })

  /*
   * The wardrobe and the fridge share one cupboard, so only one of them is on screen at a time. The
   * hidden half must really be hidden: a panel that is merely behind another still takes drags and
   * clicks meant for the one in front.
   */
  test('the cupboard swaps between the wardrobe and the fridge', async ({ page }) => {
    await expect(page.getByTestId('closet')).toBeVisible()
    await expect(page.getByTestId('fridge')).toBeHidden()

    await openFridge(page)
    await expect(page.getByTestId('fridge')).toBeVisible()
    await expect(page.getByTestId('closet')).toBeHidden()

    await page.getByTestId('tab-closet').click()
    await expect(page.getByTestId('closet')).toBeVisible()
    await expect(page.getByTestId('fridge')).toBeHidden()
  })

  /*
   * The whole point of moving off HTML5 drag-and-drop: mobile Safari never implemented it for touch, so
   * on the tablet the app is used on, dragging did nothing. This drives the finger path - hold, then
   * move - rather than the mouse one, because they take different branches on purpose.
   */
  test('food can be dragged onto the cat with a finger', async ({ page }) => {
    await openFridge(page)
    const milk = await page.getByTestId('fridge-milk').boundingBox()
    const cat = await page.locator('.pet-stage').boundingBox()
    if (!milk || !cat) throw new Error('nothing to drag')

    await page.evaluate(
      async ({ from, onto }) => {
        const source = document.querySelector('[data-testid="fridge-milk"]')!
        const send = (type: string, x: number, y: number) =>
          source.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              cancelable: true,
              pointerId: 1,
              pointerType: 'touch',
              isPrimary: true,
              clientX: x,
              clientY: y,
            }),
          )
        send('pointerdown', from.x, from.y)
        // Longer than the hold the app waits out before it decides this is a drag and not a swipe.
        await new Promise(resolve => setTimeout(resolve, 320))
        send('pointermove', (from.x + onto.x) / 2, (from.y + onto.y) / 2)
        send('pointermove', onto.x, onto.y)
        send('pointerup', onto.x, onto.y)
      },
      { from: { x: milk.x + milk.width / 2, y: milk.y + milk.height / 2 }, onto: { x: cat.x + cat.width / 2, y: cat.y + cat.height / 2 } },
    )

    await expect(page.getByText(/Mleko było pyszne/i)).toBeVisible()
    await expect(page.getByTestId('fridge-milk')).toContainText('3')
  })

  test('the mixer makes a shake from three ingredients', async ({ page }) => {
    const blend = page.getByRole('button', { name: /Miksuj za 2/ })

    await test.step('buy the mixer and switch it on', async () => {
      await page.getByTestId('shop-mixer').getByRole('button', { name: 'Kup' }).click()
      await expect(page.getByTestId('mixer-button')).toBeVisible()
      // The mixer has to be switched on before any fruit can go in.
      await expect(page.getByTestId('mixer-panel')).toHaveCount(0)
      await page.getByTestId('mixer-button').click()
      await expect(page.getByTestId('mixer-panel')).toBeVisible()
    })

    await test.step('the jar takes three fruits and not a fourth', async () => {
      await expect(blend).toBeDisabled()
      await page.getByTestId('shake-strawberry').click()
      await page.getByTestId('shake-watermelon').click()
      await expect(blend).toBeDisabled()
      await page.getByTestId('shake-raspberry').click()
      await expect(page.getByTestId('mixer-jar').locator('i')).toHaveCount(3)
      await expect(blend).toBeEnabled()

      await page.getByTestId('shake-banana').click()
      await expect(page.getByTestId('mixer-jar').locator('i')).toHaveCount(3)
    })

    await test.step('decorations are optional and capped at two', async () => {
      await page.getByTestId('extra-straw').click()
      await page.getByTestId('extra-umbrella').click()
      await page.getByTestId('extra-cherry').click()
      await expect(page.locator('.shake-extras button.chosen')).toHaveCount(2)
    })

    await test.step('blending only prepares the drink', async () => {
      const blending = expect(page.locator('.pet-world')).toHaveClass(/pet-world-shake/)
      await blend.click()
      await blending
      // The cat gets nothing until the glass is carried over to it.
      const ready = page.getByTestId('ready-shake')
      await expect(ready).toBeVisible()
      await expect(page.locator('.fun-meter small')).toHaveText('70%')
      await expect(ready.locator('.shake-straw')).toBeVisible()
    })

    await test.step('carrying the glass over lifts the cat mood', async () => {
      await dragOntoCat(page, 'ready-shake')
      await expect(page.getByText(/Szejk z truskawka, arbuz, maliny/)).toBeVisible()
      await expect(page.locator('.fun-meter small')).toHaveText('90%')
      await expect(page.getByTestId('mixer-panel')).toHaveCount(0)
    })
  })

  test('blending a shake costs two coins', async ({ page, profile, request }) => {
    /**
     * This test needs a different starting state than the one `beforeEach` seeds, and by the time it
     * re-seeds, the app has already pushed the fuller state to the server. On the reload the server side
     * looks richer (ten owned items against one), the app adopts it, the mixer disappears from the room
     * and the button unmounts mid-click. Writing the same state to the database first keeps the two sides
     * in agreement, so nothing gets adopted over the seed.
     */
    const progress = { ...fullProgress, coins: 30, ownedItems: ['mixer'] }
    await request.put(`/api/profiles/${profile.id}/state`, { data: { progress, cards: [] } })
    await seedProgress(page, profile.id, { coins: 30, ownedItems: ['mixer'] })
    await openRewards(page)

    await page.getByTestId('mixer-button').click()
    await page.getByTestId('shake-strawberry').click()
    await page.getByTestId('shake-watermelon').click()
    await page.getByTestId('shake-raspberry').click()

    await expect(page.getByRole('button', { name: /Miksuj za 2/ })).toBeEnabled()
    await page.getByRole('button', { name: /Miksuj za 2/ }).click()
    await expect(page.locator('.coin-purse')).toHaveText('⭐ 28')
  })

  test('an outfit goes from the closet onto the cat and back', async ({ page }) => {
    // fullProgress already owns the crown, so it is waiting in the closet.
    await expect(page.getByTestId('accessory-crown')).toHaveCount(0)

    await page.getByTestId('closet-crown').click()
    await expect(page.getByTestId('accessory-crown')).toBeVisible()

    await page.getByTestId('closet-crown').click()
    await expect(page.getByTestId('accessory-crown')).toHaveCount(0)
  })

  test('the child gives the cat their own name', async ({ page, profile }, testInfo) => {
    /**
     * Skipped on the emulated phone for a harness reason, not an app one. There the page is laid out at
     * 525px and then scaled down to the 412px viewport, so the coordinates Playwright clicks at and the
     * ones the page is laid out in drift apart — by ~0.79 of the distance from the left edge. Buttons on
     * the left of the bottom bar (the "Nagrody" one every other test uses) still land inside themselves;
     * "Ustawienia", the last one on the right, lands in the middle of the room. Nothing covers it: a grid
     * of `elementFromPoint` probes over the whole button hits only the button.
     */
    test.skip(testInfo.project.name.includes('mobile'), 'The emulated phone scales the page, so the click lands beside the button')
    await page.getByRole('button', { name: 'Ustawienia' }).click()
    await page.getByLabel('Imię kota').fill('Puszek')
    await page.getByLabel('Imię kota').press('Enter')

    await page.getByRole('button', { name: 'Nagrody' }).click()
    // The room no longer carries a permanent name plate, so the name is checked where the child reads it:
    // on the care cards above the room.
    await expect(page.getByRole('button', { name: /Połóż Puszek spać/ })).toBeVisible()
    await expect(page.getByText(/przeciągnij go na Puszek/)).toBeVisible()

    // The name has to be written to storage; a reload cannot be used here because the test
    // fixture re-seeds progress on every page load.
    const saved = await page.evaluate(id => JSON.parse(localStorage.getItem(`lingocat-progress-v1:${id}`) ?? '{}').petName, profile.id)
    expect(saved).toBe('Puszek')
  })

  /*
   * The mess on the floor. The child meets it as "three meals or half an hour of play"; only the
   * meals can be driven from a test without waiting, because the minutes come from a timer that
   * ticks once a minute while the app is open.
   */
  test('the third meal leaves a mess on the floor, and one tap clears it', async ({ page, profile }) => {
    await seedProgress(page, profile.id, { poopMeals: 2, cleanliness: 40 })
    await openRewards(page)
    await expect(page.getByTestId('room-poop')).toBeHidden()

    await test.step('the third meal brings it, and it costs ten points of cleanliness', async () => {
      await openFridge(page)
      await page.getByTestId('fridge-milk').click()
      await expect(page.getByTestId('room-poop')).toBeVisible()
      await expect(page.locator('.clean-meter small')).toHaveText('30%')
    })

    await test.step('tapping it is the whole of cleaning up', async () => {
      await page.getByTestId('room-poop').click()
      await expect(page.getByTestId('room-poop')).toBeHidden()
      // Only the bath brings cleanliness back, so tidying the floor leaves the meter where it was.
      await expect(page.locator('.clean-meter small')).toHaveText('30%')
    })
  })
})
