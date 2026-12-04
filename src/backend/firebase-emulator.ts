/*
 * The cloud backend, pointed at the Firestore emulator. Used only by `vite build --mode emulator`.
 *
 * The imports are in this order on purpose: './firebase' creates the app and its Firestore instance,
 * and only then can './emulator-connect' redirect it.
 */
import './firebase'
import './emulator-connect'

export * from './firebase'
