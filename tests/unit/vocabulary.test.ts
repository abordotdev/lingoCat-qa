import { describe, expect, it } from 'vitest'
import { emojiForPolishWord } from '../../src/emojiMatcher'
import { findWord } from '../../src/wordKnowledge'

describe('school vocabulary', () => {
  it.each([
    ['różowy', 'pink', '🩷'],
    ['chomik', 'hamster', '🐹'],
    ['makaron', 'pasta', '🍝'],
    ['tańczyć', 'dance', '💃'],
    ['piórnik', 'pencil case', '👝'],
    ['łazienka', 'bathroom', '🛁'],
    ['skarpetki', 'socks', '🧦'],
    ['burza', 'storm', '⛈️'],
    ['spaghettini', 'spaghettini', '🍜'],
    ['pączek', 'doughnut', '🍩'],
  ])('recognises %s', (polish, english, emoji) => {
    expect(findWord(polish)?.english).toBe(english)
    expect(emojiForPolishWord(polish)).toBe(emoji)
  })
})

describe('vocabulary from the dictionary file', () => {
  it.each([
    ['lalka', 'doll', '🪆'],
    ['schody', 'stairs', '🪜'],
    ['pisak', 'felt-tip pen', '✒️'],
    ['kredki', 'crayons', '🖍️'],
    ['huśtawka', 'swing', '🎠'],
    ['poniedziałek', 'Monday', '📅'],
    ['strażak', 'firefighter', '🧑‍🚒'],
    ['siedem', 'seven', '7️⃣'],
    ['prysznic', 'shower', '🚿'],
  ])('knows %s together with its icon', (polish, english, emoji) => {
    expect(findWord(polish)?.english).toBe(english)
    expect(emojiForPolishWord(polish)).toBe(emoji)
  })

  it.each([
    ['baletnica', 'ballerina', '🩰'],
    ['hot dog', 'hot dog', '🌭'],
    ['kanapa', 'sofa', '🛋️'],
    ['kciuk', 'thumb', '👍'],
    ['sok pomarańczowy', 'orange juice', '🍹'],
    ['klaskać', 'clap', '👏'],
  ])('knows the added word %s', (polish, english, emoji) => {
    expect(findWord(polish)?.english).toBe(english)
    expect(emojiForPolishWord(polish)).toBe(emoji)
  })

  it('tells the wee and the water icons apart', () => {
    expect(emojiForPolishWord('siku')).not.toBe(emojiForPolishWord('woda'))
  })

  it('suggests a category for a new word', () => {
    expect(findWord('lalka')?.category).toBe('Zabawki')
  })
})
