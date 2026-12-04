import type { Page } from '@playwright/test'

export const fullProgress = {
  lessons: 8,
  games: 8,
  correctAnswers: 50,
  streak: 5,
  lastActiveDate: new Date().toISOString().slice(0, 10),
  coins: 2000,
  milk: 4,
  treats: 4,
  fed: 15,
  energy: 20,
  cleanliness: 25,
  ownedItems: ['crown', 'bow', 'glasses', 'hat', 'cap', 'scarf', 'party', 'plant', 'bed', 'bath'],
  equippedItem: '',
}

/** Writes progress straight into the profile's own Local Storage key, skipping the whole UI. */
export async function seedProgress(page: Page, profileId: string, overrides = {}) {
  const progress = { ...fullProgress, ...overrides }
  await page.addInitScript(({ id, value }) => localStorage.setItem(`lingocat-progress-v1:${id}`, JSON.stringify(value)), {
    id: profileId,
    value: progress,
  })
}

type SeedCard = { id: string; polish: string; english: string; category?: string; emoji?: string; level?: number; dueAt?: string }

/**
 * Replaces the cards in the browser database with a fixed set for the given child. The database is
 * opened without a version number on purpose, so the app can add stores without breaking tests.
 */
export async function seedCards(page: Page, profileId: string, cards: SeedCard[]) {
  // Wait until the app has written its starter deck, otherwise those writes land after the clear
  // and the child ends up with both sets.
  await page.waitForFunction(async () => {
    const db = await new Promise<IDBDatabase>(resolve => {
      const request = indexedDB.open('lingocat-db')
      request.onsuccess = () => resolve(request.result)
    })
    const count = await new Promise<number>(resolve => {
      const request = db.transaction('cards').objectStore('cards').count()
      request.onsuccess = () => resolve(request.result)
    })
    db.close()
    return count > 0
  })
  await page.evaluate(
    async ({ id, list }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('lingocat-db')
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('cards', 'readwrite')
        const store = tx.objectStore('cards')
        store.clear()
        list.forEach(card => store.put({ level: 0, emoji: '', category: '', dueAt: new Date().toISOString(), ...card, profileId: id }))
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
      })
      db.close()
    },
    { id: profileId, list: cards },
  )
  await page.reload()
}

/**
 * Drags an item onto the cat with the real mouse. The app moved off HTML5 drag-and-drop, which mobile
 * Safari never implemented for touch, onto pointer events - and those Playwright can drive for real,
 * so this no longer has to hand-dispatch anything. The mouse path starts dragging as soon as the
 * pointer moves past the slop, hence the step halfway across.
 */
export async function dragOntoCat(page: Page, testId: string) {
  const source = await page.getByTestId(testId).boundingBox()
  const target = await page.locator('.pet-stage').boundingBox()
  if (!source || !target) throw new Error(`nothing to drag: ${testId}`)
  const from = { x: source.x + source.width / 2, y: source.y + source.height / 2 }
  const onto = { x: target.x + target.width / 2, y: target.y + target.height / 2 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move((from.x + onto.x) / 2, (from.y + onto.y) / 2, { steps: 8 })
  await page.mouse.move(onto.x, onto.y, { steps: 8 })
  await page.mouse.up()
}

/**
 * The wardrobe and the fridge share one cupboard with a tab each, and the wardrobe is the one open on
 * the way in. Anything in the fridge - the food, its buy buttons - is behind this.
 */
export async function openFridge(page: Page) {
  await page.getByTestId('tab-fridge').click()
  await page.getByTestId('fridge').waitFor()
}

export async function openRewards(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Nagrody' }).click()
  await page.getByTestId('pet-room').waitFor()
}

/*
 * The three helpers below wrap the "add a card" dialog, which a dozen tests walk through. The button
 * label is the same in the header and inside the dialog, so each click has to be scoped to one of them.
 * Labels stay Polish on purpose: they are the words the child reads on the screen.
 */

/** Opens the "add a card" dialog from the header. */
export async function openCardForm(page: Page) {
  await page.locator('header').getByRole('button', { name: 'Dodaj fiszkę' }).click()
}

/** Confirms the dialog, saving the card. */
export async function saveCardForm(page: Page) {
  await page.locator('.modal').getByRole('button', { name: 'Dodaj fiszkę' }).click()
}

/** Opens the dialog, types the Polish word (the English one is filled in by the app) and saves. */
export async function addCard(page: Page, polish: string) {
  await openCardForm(page)
  await page.getByLabel('Po polsku').fill(polish)
  await saveCardForm(page)
}
