import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { expect, test } from '../support/fixtures'
import { openCardForm, openRewards, seedProgress } from '../support/helpers'

/*
 * Automated WCAG 2.1 A/AA checks with axe-core on the main screens. axe finds only part of the real
 * problems (no keyboard walk-through, no screen-reader listening), but it catches missing labels,
 * broken ARIA and similar regressions on every run.
 *
 * Known problems are not hidden. Colour contrast fails on every screen (BUG-07), so the per-screen
 * scans leave that one rule out and a separate test pins it down. Two controls have no accessible name
 * (BUG-08); their screens are scanned without that one rule, and a separate test asserts the rule.
 * Each known-problem test is marked test.fail(): it passes while the bug is there and turns red the
 * day the bug is fixed, as a reminder to drop the mark.
 */
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

const scan = (page: Page, skip: string[] = []) =>
  new AxeBuilder({ page })
    .withTags(WCAG)
    .disableRules(['color-contrast', ...skip])
    .analyze()
const onlyRule = (page: Page, rule: string) => new AxeBuilder({ page }).withRules([rule]).analyze()

/** One line per rule, with the elements it hit, so a failure reads like a to-do list. */
const summary = (violations: Awaited<ReturnType<typeof scan>>['violations']) =>
  violations.map(v => `${v.id} (${v.impact}): ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)

const openTab = async (page: Page, name: string) => {
  await page.goto('/')
  await expect(page.locator('main h1')).toBeVisible()
  await page
    .locator('.sidebar')
    .getByRole('button', { name: new RegExp(name) })
    .click({ force: true })
  await expect(page.locator('main h1')).toBeVisible()
}

const openSettings = (page: Page) => openTab(page, 'Ustawienia')

const openFilledCardForm = async (page: Page) => {
  await page.goto('/')
  await openCardForm(page)
  await page.getByLabel('Po polsku').fill('pies')
  await expect(page.getByLabel('Po angielsku')).toHaveValue('dog')
}

test.describe('accessibility (axe-core, WCAG 2.1 A/AA)', () => {
  test('home screen has no violations (contrast checked separately)', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('main h1')).toBeVisible()
    expect(summary((await scan(page)).violations)).toEqual([])
  })

  for (const tab of ['Moje słówka', 'Powtórka', 'Gry']) {
    test(`"${tab}" screen has no violations (contrast checked separately)`, async ({ page }) => {
      await openTab(page, tab)
      expect(summary((await scan(page)).violations)).toEqual([])
    })
  }

  test('"Nagrody" screen with the cat room has no violations (contrast checked separately)', async ({ page, profile }) => {
    await seedProgress(page, profile.id)
    await openRewards(page)
    expect(summary((await scan(page)).violations)).toEqual([])
  })

  test('autumn trail has no violations (contrast checked separately)', async ({ page }) => {
    await page.goto('/')
    await page.getByTestId('trail-card').click()
    await expect(page.getByTestId('stop-0')).toBeVisible()
    expect(summary((await scan(page)).violations)).toEqual([])
  })

  test('"Ustawienia" has no other violations than the unnamed voice picker', async ({ page }) => {
    await openSettings(page)
    expect(summary((await scan(page, ['select-name'])).violations)).toEqual([])
  })

  test('"add a card" form has no other violations than the unnamed close button', async ({ page }) => {
    await openFilledCardForm(page)
    expect(summary((await scan(page, ['button-name'])).violations)).toEqual([])
  })

  test.describe('known problems', () => {
    test('the voice picker in "Ustawienia" has an accessible name', async ({ page }) => {
      test.fail(true, 'BUG-08: the voice <select> has no label or aria-label')
      await openSettings(page)
      expect(summary((await onlyRule(page, 'select-name')).violations)).toEqual([])
    })

    test('the close button of the "add a card" form has an accessible name', async ({ page }) => {
      test.fail(true, 'BUG-08: the close button holds only an X icon, with no text or aria-label')
      await openFilledCardForm(page)
      expect(summary((await onlyRule(page, 'button-name')).violations)).toEqual([])
    })

    test('text on the home screen has enough colour contrast', async ({ page }) => {
      test.fail(true, 'BUG-07: grey secondary text and the menu labels are below the WCAG AA 4.5:1 ratio')
      await page.goto('/')
      await expect(page.locator('main h1')).toBeVisible()
      expect(summary((await onlyRule(page, 'color-contrast')).violations)).toEqual([])
    })
  })
})
