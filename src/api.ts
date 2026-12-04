/*
 * The single seam between the app and wherever its data lives. @backend is resolved by
 * vite.config.ts: the local Fastify server for `npm run build`, Firestore for `npm run build:web`.
 * Nothing else in src/ names a backend, so adding a third one would touch this alias and nothing more.
 */
export * from '@backend'
