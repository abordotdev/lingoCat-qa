/**
 * One description of the API, shared by the running server and by the committed docs/openapi.json.
 * Keeping it here means the published contract can never drift from the one the server serves.
 */

export const openapiInfo = {
  title: 'LingoCat API',
  description: 'Local API for child profiles, their cards, progress and backups. It runs on this computer only.',
  version: '1.0.0',
} as const

export const openapiOptions = (host: string, port: number) => ({
  openapi: { info: { ...openapiInfo }, servers: [{ url: `http://${host}:${port}` }] },
})
