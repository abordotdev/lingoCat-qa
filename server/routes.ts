import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { FastifyInstance } from 'fastify'
import { db, newId, now } from './db.ts'
import type { CardRow, ProfileRow, SnapshotRow } from './db.ts'
import {
  cardParams,
  cardSchema,
  errorSchema,
  newCardBody,
  newProfileBody,
  profileIdParam,
  profileSchema,
  progressBody,
  renameProfileBody,
  wordQuery,
} from './schemas.ts'

type Word = { pl: string; en: string; category: string; emoji: string }
const words: Word[] = JSON.parse(readFileSync(resolve('src/data/dictionary.json'), 'utf8'))

const findProfile = (id: string) => db.prepare('SELECT * FROM profiles WHERE id = ?').get(id) as ProfileRow | undefined
const cardsOf = (profileId: string) =>
  db.prepare('SELECT * FROM cards WHERE profileId = ? ORDER BY polish').all(profileId) as unknown as CardRow[]

function progressOf(profileId: string) {
  const row = db.prepare('SELECT data FROM progress WHERE profileId = ?').get(profileId) as { data: string } | undefined
  return row ? JSON.parse(row.data) : {}
}

function toCard(row: CardRow) {
  const { profileId: _profileId, ...card } = row
  return card
}

/** Every route validates its input, so bad requests answer 400 without any hand-written checks. */
export async function apiRoutes(app: FastifyInstance) {
  app.get('/api/health', { schema: { tags: ['system'], summary: 'Whether the server and the database answer' } }, async () => ({
    status: 'ok',
    profiles: (db.prepare('SELECT COUNT(*) AS count FROM profiles').get() as { count: number }).count,
    time: now(),
  }))

  app.get(
    '/api/profiles',
    { schema: { tags: ['profiles'], summary: 'List of profiles', response: { 200: { type: 'array', items: profileSchema } } } },
    async () => db.prepare('SELECT * FROM profiles ORDER BY createdAt').all(),
  )

  app.post(
    '/api/profiles',
    {
      schema: {
        tags: ['profiles'],
        summary: 'New child profile',
        body: newProfileBody,
        response: { 201: profileSchema, 409: errorSchema },
      },
    },
    async (request, reply) => {
      const { name } = request.body as { name: string }
      if (db.prepare('SELECT id FROM profiles WHERE name = ?').get(name))
        return reply.code(409).send({ error: 'A profile with that name already exists' })
      const profile: ProfileRow = { id: newId('prof'), name, createdAt: now(), updatedAt: now() }
      db.prepare('INSERT INTO profiles (id, name, createdAt, updatedAt) VALUES (?, ?, ?, ?)').run(
        profile.id,
        profile.name,
        profile.createdAt,
        profile.updatedAt,
      )
      db.prepare('INSERT INTO progress (profileId, data, updatedAt) VALUES (?, ?, ?)').run(profile.id, '{}', now())
      return reply.code(201).send(profile)
    },
  )

  app.get(
    '/api/profiles/:id',
    {
      schema: {
        tags: ['profiles'],
        summary: 'A single profile',
        params: profileIdParam,
        response: { 200: profileSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const profile = findProfile((request.params as { id: string }).id)
      return profile ?? reply.code(404).send({ error: 'Nie ma takiego profilu' })
    },
  )

  app.patch(
    '/api/profiles/:id',
    {
      schema: {
        tags: ['profiles'],
        summary: 'Rename a profile',
        params: profileIdParam,
        body: renameProfileBody,
        response: { 200: profileSchema, 404: errorSchema, 409: errorSchema },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const { name } = request.body as { name: string }
      if (!findProfile(id)) return reply.code(404).send({ error: 'Nie ma takiego profilu' })
      const taken = db.prepare('SELECT id FROM profiles WHERE name = ? AND id <> ?').get(name, id)
      if (taken) return reply.code(409).send({ error: 'A profile with that name already exists' })
      db.prepare('UPDATE profiles SET name = ?, updatedAt = ? WHERE id = ?').run(name, now(), id)
      return findProfile(id)
    },
  )

  app.delete(
    '/api/profiles/:id',
    {
      schema: {
        tags: ['profiles'],
        summary: 'Delete a profile together with its cards',
        params: profileIdParam,
        response: { 204: { type: 'null' }, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      if (!findProfile(id)) return reply.code(404).send({ error: 'Nie ma takiego profilu' })
      db.prepare('DELETE FROM profiles WHERE id = ?').run(id)
      return reply.code(204).send()
    },
  )

  app.get(
    '/api/profiles/:id/progress',
    {
      schema: {
        tags: ['progress'],
        summary: 'Progress: coins, rewards, the state of the pet',
        params: profileIdParam,
        response: { 404: errorSchema },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      if (!findProfile(id)) return reply.code(404).send({ error: 'Nie ma takiego profilu' })
      return progressOf(id)
    },
  )

  app.put(
    '/api/profiles/:id/progress',
    {
      schema: { tags: ['progress'], summary: 'Save progress', params: profileIdParam, body: progressBody, response: { 404: errorSchema } },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      if (!findProfile(id)) return reply.code(404).send({ error: 'Nie ma takiego profilu' })
      db.prepare(
        'INSERT INTO progress (profileId, data, updatedAt) VALUES (?, ?, ?) ON CONFLICT(profileId) DO UPDATE SET data = excluded.data, updatedAt = excluded.updatedAt',
      ).run(id, JSON.stringify(request.body), now())
      return request.body
    },
  )

  app.get(
    '/api/profiles/:id/cards',
    {
      schema: {
        tags: ['cards'],
        summary: 'Cards of a profile',
        params: profileIdParam,
        response: { 200: { type: 'array', items: cardSchema }, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      if (!findProfile(id)) return reply.code(404).send({ error: 'Nie ma takiego profilu' })
      return cardsOf(id).map(toCard)
    },
  )

  app.post(
    '/api/profiles/:id/cards',
    {
      schema: {
        tags: ['cards'],
        summary: 'New card',
        params: profileIdParam,
        body: newCardBody,
        response: { 201: cardSchema, 404: errorSchema, 409: errorSchema },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      if (!findProfile(id)) return reply.code(404).send({ error: 'Nie ma takiego profilu' })
      const body = request.body as Partial<CardRow> & { polish: string; english: string }
      const duplicate = db.prepare('SELECT id FROM cards WHERE profileId = ? AND lower(polish) = lower(?)').get(id, body.polish)
      if (duplicate) return reply.code(409).send({ error: `That card already exists: ${body.polish}` })
      const card: CardRow = {
        id: body.id ?? newId('card'),
        profileId: id,
        polish: body.polish,
        english: body.english,
        emoji: body.emoji ?? '',
        category: body.category ?? '',
        image: body.image ?? null,
        studySet: body.studySet ?? null,
        level: body.level ?? 0,
        dueAt: body.dueAt ?? now(),
      }
      db.prepare(
        'INSERT INTO cards (id, profileId, polish, english, emoji, category, image, studySet, level, dueAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(
        card.id,
        card.profileId,
        card.polish,
        card.english,
        card.emoji,
        card.category,
        card.image,
        card.studySet,
        card.level,
        card.dueAt,
      )
      return reply.code(201).send(toCard(card))
    },
  )

  app.get(
    '/api/profiles/:id/cards/:cardId',
    { schema: { tags: ['cards'], summary: 'A single card', params: cardParams, response: { 200: cardSchema, 404: errorSchema } } },
    async (request, reply) => {
      const { id, cardId } = request.params as { id: string; cardId: string }
      const card = db.prepare('SELECT * FROM cards WHERE profileId = ? AND id = ?').get(id, cardId) as CardRow | undefined
      return card ? toCard(card) : reply.code(404).send({ error: 'Nie ma takiej fiszki' })
    },
  )

  app.put(
    '/api/profiles/:id/cards/:cardId',
    {
      schema: {
        tags: ['cards'],
        summary: 'Update a card, including its review level',
        params: cardParams,
        body: newCardBody,
        response: { 200: cardSchema, 404: errorSchema },
      },
    },
    async (request, reply) => {
      const { id, cardId } = request.params as { id: string; cardId: string }
      const existing = db.prepare('SELECT * FROM cards WHERE profileId = ? AND id = ?').get(id, cardId) as CardRow | undefined
      if (!existing) return reply.code(404).send({ error: 'Nie ma takiej fiszki' })
      const body = request.body as Partial<CardRow>
      const card: CardRow = { ...existing, ...body, id: cardId, profileId: id }
      db.prepare(
        'UPDATE cards SET polish = ?, english = ?, emoji = ?, category = ?, image = ?, studySet = ?, level = ?, dueAt = ? WHERE profileId = ? AND id = ?',
      ).run(
        card.polish,
        card.english,
        card.emoji,
        card.category,
        card.image ?? null,
        card.studySet ?? null,
        card.level,
        card.dueAt,
        id,
        cardId,
      )
      return toCard(card)
    },
  )

  app.delete(
    '/api/profiles/:id/cards/:cardId',
    {
      schema: { tags: ['cards'], summary: 'Delete a card', params: cardParams, response: { 204: { type: 'null' }, 404: errorSchema } },
    },
    async (request, reply) => {
      const { id, cardId } = request.params as { id: string; cardId: string }
      const result = db.prepare('DELETE FROM cards WHERE profileId = ? AND id = ?').run(id, cardId)
      if (!result.changes) return reply.code(404).send({ error: 'Nie ma takiej fiszki' })
      return reply.code(204).send()
    },
  )

  app.get(
    '/api/profiles/:id/state',
    { schema: { tags: ['sync'], summary: 'The whole profile state at once', params: profileIdParam, response: { 404: errorSchema } } },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      const profile = findProfile(id)
      if (!profile) return reply.code(404).send({ error: 'Nie ma takiego profilu' })
      return { profile, progress: progressOf(id), cards: cardsOf(id).map(toCard) }
    },
  )

  app.put(
    '/api/profiles/:id/state',
    {
      schema: {
        tags: ['sync'],
        summary: 'Overwrite the whole profile state, used by the app once the server is back',
        params: profileIdParam,
        body: {
          type: 'object',
          required: ['progress', 'cards'],
          properties: { progress: progressBody, cards: { type: 'array', items: newCardBody } },
        },
        response: { 404: errorSchema },
      },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      if (!findProfile(id)) return reply.code(404).send({ error: 'Nie ma takiego profilu' })
      const { progress, cards } = request.body as { progress: unknown; cards: CardRow[] }
      db.exec('BEGIN')
      try {
        db.prepare('DELETE FROM cards WHERE profileId = ?').run(id)
        const insert = db.prepare(
          'INSERT INTO cards (id, profileId, polish, english, emoji, category, image, studySet, level, dueAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
        cards.forEach(card =>
          insert.run(
            card.id ?? newId('card'),
            id,
            card.polish,
            card.english,
            card.emoji ?? '',
            card.category ?? '',
            card.image ?? null,
            card.studySet ?? null,
            card.level ?? 0,
            card.dueAt ?? now(),
          ),
        )
        db.prepare(
          'INSERT INTO progress (profileId, data, updatedAt) VALUES (?, ?, ?) ON CONFLICT(profileId) DO UPDATE SET data = excluded.data, updatedAt = excluded.updatedAt',
        ).run(id, JSON.stringify(progress), now())
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
      return { profile: findProfile(id), progress: progressOf(id), cards: cardsOf(id).map(toCard) }
    },
  )

  app.get(
    '/api/profiles/:id/backups',
    { schema: { tags: ['backups'], summary: 'List of backups of a profile', params: profileIdParam, response: { 404: errorSchema } } },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      if (!findProfile(id)) return reply.code(404).send({ error: 'Nie ma takiego profilu' })
      const rows = db
        .prepare('SELECT id, takenAt FROM snapshots WHERE profileId = ? ORDER BY takenAt DESC')
        .all(id) as unknown as SnapshotRow[]
      return rows
    },
  )

  app.post(
    '/api/profiles/:id/backups',
    {
      schema: { tags: ['backups'], summary: 'Take a backup of the profile state', params: profileIdParam, response: { 404: errorSchema } },
    },
    async (request, reply) => {
      const { id } = request.params as { id: string }
      if (!findProfile(id)) return reply.code(404).send({ error: 'Nie ma takiego profilu' })
      const snapshot = { id: newId('snap'), takenAt: now() }
      db.prepare('INSERT INTO snapshots (id, profileId, takenAt, data) VALUES (?, ?, ?, ?)').run(
        snapshot.id,
        id,
        snapshot.takenAt,
        JSON.stringify({ progress: progressOf(id), cards: cardsOf(id).map(toCard) }),
      )
      return reply.code(201).send(snapshot)
    },
  )

  app.post(
    '/api/profiles/:id/backups/:backupId/restore',
    {
      schema: {
        tags: ['backups'],
        summary: 'Restore a profile from a backup',
        params: { type: 'object', required: ['id', 'backupId'], properties: { id: { type: 'string' }, backupId: { type: 'string' } } },
        response: { 404: errorSchema },
      },
    },
    async (request, reply) => {
      const { id, backupId } = request.params as { id: string; backupId: string }
      const snapshot = db.prepare('SELECT * FROM snapshots WHERE id = ? AND profileId = ?').get(backupId, id) as SnapshotRow | undefined
      if (!snapshot) return reply.code(404).send({ error: 'Nie ma takiej kopii' })
      const { progress, cards } = JSON.parse(snapshot.data) as { progress: unknown; cards: CardRow[] }
      db.exec('BEGIN')
      try {
        db.prepare('DELETE FROM cards WHERE profileId = ?').run(id)
        const insert = db.prepare(
          'INSERT INTO cards (id, profileId, polish, english, emoji, category, image, studySet, level, dueAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
        cards.forEach(card =>
          insert.run(
            card.id,
            id,
            card.polish,
            card.english,
            card.emoji ?? '',
            card.category ?? '',
            card.image ?? null,
            card.studySet ?? null,
            card.level ?? 0,
            card.dueAt,
          ),
        )
        db.prepare('UPDATE progress SET data = ?, updatedAt = ? WHERE profileId = ?').run(JSON.stringify(progress), now(), id)
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
      return { restored: snapshot.takenAt, cards: cards.length }
    },
  )

  app.get(
    '/api/words',
    { schema: { tags: ['dictionary'], summary: 'Suggested translations and icons', querystring: wordQuery } },
    async request => {
      const { q, limit = 10 } = request.query as { q: string; limit?: number }
      const needle = q.trim().toLowerCase()
      const matches = words.filter(word => word.pl.toLowerCase().startsWith(needle) || word.en.toLowerCase().startsWith(needle))
      return { query: q, total: matches.length, results: matches.slice(0, limit) }
    },
  )
}
