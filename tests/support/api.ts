import { expect, type APIRequestContext } from '@playwright/test'

/**
 * API tests hit the local Fastify server that also serves the app. They run against a throwaway
 * SQLite file (see playwright.config.ts), so they never touch the family's real database.
 */

export const uniqueName = (label: string) => `${label}-${Math.random().toString(36).slice(2, 8)}`

export async function createProfile(request: APIRequestContext, name = uniqueName('child')) {
  const response = await request.post('/api/profiles', { data: { name } })
  expect(response.status()).toBe(201)
  return response.json()
}
