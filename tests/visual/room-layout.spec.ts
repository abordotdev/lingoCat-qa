import { expect, test } from '../support/fixtures'
import { openRewards, seedProgress } from '../support/helpers'

/**
 * Visual regression deliberately keeps only two screenshots: the room layout on desktop and on
 * mobile. A snapshot per outfit was slow and broke on every styling change, so accessory
 * positioning is covered by fast DOM assertions instead.
 */
test.describe('visual regression: the pet room', { tag: '@visual' }, () => {
  test.beforeEach(async ({ page, profile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    // The room switches to night mode outside 7am–7pm, so without a frozen clock the snapshots
    // would only pass at the time of day they were recorded.
    await page.clock.setFixedTime(new Date('2026-08-13T20:45:00'))
    await seedProgress(page, profile.id, { equippedItem: 'crown' })
  })

  test('the room layout fits the meters, the closet and the fridge', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.includes('mobile'), 'The mobile layout has its own, narrower snapshot')
    await openRewards(page)
    // Four of them: fullness, energy, cleanliness and fun. The bar is a repeat(4) grid.
    await expect(page.locator('.pet-vitals .care-meter')).toHaveCount(4)
    await expect(page.getByTestId('pet-room').locator('.pet-status')).toBeHidden()
    await expect(page.locator('.pet-world')).toHaveScreenshot('pet-inventory-layout.png')
  })

  test('the mobile room fits the cupboard', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.includes('mobile'), 'Snapshot for the mobile view only')
    await openRewards(page)

    /*
     * A page screenshot with a clip, not a screenshot of the element.
     *
     * The emulated Pixel 7 lays the page out at 525px and scales it into a 412px viewport. Playwright
     * takes an element's capture region from its CSS box, so once the page has scrolled the region it
     * grabs is offset: this snapshot was showing the meters and the two care cards, with the top of
     * the room below them, and none of the cupboard the test is named after. It passed for as long as
     * it was wrong, because a snapshot only ever compares itself to the last one.
     *
     * The same scaling is why two navigation tests are skipped on mobile.
     */
    const room = page.getByTestId('pet-room')
    await room.scrollIntoViewIfNeeded()
    const box = await room.boundingBox()
    if (!box) throw new Error('the room is not on the page')

    // Cheap guard: if the cupboard ever leaves the picture again, this fails before the snapshot does.
    await expect(page.getByTestId('closet')).toBeVisible()
    await expect(page).toHaveScreenshot('room-mobile.png', { clip: box })
  })
  // The sleep and bath scenes have no snapshot on purpose: the speech bubble disappears after 1.7s
  // and the whole scene after 3.2s, so screenshots captured different frames on every run.
})
