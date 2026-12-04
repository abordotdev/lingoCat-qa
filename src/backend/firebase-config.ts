/*
 * The public web config of the Firebase project. Committing it is correct: every one of these values
 * is shipped to the browser with the app, so none of them is a secret. What keeps one child from
 * reading another child's cards is firestore.rules, not this file.
 */
export const firebaseConfig = {
  apiKey: '', // removed from the public copy; set your own Firebase web config
  authDomain: 'lingocat-app.firebaseapp.com',
  projectId: 'lingocat-app',
  storageBucket: 'lingocat-app.firebasestorage.app',
  messagingSenderId: '',
  appId: '',
}

/**
 * Firebase only offers login by e-mail address, and the children have no mailboxes. A nick is glued
 * onto this domain to make an address Firebase accepts; nothing is ever sent to it and the child
 * never sees it. Accounts are created by hand in the Firebase console, so there is no sign-up form.
 */
export const AUTH_EMAIL_DOMAIN = 'lingocat.app.local'

/** "ola" -> "ola@lingocat.app.local". Case and stray spaces are flattened so a nick always lands on one account. */
export function nickToEmail(nick: string): string {
  return `${String(nick).trim().toLowerCase()}@${AUTH_EMAIL_DOMAIN}`
}

/** The other way round, for showing the child their own nick after they log in. */
export function emailToNick(email: string | null | undefined): string {
  const at = String(email || '').indexOf('@')
  return at > 0 ? String(email).slice(0, at) : ''
}
