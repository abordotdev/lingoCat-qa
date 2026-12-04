import { describe, expect, it } from 'vitest'
import { isEnglishAnswerCorrect, pickRandomCards, uniqueCardsByEnglish } from '../../src/domain/game'
import type { Card } from '../../src/types'

const card = (id: string, english: string): Card => ({
  id,
  english,
  polish: 'test',
  category: 'Test',
  emoji: '🧪',
  level: 0,
  dueAt: '',
  correct: 0,
  wrong: 0,
  createdAt: '',
})

describe('answer logic', () => {
  it('compares words regardless of case and spaces', () => {
    expect(isEnglishAnswerCorrect(' Flower ', 'flower')).toBe(true)
  })

  it('removes duplicate English answers', () => {
    const result = uniqueCardsByEnglish([card('a', 'flower'), card('b', ' Flower '), card('c', 'dog')])
    expect(result.map(item => item.english.trim().toLowerCase())).toEqual(['flower', 'dog'])
  })
})

describe('drawing words for a game', () => {
  const cards = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']

  it('takes as many words as it needs', () => {
    expect(pickRandomCards(cards, 8)).toHaveLength(8)
  })

  it('never repeats the same word within one round', () => {
    const drawn = pickRandomCards(cards, 8)
    expect(new Set(drawn).size).toBe(drawn.length)
  })

  it('gives back everything when there are fewer cards than rounds', () => {
    expect(pickRandomCards(['a', 'b'], 8)).toHaveLength(2)
  })

  it('leaves the input list untouched', () => {
    const original = [...cards]
    pickRandomCards(cards, 5)
    expect(cards).toEqual(original)
  })

  it('really shuffles instead of leaving the list in the same order', () => {
    // Fixed generator always swaps with the first slot, which rotates the deck by one.
    expect(pickRandomCards(cards, 4, () => 0)).toEqual(['b', 'c', 'd', 'e'])
  })

  it('gives every card a chance to make it into a game', () => {
    const seen = new Set<string>()
    for (let round = 0; round < 200; round++) pickRandomCards(cards, 3).forEach(card => seen.add(card))
    expect(seen.size).toBe(cards.length)
  })
})
