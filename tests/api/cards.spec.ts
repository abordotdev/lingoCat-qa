import { expect, test } from '@playwright/test'
import { createProfile } from '../support/api'

test.describe('API: cards and progress', () => {
  test('adds, updates and deletes a card', async ({ request }) => {
    const profile = await createProfile(request)
    const created = await request.post(`/api/profiles/${profile.id}/cards`, {
      data: { polish: 'lalka', english: 'doll', emoji: '🪆', category: 'Zabawki' },
    })
    expect(created.status()).toBe(201)
    const card = await created.json()
    expect(card).toMatchObject({ polish: 'lalka', english: 'doll', level: 0 })

    const updated = await request.put(`/api/profiles/${profile.id}/cards/${card.id}`, { data: { ...card, level: 3 } })
    expect((await updated.json()).level).toBe(3)

    expect((await request.delete(`/api/profiles/${profile.id}/cards/${card.id}`)).status()).toBe(204)
    expect((await request.get(`/api/profiles/${profile.id}/cards/${card.id}`)).status()).toBe(404)
  })

  test('refuses to add the same word twice', async ({ request }) => {
    const profile = await createProfile(request)
    await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'schody', english: 'stairs' } })
    const duplicate = await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'Schody', english: 'stairs' } })
    expect(duplicate.status()).toBe(409)
  })

  test('rejects a card without a translation and one with a level that is too high', async ({ request }) => {
    const profile = await createProfile(request)
    expect((await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'kot' } })).status()).toBe(400)
    expect((await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'kot', english: 'cat', level: 9 } })).status()).toBe(
      400,
    )
  })

  test('saves progress and gives it back', async ({ request }) => {
    const profile = await createProfile(request)
    const saved = await request.put(`/api/profiles/${profile.id}/progress`, { data: { coins: 50, lessons: 3, fun: 70 } })
    expect(saved.status()).toBe(200)
    expect(await (await request.get(`/api/profiles/${profile.id}/progress`)).json()).toMatchObject({ coins: 50, lessons: 3 })
  })

  test('keeps progress values within range', async ({ request }) => {
    const profile = await createProfile(request)
    expect((await request.put(`/api/profiles/${profile.id}/progress`, { data: { coins: -5 } })).status()).toBe(400)
    expect((await request.put(`/api/profiles/${profile.id}/progress`, { data: { fed: 300 } })).status()).toBe(400)
  })

  test('data from two profiles never mixes', async ({ request }) => {
    const ala = await createProfile(request)
    const ola = await createProfile(request)
    await request.post(`/api/profiles/${ala.id}/cards`, { data: { polish: 'pies', english: 'dog' } })
    await request.put(`/api/profiles/${ala.id}/progress`, { data: { coins: 100 } })

    expect(await (await request.get(`/api/profiles/${ola.id}/cards`)).json()).toEqual([])
    expect(await (await request.get(`/api/profiles/${ola.id}/progress`)).json()).toEqual({})
    expect((await (await request.get(`/api/profiles/${ala.id}/cards`)).json()).length).toBe(1)
  })
})
