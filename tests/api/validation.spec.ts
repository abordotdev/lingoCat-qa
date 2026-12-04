import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test, type APIResponse } from '@playwright/test'
import { createProfile, uniqueName } from '../support/api'

/*
 * Boundaries, wrong types, ownership and the response contract. The happy paths live in the other
 * files of this folder; this one is about what the server must refuse, and what it must still accept
 * right at the edge of a limit.
 */

type Schema = { required?: string[]; properties?: Record<string, { type?: string | string[] }> }
const openapi = JSON.parse(readFileSync(resolve('docs/openapi.json'), 'utf8'))

/** The response schema the committed contract promises for one operation and status code. */
const contractFor = (path: string, method: string, status: number): Schema =>
  openapi.paths[path][method].responses[String(status)].content['application/json'].schema

/** Every required field is there and every field present has the type the contract names. */
function expectToMatchContract(body: Record<string, unknown>, schema: Schema) {
  for (const field of schema.required ?? []) expect(body, `required field "${field}"`).toHaveProperty(field)
  for (const [field, value] of Object.entries(body)) {
    const declared = schema.properties?.[field]?.type
    if (!declared) continue
    const allowed = Array.isArray(declared) ? declared : [declared]
    const actual = value === null ? 'null' : Number.isInteger(value) ? 'integer' : typeof value
    expect(allowed.includes(actual) || (actual === 'integer' && allowed.includes('number')), `type of "${field}"`).toBe(true)
  }
}

async function expectValidationError(response: APIResponse, fragment: string) {
  expect(response.status()).toBe(400)
  const body = await response.json()
  expect(body.code).toBe('FST_ERR_VALIDATION')
  expect(body.message).toContain(fragment)
}

test.describe('API: validation, boundaries and ownership', () => {
  test.describe('response contract', () => {
    test('the live OpenAPI document lists the same operations as the committed docs/openapi.json', async ({ request }) => {
      const live = await (await request.get('/docs/json')).json()
      const operations = (spec: { paths: Record<string, object> }) =>
        Object.entries(spec.paths)
          .flatMap(([path, methods]) => Object.keys(methods).map(method => `${method.toUpperCase()} ${path}`))
          .sort()
      expect(operations(live)).toEqual(operations(openapi))
    })

    test('a new profile and a new card match the response schemas in the contract', async ({ request }) => {
      const created = await request.post('/api/profiles', { data: { name: uniqueName('Kontrakt') } })
      expect(created.status()).toBe(201)
      const profile = await created.json()
      expectToMatchContract(profile, contractFor('/api/profiles', 'post', 201))

      const card = await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'lalka', english: 'doll' } })
      expect(card.status()).toBe(201)
      expectToMatchContract(await card.json(), contractFor('/api/profiles/{id}/cards', 'post', 201))
    })

    test('a 404 answers with the error shape the contract describes', async ({ request }) => {
      const response = await request.get('/api/profiles/nie-ma-takiego')
      expect(response.status()).toBe(404)
      expect(response.headers()['content-type']).toContain('application/json')
      expectToMatchContract(await response.json(), contractFor('/api/profiles/{id}', 'get', 404))
    })
  })

  test.describe('profiles', () => {
    test('a name of exactly 30 characters is accepted', async ({ request }) => {
      const name = `${uniqueName('B')}${'x'.repeat(30)}`.slice(0, 30)
      const response = await request.post('/api/profiles', { data: { name } })
      expect(response.status()).toBe(201)
      expect((await response.json()).name).toBe(name)
    })

    test('a body that is not valid JSON is refused with 400', async ({ request }) => {
      const response = await request.post('/api/profiles', {
        headers: { 'content-type': 'application/json' },
        // A Buffer goes out byte for byte; a string would be JSON-encoded by Playwright first.
        data: Buffer.from('{"name": "Ala"'),
      })
      expect(response.status()).toBe(400)
      expect((await response.json()).code).toBe('FST_ERR_CTP_INVALID_JSON_BODY')
    })

    test('renaming to a name another profile has is refused, keeping its own name is not', async ({ request }) => {
      const ala = await createProfile(request)
      const ola = await createProfile(request)
      expect((await request.patch(`/api/profiles/${ala.id}`, { data: { name: ola.name } })).status()).toBe(409)
      // Sending the same name again is a no-op, not a clash with itself.
      const same = await request.patch(`/api/profiles/${ala.id}`, { data: { name: ala.name } })
      expect(same.status()).toBe(200)
      expect((await same.json()).name).toBe(ala.name)
    })

    test('renaming or deleting an unknown profile returns 404', async ({ request }) => {
      expect((await request.patch('/api/profiles/nie-ma-takiego', { data: { name: uniqueName('X') } })).status()).toBe(404)
      expect((await request.delete('/api/profiles/nie-ma-takiego')).status()).toBe(404)
    })

    test('a deleted profile takes its cards, progress and backups with it', async ({ request }) => {
      const profile = await createProfile(request)
      await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'kot', english: 'cat' } })
      await request.post(`/api/profiles/${profile.id}/backups`)
      expect((await request.delete(`/api/profiles/${profile.id}`)).status()).toBe(204)
      for (const path of ['cards', 'progress', 'backups', 'state']) {
        expect((await request.get(`/api/profiles/${profile.id}/${path}`)).status(), path).toBe(404)
      }
    })

    // BUG-03 in BUG-REPORTS.md. Expected to fail until it is fixed; Playwright then reports it as passing unexpectedly.
    test('a name made only of spaces is refused', async ({ request }) => {
      test.fail(true, 'BUG-03: the API accepts a profile name made only of spaces')
      const response = await request.post('/api/profiles', { data: { name: '   ' } })
      expect(response.status()).toBe(400)
    })
  })

  test.describe('cards', () => {
    test('the review level accepts 0 and 5 and refuses -1 and 2.5', async ({ request }) => {
      const profile = await createProfile(request)
      const post = (polish: string, level: number) =>
        request.post(`/api/profiles/${profile.id}/cards`, { data: { polish, english: 'x', level } })
      expect((await post('zero', 0)).status()).toBe(201)
      expect((await post('pięć', 5)).status()).toBe(201)
      await expectValidationError(await post('minus', -1), 'level must be >= 0')
      await expectValidationError(await post('ułamek', 2.5), 'level must be integer')
    })

    test('a Polish word of 60 characters is accepted and one of 61 is refused', async ({ request }) => {
      const profile = await createProfile(request)
      const post = (polish: string) => request.post(`/api/profiles/${profile.id}/cards`, { data: { polish, english: 'long' } })
      expect((await post('a'.repeat(60))).status()).toBe(201)
      await expectValidationError(await post('b'.repeat(61)), 'must NOT have more than 60 characters')
      await expectValidationError(await post(''), 'must NOT have fewer than 1 characters')
    })

    // BUG-06 in BUG-REPORTS.md. Expected to fail until it is fixed. Plain letters work: see cards.spec.ts.
    test('the duplicate check also ignores the case of Polish letters', async ({ request }) => {
      test.fail(true, 'BUG-06: SQLite lower() folds only A-Z, so "Żaba" and "żaba" both get in')
      const profile = await createProfile(request)
      expect((await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'Żaba', english: 'frog' } })).status()).toBe(201)
      const again = await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'żaba', english: 'frog' } })
      expect(again.status()).toBe(409)
      expect((await again.json()).error).toContain('already exists')
    })

    test('adding a card to an unknown profile returns 404', async ({ request }) => {
      const response = await request.post('/api/profiles/nie-ma-takiego/cards', { data: { polish: 'ryba', english: 'fish' } })
      expect(response.status()).toBe(404)
    })

    test('deleting the same card twice answers 204 and then 404', async ({ request }) => {
      const profile = await createProfile(request)
      const card = await (await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'mysz', english: 'mouse' } })).json()
      expect((await request.delete(`/api/profiles/${profile.id}/cards/${card.id}`)).status()).toBe(204)
      expect((await request.delete(`/api/profiles/${profile.id}/cards/${card.id}`)).status()).toBe(404)
    })

    test("one profile cannot read, change or delete another profile's card", async ({ request }) => {
      const owner = await createProfile(request)
      const other = await createProfile(request)
      const card = await (await request.post(`/api/profiles/${owner.id}/cards`, { data: { polish: 'kot', english: 'cat' } })).json()

      expect((await request.get(`/api/profiles/${other.id}/cards/${card.id}`)).status()).toBe(404)
      expect(
        (await request.put(`/api/profiles/${other.id}/cards/${card.id}`, { data: { polish: 'kot', english: 'kitty' } })).status(),
      ).toBe(404)
      expect((await request.delete(`/api/profiles/${other.id}/cards/${card.id}`)).status()).toBe(404)

      const untouched = await (await request.get(`/api/profiles/${owner.id}/cards/${card.id}`)).json()
      expect(untouched.english).toBe('cat')
    })

    // BUG-04 in BUG-REPORTS.md. Expected to fail until it is fixed.
    test('changing a card into a word the profile already has is refused', async ({ request }) => {
      test.fail(true, 'BUG-04: PUT lets a card become a duplicate that POST would refuse with 409')
      const profile = await createProfile(request)
      await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'pies', english: 'dog' } })
      const cat = await (await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'kot', english: 'cat' } })).json()
      const response = await request.put(`/api/profiles/${profile.id}/cards/${cat.id}`, { data: { polish: 'pies', english: 'dog' } })
      expect(response.status()).toBe(409)
    })
  })

  test.describe('progress and state', () => {
    test('progress accepts the edges of each range and refuses wrong types', async ({ request }) => {
      const profile = await createProfile(request)
      const put = (data: object) => request.put(`/api/profiles/${profile.id}/progress`, { data })
      expect((await put({ coins: 0, fed: 0, energy: 100, fun: 100 })).status()).toBe(200)
      await expectValidationError(await put({ fed: 100.5 }), 'fed must be <= 100')
      await expectValidationError(await put({ coins: 'dużo' }), 'coins must be integer')
    })

    test('progress of an unknown profile returns 404', async ({ request }) => {
      expect((await request.get('/api/profiles/nie-ma-takiego/progress')).status()).toBe(404)
      expect((await request.put('/api/profiles/nie-ma-takiego/progress', { data: { coins: 1 } })).status()).toBe(404)
    })

    test('a state without its card list is refused and the stored cards stay', async ({ request }) => {
      const profile = await createProfile(request)
      await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'kot', english: 'cat' } })
      await expectValidationError(
        await request.put(`/api/profiles/${profile.id}/state`, { data: { progress: {} } }),
        "required property 'cards'",
      )
      expect(await (await request.get(`/api/profiles/${profile.id}/cards`)).json()).toHaveLength(1)
    })

    // BUG-05 in BUG-REPORTS.md. Expected to fail until it is fixed. The cards stay intact either way.
    test('a state with two cards under one id is refused with 4xx, not a server error', async ({ request }) => {
      test.fail(true, 'BUG-05: duplicate card ids in PUT /state answer 500 with the SQLite message')
      const profile = await createProfile(request)
      const response = await request.put(`/api/profiles/${profile.id}/state`, {
        data: {
          progress: {},
          cards: [
            { id: 'same', polish: 'kot', english: 'cat' },
            { id: 'same', polish: 'pies', english: 'dog' },
          ],
        },
      })
      expect(response.status()).toBeGreaterThanOrEqual(400)
      expect(response.status()).toBeLessThan(500)
    })

    test('a state rejected half way leaves the earlier cards in place', async ({ request }) => {
      const profile = await createProfile(request)
      await request.post(`/api/profiles/${profile.id}/cards`, { data: { polish: 'ryba', english: 'fish' } })
      await request.put(`/api/profiles/${profile.id}/state`, {
        data: {
          progress: { coins: 99 },
          cards: [
            { id: 'same', polish: 'kot', english: 'cat' },
            { id: 'same', polish: 'pies', english: 'dog' },
          ],
        },
      })
      // The write runs in one transaction, so a failure part way through rolls everything back.
      const cards = await (await request.get(`/api/profiles/${profile.id}/cards`)).json()
      expect(cards.map((card: { polish: string }) => card.polish)).toEqual(['ryba'])
      expect(await (await request.get(`/api/profiles/${profile.id}/progress`)).json()).not.toMatchObject({ coins: 99 })
    })
  })

  test.describe('backups and dictionary', () => {
    test("a backup cannot be restored into another child's profile", async ({ request }) => {
      const owner = await createProfile(request)
      const other = await createProfile(request)
      const { id } = await (await request.post(`/api/profiles/${owner.id}/backups`)).json()
      expect((await request.post(`/api/profiles/${other.id}/backups/${id}/restore`)).status()).toBe(404)
    })

    test('the backup list of a profile shows a new backup, and an unknown profile has none', async ({ request }) => {
      const profile = await createProfile(request)
      const { id } = await (await request.post(`/api/profiles/${profile.id}/backups`)).json()
      const list = await (await request.get(`/api/profiles/${profile.id}/backups`)).json()
      expect(list.map((backup: { id: string }) => backup.id)).toContain(id)
      expect((await request.get('/api/profiles/nie-ma-takiego/backups')).status()).toBe(404)
      expect((await request.post('/api/profiles/nie-ma-takiego/backups')).status()).toBe(404)
    })

    test('the dictionary limit accepts 1 and 50 and refuses 0 and 51', async ({ request }) => {
      const one = await (await request.get('/api/words?q=s&limit=1')).json()
      expect(one.results).toHaveLength(1)
      expect((await request.get('/api/words?q=s&limit=50')).status()).toBe(200)
      await expectValidationError(await request.get('/api/words?q=s&limit=0'), 'limit must be >= 1')
      await expectValidationError(await request.get('/api/words?q=s&limit=51'), 'limit must be <= 50')
    })

    test('the dictionary ignores letter case and answers an unknown word with an empty list', async ({ request }) => {
      const lower = await (await request.get('/api/words?q=schod')).json()
      const upper = await (await request.get('/api/words?q=SCHOD')).json()
      expect(upper.total).toBe(lower.total)
      expect(upper.results[0]).toMatchObject({ pl: 'schody' })

      const none = await request.get('/api/words?q=qqqzzz')
      expect(none.status()).toBe(200)
      expect(await none.json()).toMatchObject({ total: 0, results: [] })
      await expectValidationError(await request.get(`/api/words?q=${'a'.repeat(61)}`), 'must NOT have more than 60 characters')
    })
  })
})
