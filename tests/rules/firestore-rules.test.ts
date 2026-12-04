import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, collection, getDocs } from 'firebase/firestore'

/**
 * The one thing keeping two children's data apart.
 *
 * The design says an account is one learner, and that what separates them is firestore.rules rather
 * than anything in the app. That claim had never been tested: the whole suite runs against the local
 * Fastify build, and the rules only exist in the cloud one. A bug in the app could have shown one
 * child the other's cards and nothing would have caught it.
 *
 * These run against the Firestore emulator, which is why they are not part of `npm test` - see
 * `npm run test:rules`, which starts the emulator, runs this file and shuts it down again.
 */
describe('firestore.rules: one account is one learner', () => {
  let env: RulesTestEnvironment

  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'lingocat-rules-test',
      firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
    })
  })

  afterAll(async () => env?.cleanup())
  beforeEach(async () => env.clearFirestore())

  /* Ala and Ola are the two children in the rest of the suite; the real names stay out of the repo. */
  const ala = () => env.authenticatedContext('ala').firestore()
  const ola = () => env.authenticatedContext('ola').firestore()
  const nobody = () => env.unauthenticatedContext().firestore()

  it('lets a child read and write their own profile', async () => {
    await assertSucceeds(setDoc(doc(ala(), 'users/ala'), { coins: 12 }))
    await assertSucceeds(getDoc(doc(ala(), 'users/ala')))
  })

  it('refuses another child the profile', async () => {
    await env.withSecurityRulesDisabled(async context => {
      await setDoc(doc(context.firestore(), 'users/ala'), { coins: 12 })
    })
    await assertFails(getDoc(doc(ola(), 'users/ala')))
    await assertFails(setDoc(doc(ola(), 'users/ala'), { coins: 9999 }))
  })

  /*
   * The subcollections are the point of the recursive wildcard in the rules. Firestore rules do not
   * cascade, so `match /users/{uid}` alone would leave every card readable by anyone - which is the
   * mistake a rules file copied from a single-document project makes.
   */
  it('refuses another child the cards underneath', async () => {
    await env.withSecurityRulesDisabled(async context => {
      await setDoc(doc(context.firestore(), 'users/ala/cards/dog'), { polish: 'pies' })
    })
    await assertSucceeds(getDoc(doc(ala(), 'users/ala/cards/dog')))
    await assertFails(getDoc(doc(ola(), 'users/ala/cards/dog')))
    await assertFails(getDocs(collection(ola(), 'users/ala/cards')))
  })

  it('refuses another child the snapshots underneath', async () => {
    await env.withSecurityRulesDisabled(async context => {
      await setDoc(doc(context.firestore(), 'users/ala/snapshots/2026-09-01'), { coins: 3 })
    })
    await assertSucceeds(getDoc(doc(ala(), 'users/ala/snapshots/2026-09-01')))
    await assertFails(getDoc(doc(ola(), 'users/ala/snapshots/2026-09-01')))
  })

  /* A collection added later must be covered by the wildcard without anyone remembering to add it. */
  it('covers a subcollection nobody has written yet', async () => {
    await assertSucceeds(setDoc(doc(ala(), 'users/ala/whatever-comes-next/x'), { a: 1 }))
    await assertFails(getDoc(doc(ola(), 'users/ala/whatever-comes-next/x')))
  })

  it('refuses a signed-out browser everything', async () => {
    await assertFails(getDoc(doc(nobody(), 'users/ala')))
    await assertFails(getDoc(doc(nobody(), 'users/ala/cards/dog')))
    await assertFails(setDoc(doc(nobody(), 'users/ala'), { coins: 1 }))
  })

  /* Firestore starts closed and the file writes no catch-all, so anything outside /users is denied. */
  it('refuses paths the rules never mention', async () => {
    await assertFails(getDoc(doc(ala(), 'somewhere-else/x')))
    await assertFails(setDoc(doc(ala(), 'somewhere-else/x'), { a: 1 }))
  })
})
