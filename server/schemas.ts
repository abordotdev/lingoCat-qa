/** JSON Schemas double as request validation and as the source of the Swagger docs. */

export const profileSchema = {
  type: 'object',
  required: ['id', 'name', 'createdAt', 'updatedAt'],
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
  },
} as const

export const cardSchema = {
  type: 'object',
  required: ['id', 'polish', 'english', 'level', 'dueAt'],
  properties: {
    id: { type: 'string' },
    polish: { type: 'string', minLength: 1, maxLength: 60 },
    english: { type: 'string', minLength: 1, maxLength: 60 },
    /* Either an emoji character or a path to a drawn icon under /assets/icons, hence the room. */
    emoji: { type: 'string', maxLength: 64 },
    category: { type: 'string', maxLength: 40 },
    image: { type: ['string', 'null'] },
    studySet: { type: ['string', 'null'], maxLength: 60 },
    level: { type: 'integer', minimum: 0, maximum: 5 },
    dueAt: { type: 'string' },
  },
} as const

export const errorSchema = {
  type: 'object',
  required: ['error'],
  properties: { error: { type: 'string' }, details: { type: 'string' } },
} as const

export const newProfileBody = {
  type: 'object',
  required: ['name'],
  additionalProperties: false,
  properties: { name: { type: 'string', minLength: 1, maxLength: 30 } },
} as const

export const renameProfileBody = {
  type: 'object',
  required: ['name'],
  additionalProperties: false,
  properties: { name: { type: 'string', minLength: 1, maxLength: 30 } },
} as const

export const newCardBody = {
  type: 'object',
  required: ['polish', 'english'],
  additionalProperties: false,
  properties: {
    id: { type: 'string' },
    polish: { type: 'string', minLength: 1, maxLength: 60 },
    english: { type: 'string', minLength: 1, maxLength: 60 },
    /* Either an emoji character or a path to a drawn icon under /assets/icons, hence the room. */
    emoji: { type: 'string', maxLength: 64 },
    category: { type: 'string', maxLength: 40 },
    image: { type: ['string', 'null'] },
    studySet: { type: ['string', 'null'], maxLength: 60 },
    level: { type: 'integer', minimum: 0, maximum: 5 },
    dueAt: { type: 'string' },
  },
} as const

export const progressBody = {
  type: 'object',
  additionalProperties: true,
  properties: {
    lessons: { type: 'integer', minimum: 0 },
    games: { type: 'integer', minimum: 0 },
    correctAnswers: { type: 'integer', minimum: 0 },
    streak: { type: 'integer', minimum: 0 },
    coins: { type: 'integer', minimum: 0 },
    fed: { type: 'number', minimum: 0, maximum: 100 },
    energy: { type: 'number', minimum: 0, maximum: 100 },
    cleanliness: { type: 'number', minimum: 0, maximum: 100 },
    fun: { type: 'number', minimum: 0, maximum: 100 },
    ownedItems: { type: 'array', items: { type: 'string' } },
    equippedItems: { type: 'array', items: { type: 'string' } },
  },
} as const

export const profileIdParam = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', minLength: 1 } },
} as const

export const cardParams = {
  type: 'object',
  required: ['id', 'cardId'],
  properties: { id: { type: 'string', minLength: 1 }, cardId: { type: 'string', minLength: 1 } },
} as const

export const wordQuery = {
  type: 'object',
  required: ['q'],
  properties: {
    q: { type: 'string', minLength: 1, maxLength: 60 },
    limit: { type: 'integer', minimum: 1, maximum: 50, default: 10 },
  },
} as const
