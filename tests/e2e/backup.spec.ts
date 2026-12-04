import { readFileSync, writeFileSync } from 'node:fs'
import { expect, test } from '../support/fixtures'
import { fullProgress, seedProgress } from '../support/helpers'

test.describe('backup and recovery', () => {
  test('a crash shows the rescue screen instead of a blank page', async ({ page }) => {
    await page.goto('/')
    // Set after the first load, otherwise the init script would re-arm the crash on every reload.
    await page.evaluate(() => localStorage.setItem('lingocat-crash-test', '1'))
    await page.reload()

    await expect(page.getByRole('alert')).toContainText('Mruczek się potknął')
    await expect(page.getByText(/fiszki i nagrody są bezpieczne/)).toBeVisible()

    await page.evaluate(() => localStorage.removeItem('lingocat-crash-test'))
    await page.getByRole('button', { name: /Odśwież i wróć do gry/ }).click()
    await expect(page.locator('main h1')).toBeVisible()
  })

  test('a backup writes cards, coins and rewards to a file', async ({ page, profile }) => {
    await seedProgress(page, profile.id, { coins: 321, lessons: 7 })
    await page.goto('/')
    await page.getByRole('button', { name: 'Ustawienia' }).click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page
        .locator('.backup-actions')
        .getByRole('button', { name: /Zapisz kopię/ })
        .click(),
    ])

    await expect(page.getByText(/Zapisano kopię/)).toBeVisible()
    expect(download.suggestedFilename()).toMatch(/^lingocat-kopia-\d{4}-\d{2}-\d{2}\.json$/)
    const backup = JSON.parse(readFileSync((await download.path())!, 'utf8'))
    expect(backup.app).toBe('lingocat')
    expect(backup.cards.length).toBeGreaterThan(0)
    // The whole point of version 2: progress is readable without unpacking a string.
    expect(backup.progress.coins).toBe(321)
    expect(backup.progress.lessons).toBe(7)
    expect(backup.progress.ownedItems).toContain('crown')
    expect(backup.settings['lingocat-user-name']).toBe('Testerka')
  })

  test('reminds about a backup when there has not been one for a long time', async ({ page, profile }) => {
    await seedProgress(page, profile.id, { lessons: 4 })
    await page.addInitScript(() => localStorage.setItem('lingocat-last-backup', new Date(Date.now() - 40 * 86400000).toISOString()))
    await page.goto('/')

    const reminder = page.locator('.backup-reminder')
    await expect(reminder).toContainText('Dawno nie było kopii zapasowej')
    const [download] = await Promise.all([page.waitForEvent('download'), reminder.getByRole('button', { name: 'Zapisz kopię' }).click()])

    expect(download.suggestedFilename()).toContain('lingocat-kopia')
    await expect(reminder).toHaveCount(0)
    const lastBackup = await page.evaluate(() => localStorage.getItem('lingocat-last-backup'))
    expect(new Date(lastBackup!).getTime()).toBeGreaterThan(Date.now() - 60_000)
  })

  test('loading a backup restores coins and cards', async ({ page }, testInfo) => {
    const backupFile = testInfo.outputPath('kopia.json')
    writeFileSync(
      backupFile,
      JSON.stringify({
        app: 'lingocat',
        version: 2,
        exportedAt: '2026-08-14T10:00:00.000Z',
        progress: { ...fullProgress, coins: 999 },
        settings: { 'lingocat-user-name': 'Ala' },
        cards: [
          {
            id: 'backup-1',
            polish: 'latawiec',
            english: 'kite',
            emoji: '🪁',
            category: 'Zabawki',
            level: 0,
            dueAt: '2026-08-14T10:00:00.000Z',
          },
        ],
      }),
    )

    await page.goto('/')
    await page.getByRole('button', { name: 'Ustawienia' }).click()
    await page.locator('.backup-actions input[type="file"]').setInputFiles(backupFile)

    await expect(page.getByRole('button', { name: 'Nagrody' })).toBeVisible()
    await page.getByRole('button', { name: 'Nagrody' }).click()
    await expect(page.locator('.coin-purse')).toHaveText('⭐ 999')
    // Emulated mobile places the fixed bottom bar oddly on very tall pages, hence the forced click.
    await page.getByRole('button', { name: 'Moje słówka' }).click({ force: true })
    await expect(page.getByText('kite', { exact: true })).toBeVisible()
  })
})
