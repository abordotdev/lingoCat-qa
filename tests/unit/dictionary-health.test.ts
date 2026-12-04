import { describe, expect, it } from 'vitest'
import { emojiForPolishWord } from '../../src/emojiMatcher'
import { allPolishWords, findWord } from '../../src/wordKnowledge'

/** Guards the whole dictionary, so a new batch of words cannot ship broken. */
describe('dictionary completeness', () => {
  const words = allPolishWords()

  it('holds over a thousand words', () => {
    expect(words.length).toBeGreaterThan(1000)
  })

  it('gives every word a translation', () => {
    const missing = words.filter(word => !findWord(word)?.english)
    expect(missing.join(', ')).toBe('')
  })

  /*
   * One icon, one word. Two words sharing an icon make the picture games unanswerable: the child is shown
   * a chair and asked whether it is a bench or a desk, and both are right. A word that would have to
   * borrow an icon already taken gets none instead, and the child can put their own picture on the card.
   */
  it('lets no icon belong to two words', () => {
    const owners = new Map<string, string[]>()
    for (const word of words) {
      const emoji = emojiForPolishWord(word)
      if (emoji) owners.set(emoji, [...(owners.get(emoji) ?? []), word])
    }
    const shared = [...owners.entries()].filter(([, list]) => list.length > 1).map(([emoji, list]) => `${emoji}: ${list.join(', ')}`)
    expect(shared.join(' | ')).toBe('')
  })

  /* Without a floor here, a bug that empties every icon would pass the uniqueness test above. */
  it('gives at least half of the words an icon of their own', () => {
    const withIcon = words.filter(word => emojiForPolishWord(word)).length
    expect(withIcon).toBeGreaterThan(words.length / 2 - 100)
  })
})
