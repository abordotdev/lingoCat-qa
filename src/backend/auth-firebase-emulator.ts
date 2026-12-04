/*
 * The cloud sign-in, pointed at the Auth emulator. Used only by `vite build --mode emulator`.
 *
 * Same ordering rule as firebase-emulator.ts: the target module first, the redirect second.
 * emulator-connect is a module, so it runs once however many wrappers import it.
 */
import './auth-firebase'
import './emulator-connect'

export * from './auth-firebase'
