/**
 * The code a child sends a friend so her cat appears on their trail.
 *
 * The code IS the data. There is no server, no account and no lookup: four bytes carry how far she
 * got and what her cat is wearing, and the nick rides along after a tilde. That is the whole reason
 * this feature can exist at all - the alternative was a shared database, rules about who may read
 * whose progress, and two children who both have to be online. A code goes over Messenger and works
 * a week later.
 *
 * The price is that a code is a photograph, not a window: it says where the friend was when she
 * copied it. To show a newer position she sends a newer code. Nothing refreshes on its own and
 * nothing pretends to.
 *
 *   A7bQxK~Mia
 *   ^^^^^^ four bytes, base64url            ^^^^^ nick, optional
 */

/**
 * Position in this list IS the number written into the code, so this is a wire format, not a
 * preference. Appending is safe. Reordering or removing an entry silently turns every code already
 * sent into a different outfit, so a retired item keeps its slot and is simply never chosen.
 */
export const WEARABLE_CODES: readonly string[] = [
  'crown',
  'bow',
  'glasses',
  'hat',
  'cap',
  'scarf',
  'party',
  'headphones',
  'wings',
  'sunglasses',
  'flower-crown',
  'cape',
  'eyepatch',
  'color-pink',
  'color-blue',
  'color-rainbow',
  'color-purple-pink',
  'color-mint',
  'color-orange',
  'color-gold',
  'color-pastel',
  'a_wreath',
  'a_bobble',
  'a_crown',
  'a_earmuffs',
  'a_jumper',
  'a_band',
  'a_dots',
  'a_rowan',
  'a_witch',
  'a_collar',
  'a_tailbow',
  'a_mittens',
]

/** 63 means "nothing in this slot" - it can never be a real index while the list is shorter. */
const EMPTY = 63
/** Three is what fits in four bytes beside the progress, and the cat cannot wear many more at once. */
const SLOTS = 3
const NICK_MAX = 16

export type FriendState = {
  /** Stops of the trail passed, 0-8. */
  stops: number
  /** What the cat is wearing, as item ids. Anything past the first three is dropped. */
  items: readonly string[]
  nick?: string
}

/** A nick travels in the open, so it is trimmed hard: no tilde, no spaces at the ends, 16 letters. */
export function cleanNick(nick: string | undefined): string {
  return (nick ?? '').replace(/~/g, '').trim().slice(0, NICK_MAX)
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

const toBase64url = (bytes: number[]): string => {
  let bits = 0
  let value = 0
  let out = ''
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 6) {
      bits -= 6
      out += ALPHABET[(value >> bits) & 63]
    }
  }
  if (bits > 0) out += ALPHABET[(value << (6 - bits)) & 63]
  return out
}

const fromBase64url = (text: string): number[] | undefined => {
  let bits = 0
  let value = 0
  const out: number[] = []
  for (const letter of text) {
    const index = ALPHABET.indexOf(letter)
    if (index < 0) return undefined
    value = (value << 6) | index
    bits += 6
    if (bits >= 8) {
      bits -= 8
      out.push((value >> bits) & 255)
    }
  }
  return out
}

/** Six bits over the first three bytes. It catches a typed character, not a determined forger. */
const checksum = (b: number[]): number => (b[0] ^ b[1] ^ b[2]) & 63

export function encodeFriend(state: FriendState): string {
  const stops = Math.min(8, Math.max(0, Math.round(state.stops)))
  const slots = [EMPTY, EMPTY, EMPTY]
  state.items
    .map(id => WEARABLE_CODES.indexOf(id))
    .filter(index => index >= 0)
    .slice(0, SLOTS)
    .forEach((index, slot) => {
      slots[slot] = index
    })

  // 4 bits stops, then three 6-bit slots, then 4 spare bits and the 6-bit checksum.
  const bytes = [(stops << 4) | (slots[0] >> 2), ((slots[0] & 3) << 6) | slots[1], slots[2] << 2, 0]
  bytes[3] = checksum(bytes)

  const nick = cleanNick(state.nick)
  return toBase64url(bytes) + (nick ? `~${encodeURIComponent(nick)}` : '')
}

export type DecodeResult = { ok: true; state: FriendState } | { ok: false; error: string }

/**
 * Pulled out of whatever the child pasted, which is usually a whole Messenger message. The code has
 * to stand as its own word: matching six characters anywhere in a sentence finds them in ordinary
 * text, and the checksum is only six bits, so one message in sixty-four would decode to a wrong
 * outfit and look perfectly fine.
 */
export function decodeFriend(text: string): DecodeResult {
  const match = /(?:^|\s)([A-Za-z0-9_-]{6})(~[^\s~]{1,48})?(?=\s|$)/.exec(text.trim())
  if (!match) return { ok: false, error: 'To nie wygląda na kod. Szukaj sześciu znaków, np. A7bQxK.' }

  const bytes = fromBase64url(match[1])
  if (!bytes || bytes.length < 4) return { ok: false, error: 'Ten kod jest uszkodzony.' }
  if (bytes[3] !== checksum(bytes)) return { ok: false, error: 'Ten kod jest uszkodzony. Sprawdź, czy skopiował się w całości.' }

  const stops = bytes[0] >> 4
  if (stops > 8) return { ok: false, error: 'Ten kod jest uszkodzony.' }

  const slots = [((bytes[0] & 15) << 2) | (bytes[1] >> 6), bytes[1] & 63, bytes[2] >> 2]
  const items = slots.filter(index => index !== EMPTY && index < WEARABLE_CODES.length).map(index => WEARABLE_CODES[index])

  let nick = ''
  if (match[2]) {
    try {
      nick = cleanNick(decodeURIComponent(match[2].slice(1)))
    } catch {
      /* A nick that will not decode is not worth refusing the whole code over. */
    }
  }
  return { ok: true, state: { stops, items, nick } }
}
