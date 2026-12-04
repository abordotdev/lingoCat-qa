/**
 * A short load test of the local API with autocannon: `npm run test:load`.
 *
 * Starts its own server on a separate port with a throwaway SQLite file (never the family's database),
 * seeds one profile with 50 cards, then hits four endpoints - two reads, one dictionary search and one
 * write - for a few seconds each and prints latency and throughput. It fails (exit code 1) if any
 * request errors, answers anything other than 2xx, or the 99th percentile latency is over the budget.
 *
 * This is a smoke-level load test for a single-family app on one machine, not a capacity test.
 * Numbers depend on the machine and on what else is running on it.
 */

import { spawn } from 'node:child_process'
import { rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import autocannon from 'autocannon'

const PORT = Number(process.env.LOAD_PORT ?? 5480)
const BASE = `http://127.0.0.1:${PORT}`
const SECONDS = Number(process.env.LOAD_SECONDS ?? 5)
const CONNECTIONS = Number(process.env.LOAD_CONNECTIONS ?? 10)
const P99_BUDGET_MS = Number(process.env.LOAD_P99_BUDGET_MS ?? 500)
const DB = join(tmpdir(), `lingocat-load-${Date.now()}.db`)

const server = spawn(process.execPath, ['server/index.ts'], {
  env: { ...process.env, PORT: String(PORT), LINGOCAT_DB: DB, LINGOCAT_BACKUP_DIR: join(tmpdir(), 'lingocat-load-backups') },
  stdio: 'ignore',
})

async function waitForServer() {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      if ((await fetch(`${BASE}/api/health`)).ok) return
    } catch {
      // not listening yet
    }
    await new Promise(resolve => setTimeout(resolve, 200))
  }
  throw new Error(`The server did not answer on ${BASE}`)
}

const json = (method: string, body: unknown) => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})

type Row = {
  endpoint: string
  requests: number
  'req/s': number
  'p50 ms': number
  'p90 ms': number
  'p99 ms': number
  'max ms': number
  errors: number
  non2xx: number
}

let failed = false
try {
  await waitForServer()
  const profile = await (await fetch(`${BASE}/api/profiles`, json('POST', { name: `Load-${Date.now()}` }))).json()
  for (let index = 0; index < 50; index++) {
    await fetch(`${BASE}/api/profiles/${profile.id}/cards`, json('POST', { polish: `słowo${index}`, english: `word${index}` }))
  }

  const targets = [
    { endpoint: 'GET /api/health', path: '/api/health' },
    { endpoint: 'GET /api/profiles/{id}/cards (50 cards)', path: `/api/profiles/${profile.id}/cards` },
    { endpoint: 'GET /api/words?q=s', path: '/api/words?q=s' },
    { endpoint: 'PUT /api/profiles/{id}/progress', path: `/api/profiles/${profile.id}/progress`, ...json('PUT', { coins: 10, fun: 50 }) },
  ]

  const rows: Row[] = []
  for (const { endpoint, path, ...request } of targets) {
    const result = await autocannon({ url: BASE + path, connections: CONNECTIONS, duration: SECONDS, ...request })
    rows.push({
      endpoint,
      requests: result.requests.total,
      'req/s': Math.round(result.requests.average),
      'p50 ms': result.latency.p50,
      'p90 ms': result.latency.p90,
      'p99 ms': result.latency.p99,
      'max ms': result.latency.max,
      errors: result.errors + result.timeouts,
      non2xx: result.non2xx,
    })
  }

  console.log(`\nLoad test: ${CONNECTIONS} connections, ${SECONDS}s per endpoint, p99 budget ${P99_BUDGET_MS} ms\n`)
  console.table(rows)
  for (const row of rows) {
    const problems = [
      row.errors > 0 && `${row.errors} errors`,
      row.non2xx > 0 && `${row.non2xx} non-2xx answers`,
      row['p99 ms'] > P99_BUDGET_MS && `p99 ${row['p99 ms']} ms over the ${P99_BUDGET_MS} ms budget`,
    ].filter(Boolean)
    if (problems.length) {
      failed = true
      console.error(`FAIL ${row.endpoint}: ${problems.join(', ')}`)
    }
  }
  if (!failed) console.log('PASS: no errors, only 2xx answers, every p99 within budget')
} finally {
  server.kill()
  await new Promise(resolve => server.once('exit', resolve))
  for (const suffix of ['', '-wal', '-shm']) rmSync(DB + suffix, { force: true })
}
process.exit(failed ? 1 : 0)
