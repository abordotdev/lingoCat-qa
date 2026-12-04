/*
 * Imported first, and by this module rather than only by its wrappers: firebase.ts is what creates
 * the app and calls initializeFirestore with ignoreUndefinedProperties. Relying on the wrappers to
 * import it first meant that reordering two imports in App.tsx would have this module start the
 * default Firestore instance instead, after which firebase.ts's initializeFirestore throws.
 */
import './firebase'
import { getApps } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'

/**
 * Points the already-created Firebase app at the local emulators.
 *
 * This module exists only in the `emulator` build. The tablets are built with `--mode web`, which
 * resolves @backend and @auth to the real modules and never pulls this file in - the same reason the
 * household build cannot reach Firebase at all. There is no runtime flag anyone can trip.
 *
 * It reaches the instances through `getFirestore(app)` and `getAuth(app)` rather than importing them,
 * because firebase.ts keeps them private. Firebase caches one of each per app, so these are the very
 * objects firebase.ts is using - not new ones.
 *
 * Order matters and is handled by the two wrapper modules: each imports its target first, so the app,
 * the Firestore instance and the auth instance all exist by the time this runs, and this runs before
 * the app has had a chance to read or write anything.
 */
const app = getApps()[0]
if (!app) throw new Error('emulator-connect ran before Firebase was initialised')

connectFirestoreEmulator(getFirestore(app), '127.0.0.1', 8080)
connectAuthEmulator(getAuth(app), 'http://127.0.0.1:9099', { disableWarnings: true })
