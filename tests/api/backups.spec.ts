import { expect, test } from '@playwright/test'
import { createProfile } from '../support/api'

test.describe('API: backups and dictionary', () => {
  test('makes a backup and restores the state from it', async ({ request }) => {
    const profile = await createProfile(request)
    await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'lalka', english: 'doll' } })
    await request.put(`/api/profiles/${profile.id}/progress`, { data: { coins: 40 } })

    const backup = await request.post(`/api/profiles/${profile.id}/backups`)
    expect(backup.status()).toBe(201)
    const { id: backupId } = await backup.json()

    await request.put(`/api/profiles/${profile.id}/progress`, { data: { coins: 0 } })
    await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'kot', english: 'cat' } })

    const restored = await request.post(`/api/profiles/${profile.id}/backups/${backupId}/restore`)
    expect(restored.status()).toBe(200)
    expect(await (await request.get(`/api/profiles/${profile.id}/progress`)).json()).toMatchObject({ coins: 40 })
    expect((await (await request.get(`/api/profiles/${profile.id}/cards`)).json()).length).toBe(1)
  })

  test('a missing backup returns 404', async ({ request }) => {
    const profile = await createProfile(request)
    expect((await request.post(`/api/profiles/${profile.id}/backups/nie-ma/restore`)).status()).toBe(404)
  })

  test('overwrites the whole profile state in one request', async ({ request }) => {
    const profile = await createProfile(request)
    const state = {
      progress: { coins: 12, lessons: 1 },
      cards: [
        { id: 'c1', polish: 'schody', english: 'stairs', emoji: '🪜', category: 'Dom', level: 1, dueAt: '2026-08-15T10:00:00.000Z' },
        { id: 'c2', polish: 'pisak', english: 'marker', emoji: '🖊️', category: 'Szkoła', level: 0, dueAt: '2026-08-15T10:00:00.000Z' },
      ],
    }
    const response = await request.put(`/api/profiles/${profile.id}/state`, { data: state })
    expect(response.status()).toBe(200)

    const saved = await (await request.get(`/api/profiles/${profile.id}/state`)).json()
    expect(saved.cards.map((card: { polish: string }) => card.polish).sort()).toEqual(['pisak', 'schody'])
    expect(saved.progress).toMatchObject({ coins: 12 })
  })

  test('the dictionary suggests a translation and an icon', async ({ request }) => {
    const response = await request.get('/api/words?q=schod')
    expect(response.status()).toBe(200)
    const { results } = await response.json()
    expect(results[0]).toMatchObject({ pl: 'schody', en: 'stairs', emoji: '🪜' })
  })

  test('the dictionary requires a query and enforces the limit', async ({ request }) => {
    expect((await request.get('/api/words')).status()).toBe(400)
    expect((await request.get('/api/words?q=kot&limit=999')).status()).toBe(400)
  })

  test('the Swagger documentation is available', async ({ request }) => {
    expect((await request.get('/docs')).status()).toBe(200)
    const openapi = await (await request.get('/docs/json')).json()
    expect(openapi.info.title).toBe('LingoCat API')
    // Paths are URL patterns; one path can hold several methods, so count the operations.
    const operations = Object.values(openapi.paths as Record<string, object>).flatMap(path => Object.keys(path))
    expect(operations.length).toBeGreaterThanOrEqual(15)
  })
})
