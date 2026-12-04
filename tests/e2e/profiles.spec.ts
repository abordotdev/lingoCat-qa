import { expect, test } from '../support/fixtures'
import { addCard } from '../support/helpers'

test.describe('child profiles', () => {
  test('asks who is playing and creates a child profile', async ({ page, request }) => {
    await page.addInitScript(() => {
      localStorage.removeItem('lingocat-profile')
      localStorage.removeItem('lingocat-user-name')
    })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Kto dziś gra?' })).toBeVisible()

    const name = `Ola-${Math.random().toString(36).slice(2, 8)}`
    await page.locator('#new-profile').fill(name)
    await page.getByRole('button', { name: 'Zaczynamy!' }).click()

    await expect(page.getByRole('heading', { name: new RegExp(`Cześć, ${name}`) })).toBeVisible()
    // The profile has to exist in the database, not only in the browser.
    const profiles = await (await request.get('/api/profiles')).json()
    expect(profiles.map((item: { name: string }) => item.name)).toContain(name)
  })

  test('an empty browser does not wipe the progress stored in the database', async ({ page, profile, request }, testInfo) => {
    // Same emulation problem as 'the child gives the cat their own name': on the phone the page is laid out
    // wider than the viewport and scaled down, so a click on the bottom bar lands on the room behind it.
    // This test is about syncing with the database, not about layout, so one project is enough.
    test.skip(testInfo.project.name.includes('mobile'), 'The emulated phone scales the page, so the click lands beside the button')
    // The database holds a rich state; the browser knows nothing about this child.
    await request.put(`/api/profiles/${profile.id}/state`, {
      data: {
        progress: { coins: 120, lessons: 5, games: 9, correctAnswers: 60, ownedItems: ['crown', 'bow', 'bed', 'bath'] },
        cards: [
          {
            id: 'z-bazy-1',
            polish: 'latawiec',
            english: 'kite',
            emoji: '🪁',
            category: 'Zabawki',
            level: 2,
            dueAt: '2026-08-16T10:00:00.000Z',
          },
          {
            id: 'z-bazy-2',
            polish: 'huśtawka',
            english: 'swing',
            emoji: '🎠',
            category: 'Zabawki',
            level: 1,
            dueAt: '2026-08-16T10:00:00.000Z',
          },
        ],
      },
    })

    await page.goto('/')
    await page.getByRole('button', { name: 'Nagrody' }).click()
    await expect(page.locator('.coin-purse')).toHaveText('⭐ 120')

    await page.getByRole('button', { name: 'Moje słówka' }).click()
    await expect(page.getByText('kite', { exact: true })).toBeVisible()

    // And the database still holds everything after the app has synced back.
    await page.waitForTimeout(2000)
    const state = await (await request.get(`/api/profiles/${profile.id}/state`)).json()
    expect(state.progress.coins).toBe(120)
    expect(state.cards.length).toBe(2)
  })

  test('a second child gets their own cards and the first one keeps theirs', async ({ page, profile }, testInfo) => {
    test.skip(testInfo.project.name.includes('mobile'), 'On mobile the profile is switched in Settings, not in the bar')
    await page.goto('/')
    await addCard(page, 'latawiec')
    await expect(page.getByText('kite', { exact: true })).toBeVisible()

    await page.locator('.profile-switch').click()
    const sibling = `Ola-${Math.random().toString(36).slice(2, 8)}`
    await page.locator('#new-profile').fill(sibling)
    await page.getByRole('button', { name: 'Zaczynamy!' }).click()

    await page.getByRole('button', { name: 'Moje słówka' }).click()
    await expect(page.locator('.word-card').first()).toBeVisible()
    await expect(page.getByText('kite', { exact: true })).toHaveCount(0)

    await page.locator('.profile-switch').click()
    await page.getByRole('button', { name: `👤 ${profile.name}`, exact: true }).click()
    await page.getByRole('button', { name: 'Moje słówka' }).click()
    await expect(page.getByText('kite', { exact: true })).toBeVisible()
  })
})
