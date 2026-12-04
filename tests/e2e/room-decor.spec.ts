import { expect, test } from '../support/fixtures'
import { openRewards, seedProgress } from '../support/helpers'

test.describe('the pet room: decor', () => {
  test.beforeEach(async ({ page, profile }) => {
    await seedProgress(page, profile.id)
    await openRewards(page)
  })

  test('the guitar and the toy box react to a click', async ({ page }) => {
    // Same reason as the decorations test below: three scenes are waited out from start to finish.
    test.slow()
    await page.getByTestId('shop-guitar').getByRole('button', { name: 'Kup' }).click()
    await page.getByTestId('shop-toybox').getByRole('button', { name: 'Kup' }).click()

    await page.getByTestId('decor-guitar').click()
    // The bubble disappears after 1.7s and the pose after 2.6s, so check the shorter one first.
    await expect(page.getByText(/gra na gitarze/)).toBeVisible()
    await expect(page.locator('.pet-world')).toHaveClass(/pet-world-guitar/)

    await expect(page.locator('.pet-world')).not.toHaveClass(/pet-world-guitar/)
    await page.getByTestId('decor-toybox').click()
    await expect(page.getByTestId('toy-out')).toBeVisible()
    await expect(page.getByText(/Zabawka z kosza/)).toBeVisible()

    // The bookshelf is no longer scenery: it reads one of the child's own words back to them.
    await page.getByTestId('shop-bookshelf').getByRole('button', { name: 'Kup' }).click()
    await page.getByTestId('decor-bookshelf').click()
    await expect(page.getByTestId('book-word')).toBeVisible()
    await expect(page.locator('.pet-world')).toHaveClass(/pet-world-reading/)
  })

  /**
   * Every decoration used to be rendered `disabled`, which killed the click and — because colour
   * emoji inherit the greyed-out text colour — washed the whole shelf out as well.
   */
  test('the room fixtures react to a click', async ({ page }, testInfo) => {
    // The post stands in a corner of the room, and in the narrow layout the cupboard comes inside and
    // covers the whole floor. Room fixtures are therefore a wide-layout feature.
    test.skip(testInfo.project.name.includes('mobile'), 'The scratching post and the lamp stand in a corner the cupboard covers')
    // Four scenes waited out in full — the bubble takes 1.7s and the pose 2.6s — so about 17 seconds of
    // pure waiting. That fits the default limit alone but not next to other workers on a busy machine.
    test.slow()
    const scenes = [
      { id: 'aquarium', bubble: /pływają/, world: /pet-world-aquarium/ },
      { id: 'teddy', bubble: /przytula misia/, world: /pet-world-teddy/ },
      { id: 'balloons', bubble: /Balon leci/, world: /pet-world-balloon/ },
      { id: 'scratcher', bubble: /Ostrzę pazurki/, world: /pet-world-scratch/ },
    ]
    for (const { id } of scenes) await page.getByTestId(`shop-${id}`).getByRole('button', { name: 'Kup' }).click()

    for (const { id, bubble, world } of scenes) {
      /*
       * Both the bubble and the pose are transient - 1.7s and 2.6s - and asserting them after the
       * click is a race this test lost on a busy machine, which is what made it the one red test in a
       * full run. Started before the click, the expectations are already watching when each appears.
       */
      const bubbleShown = expect(page.getByText(bubble)).toBeVisible()
      const posed = expect(page.locator('.pet-world')).toHaveClass(world)
      await page.getByTestId(`decor-${id}`).click()
      await bubbleShown
      await posed
      // Wait the scene out, so the next click starts from a quiet room.
      await expect(page.locator('.pet-world')).not.toHaveClass(world)
    }
  })

  test('the aquarium lets fish swim across the room', async ({ page }) => {
    await page.getByTestId('shop-aquarium').getByRole('button', { name: 'Kup' }).click()
    await page.getByTestId('decor-aquarium').click()
    // Inside a 40px emoji no fish is visible, so the click sends them across the whole room.
    await expect(page.getByTestId('fish-show')).toBeVisible()
    await expect(page.getByTestId('fish-show').locator('span')).toHaveCount(4)
  })

  test('the clock reads the hour in English and shows it in digits', async ({ page }) => {
    await page.getByTestId('shop-clock').getByRole('button', { name: 'Kup' }).click()
    await page.getByTestId('decor-clock').click()
    // The hour depends on when the test runs, so only the shape of the caption is checked here;
    // the wording itself is covered by tests/unit/clock.test.ts.
    await expect(page.getByTestId('clock-word')).toHaveText(/^\d{1,2}:\d{2} · It's .+/)
  })

  test('wallpaper from the shop goes on the wall and can be taken down', async ({ page }) => {
    const room = page.getByTestId('pet-room')
    await expect(room).not.toHaveClass(/wall-stars/)

    await page.getByTestId('shop-wall-stars').getByRole('button', { name: 'Kup' }).click()
    await page.getByTestId('shop-wall-stars').getByRole('button', { name: 'Ustaw' }).click()
    await expect(room).toHaveClass(/wall-stars/)

    await page.getByTestId('shop-wall-stars').getByRole('button', { name: 'Zdejmij' }).click()
    await expect(room).not.toHaveClass(/wall-stars/)
  })

  test('wall and floor change independently, from the closet panel', async ({ page }) => {
    const room = page.getByTestId('pet-room')

    await test.step('the closet has no surface strip before the first purchase', async () => {
      await expect(page.getByTestId('closet-surfaces')).toHaveCount(0)
      await page.getByTestId('shop-wall-dots').getByRole('button', { name: 'Kup' }).click()
      await page.getByTestId('shop-floor-mint').getByRole('button', { name: 'Kup' }).click()
      await expect(page.getByTestId('closet-surfaces')).toBeVisible()
    })

    await test.step('both surfaces go on from the closet, without a trip to the shop', async () => {
      await page.getByTestId('surface-wall-dots').click()
      await page.getByTestId('surface-floor-mint').click()
      await expect(room).toHaveClass(/wall-dots/)
      await expect(room).toHaveClass(/floor-mint/)
    })

    await test.step('taking the wallpaper down leaves the floor alone', async () => {
      await page.getByTestId('surface-wall-dots').click()
      await expect(room).not.toHaveClass(/wall-dots/)
      await expect(room).toHaveClass(/floor-mint/)
    })
  })

  test('a coloured rug appears even without buying the plain one', async ({ page }) => {
    const room = page.getByTestId('pet-room')
    await expect(page.locator('.room-rug')).toHaveCount(0)

    // A colour alone puts a rug in the room, so it is never a dead purchase.
    await page.getByTestId('shop-rug-red').getByRole('button', { name: 'Kup' }).click()
    await page.getByTestId('surface-rug-red').click()
    await expect(room).toHaveClass(/rug-red/)
    await expect(page.locator('.room-rug')).toBeVisible()
  })

  test('the hour and the word show up beside the cat, not on its face', async ({ page }, testInfo) => {
    // "Beside the cat" only exists in the wide room: the narrow one is 376px across and the cat takes
    // 232px of it, so there is no column of free wall to put a caption in.
    test.skip(testInfo.project.name.includes('mobile'), 'The narrow room has no free space beside the cat')
    await page.getByTestId('shop-clock').getByRole('button', { name: 'Kup' }).click()
    await page.getByTestId('decor-clock').click()

    const bubble = page.getByTestId('clock-word')
    await expect(bubble).toBeVisible()
    const cat = await page.locator('.pet-visual img').boundingBox()
    const box = await bubble.boundingBox()
    const room = await page.getByTestId('pet-room').boundingBox()
    // To the right of the cat, on the cupboard side, and still inside the room.
    expect(box!.x).toBeGreaterThanOrEqual(cat!.x + cat!.width)
    expect(box!.x + box!.width).toBeLessThanOrEqual(room!.x + room!.width + 1)
  })

  test('the lamp turns the room light off and on', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.includes('mobile'), 'The lamp stands in a corner the cupboard covers in the narrow room')
    await page.getByTestId('shop-lamp').getByRole('button', { name: 'Kup' }).click()
    const world = page.locator('.pet-world')
    // Read the starting state instead of assuming it: without the switch the room follows the wall
    // clock, so a test that expected daylight would fail every evening after seven.
    const startedAtNight = await world.evaluate(element => element.classList.contains('pet-time-night'))

    await page.getByTestId('decor-lamp').click()
    await expect(world).toHaveClass(startedAtNight ? /pet-time-day/ : /pet-time-night/)

    await page.getByTestId('decor-lamp').click()
    await expect(world).toHaveClass(startedAtNight ? /pet-time-night/ : /pet-time-day/)
  })

  test('bought furniture shows up in the room', async ({ page }) => {
    await expect(page.getByTestId('decor-teddy')).toHaveCount(0)
    await page.getByTestId('shop-teddy').getByRole('button', { name: 'Kup' }).click()
    await expect(page.getByTestId('decor-teddy')).toBeVisible()

    await page.getByTestId('shop-guitar').getByRole('button', { name: 'Kup' }).click()
    await expect(page.getByTestId('decor-guitar')).toBeVisible()
    await expect(page.getByTestId('pet-room').locator('.room-decor')).toHaveCount(2)
  })
})
