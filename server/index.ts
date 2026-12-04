import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import Fastify from 'fastify'
import fastifyStatic from '@fastify/static'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { DB_PATH } from './db.ts'
import { BACKUP_DIR, startFolderBackups } from './fileBackup.ts'
import { openapiOptions } from './openapi.ts'
import { apiRoutes } from './routes.ts'

const PORT = Number(process.env.PORT ?? 5173)
const HOST = process.env.HOST ?? '127.0.0.1'
const DIST = resolve('dist')

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'warn' }, bodyLimit: 8 * 1024 * 1024 })

// A POST without a body (for example "take a snapshot") should work instead of answering 415.
app.addContentTypeParser('*', { parseAs: 'buffer' }, (_request, body, done) => {
  const raw = (body as Buffer).toString().trim()
  if (!raw) return done(null, {})
  try {
    done(null, JSON.parse(raw))
  } catch {
    done(null, {})
  }
})

await app.register(swagger, openapiOptions(HOST, PORT))
await app.register(swaggerUi, { routePrefix: '/docs' })
await app.register(apiRoutes)

// The built app is served by the same process, so the browser talks to one origin and one port.
if (existsSync(DIST)) {
  await app.register(fastifyStatic, { root: DIST })
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api')) return reply.code(404).send({ error: 'Nie ma takiego zasobu' })
    return reply.sendFile('index.html')
  })
}

await app.listen({ port: PORT, host: HOST })
startFolderBackups(message => app.log.info(message))
console.log(`LingoCat: http://${HOST}:${PORT}  |  API: /docs  |  baza: ${DB_PATH}`)
console.log(`Profile backups are written automatically to: ${BACKUP_DIR}`)
