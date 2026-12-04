/**
 * Writes the OpenAPI contract to docs/openapi.json so it can be read on GitHub without running anything.
 * Run by `npm run openapi`, and as the last step of `npm run build` so the file cannot go stale.
 */

import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import Fastify from 'fastify'
import swagger from '@fastify/swagger'

// server/db.ts opens SQLite the moment it is imported, so the throwaway path has to be set first -
// otherwise generating documentation would touch the family's real database.
const TEMP_DB = join(tmpdir(), 'lingocat-openapi.db')
process.env.LINGOCAT_DB = TEMP_DB

const { openapiOptions } = await import('../server/openapi.ts')
const { apiRoutes } = await import('../server/routes.ts')
const { db } = await import('../server/db.ts')

const OUT = resolve('docs/openapi.json')

const app = Fastify({ logger: false })
await app.register(swagger, openapiOptions('127.0.0.1', 5173))
await app.register(apiRoutes)
await app.ready()

const spec = app.swagger()
mkdirSync(resolve('docs'), { recursive: true })
// Two-space indent and a trailing newline keep the file identical to what Prettier would write,
// so a rebuild never shows up as a diff unless the API actually changed.
writeFileSync(OUT, `${JSON.stringify(spec, null, 2)}\n`, 'utf8')

await app.close()
db.close()
// Windows can still hold the file for a moment; a leftover in the temp folder must never fail a build.
try {
  for (const leftover of [TEMP_DB, `${TEMP_DB}-wal`, `${TEMP_DB}-shm`]) rmSync(leftover, { force: true })
} catch {
  // ignored on purpose
}

const paths = Object.keys(spec.paths ?? {}).length
console.log(`docs/openapi.json: ${paths} paths`)
