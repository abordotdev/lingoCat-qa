import { expect, test } from '@playwright/test'
import { createProfile, uniqueName } from '../support/api'

test.describe('API: server and profiles', () => {
  test('health reports that the database answers', async ({ request }) => {
    const response = await request.get('/api/health')
    expect(response.status()).toBe(200)
    expect(await response.json()).toMatchObject({ status: 'ok' })
  })

  test('creates a profile, finds it in the list and deletes it', async ({ request }) => {
    const profile = await createProfile(request, uniqueName('Ala'))
    expect(profile).toMatchObject({ name: expect.stringContaining('Ala') })
    expect(profile.id).toMatch(/^prof_/)

    const list = await (await request.get('/api/profiles')).json()
    expect(list.map((item: { id: string }) => item.id)).toContain(profile.id)

    const removed = await request.delete(`/api/profiles/${profile.id}`)
    expect(removed.status()).toBe(204)
    expect((await request.get(`/api/profiles/${profile.id}`)).status()).toBe(404)
  })

  test('renames a profile', async ({ request }) => {
    const profile = await createProfile(request)
    const renamed = await request.patch(`/api/profiles/${profile.id}`, { data: { name: uniqueName('Nowe') } })
    expect(renamed.status()).toBe(200)
    expect((await renamed.json()).name).toContain('Nowe')
  })

  test('rejects a duplicate name and empty data', async ({ request }) => {
    const profile = await createProfile(request)
    expect((await request.post('/api/profiles', { data: { name: profile.name } })).status()).toBe(409)
    expect((await request.post('/api/profiles', { data: { name: '' } })).status()).toBe(400)
    expect((await request.post('/api/profiles', { data: { imie: 'zły klucz' } })).status()).toBe(400)
    expect((await request.post('/api/profiles', { data: { name: 'x'.repeat(31) } })).status()).toBe(400)
  })

  test('an unknown profile and an unknown path return 404', async ({ request }) => {
    expect((await request.get('/api/profiles/nie-ma-takiego')).status()).toBe(404)
    expect((await request.get('/api/nie-ma-takiego-zasobu')).status()).toBe(404)
  })
})
