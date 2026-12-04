import type { Card } from '../types'

export const normalizeEnglish = (word: string) => word.trim().toLocaleLowerCase('en')

/**
 * Fisher-Yates draw. Sorting by `Math.random() - 0.5` looked random but kept the original order
 * often enough that a child saw the same handful of words every round.
 */
export function pickRandomCards<T>(cards: T[], count: number, random: () => number = Math.random): T[] {
  const pool = [...cards]
  for (let index = pool.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1))
    ;[pool[index], pool[swap]] = [pool[swap], pool[index]]
  }
  return pool.slice(0, count)
}

export function uniqueCardsByEnglish(cards: Card[]): Card[] {
  return [...new Map(cards.map(card => [normalizeEnglish(card.english), card])).values()]
}

export const isEnglishAnswerCorrect = (answer: string, expected: string) => normalizeEnglish(answer) === normalizeEnglish(expected)

/**
 * The icon a card falls back to when the dictionary has no picture for its word. Hundreds of words
 * share it, so it says nothing about which word is on the card.
 */
export const NO_PICTURE = '📝'

/**
 * "Co widzisz?" asks the child to name what is in the picture, so a card whose picture is the shared
 * fallback note is unanswerable — every such card looks the same. They are dropped from that game only:
 * in "Napisz słówko" and "Co słyszysz?" the question is the Polish word or the sound, and the picture
 * is decoration. A photo the child took always counts, whatever the dictionary knew.
 */
export const hasPicture = (card: Card) => Boolean(card.image) || Boolean(card.emoji && card.emoji !== NO_PICTURE)

export const cardsWithPicture = (cards: Card[]) => cards.filter(hasPicture)
