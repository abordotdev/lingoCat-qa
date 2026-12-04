import { describe, expect, it } from 'vitest'
import { ADJECTIVES, GAPS, NOUNS, NUMBERS, OPINIONS, VERBS } from '../../src/data/german'
import {
  FLASHCARDS,
  GAMES,
  GAME_POOLS,
  REVIEW_STAGE_COUNT,
  buildReview,
  conjugationQuestions,
  isGermanAnswerCorrect,
  isOrderCorrect,
  nounTypingQuestions,
  normalizeGerman,
  shuffledWords,
  weakStages,
} from '../../src/domain/german'
import type { Question } from '../../src/domain/german'

/** A fixed sequence instead of Math.random, so a draw is the same on every run. */
const seeded =
  (seed = 1) =>
  () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }

const everyQuestion = (): Question[] => Object.values(GAME_POOLS).flatMap(pool => pool())

describe('German material', () => {
  it('has the sixteen nouns kept from the test and the eleven numbers', () => {
    expect(NOUNS).toHaveLength(16)
    expect(NUMBERS.map(number => number.value)).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20])
  })

  it('gives every noun one of the three articles', () => {
    for (const noun of NOUNS) expect(['der', 'die', 'das']).toContain(noun.article)
  })

  it('is one pool: four games, each drawing from the whole chapter', () => {
    expect(GAMES.map(game => game.id)).toEqual(Object.keys(GAME_POOLS))
    const quizIds = GAME_POOLS.quiz().map(question => question.id.split(':')[0])
    for (const kind of ['article', 'noun-meaning', 'adj', 'opposite', 'opinion', 'verb', 'gap', 'ask']) expect(quizIds).toContain(kind)
  })

  it('draws a different round each time, but never the same question twice in one', () => {
    for (const game of GAMES) {
      const ids = game.build(seeded()).map(question => question.id)
      expect(new Set(ids).size, game.id).toBe(ids.length)
    }
    expect(GAMES[0].build(seeded(1)).map(question => question.id)).not.toEqual(GAMES[0].build(seeded(2)).map(question => question.id))
  })

  it('puts every flashcard of the chapter in one deck, each once', () => {
    const ids = FLASHCARDS.map(card => card.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain('noun:Ball')
    expect(ids).toContain('number:20')
    expect(ids).toContain('verb:sein:du')
    expect(ids.some(id => id.startsWith('place:'))).toBe(false)
  })

  it('has no question ids twice, because a round must not ask the same thing twice', () => {
    const ids = everyQuestion().map(question => question.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('German questions', () => {
  it('always offers the right answer, and never the same option twice', () => {
    for (const question of everyQuestion()) {
      if (question.kind !== 'choice') continue
      expect(question.options, question.id).toContain(question.answer)
      expect(new Set(question.options).size, question.id).toBe(question.options.length)
      expect(question.options.length, question.id).toBeGreaterThanOrEqual(2)
    }
  })

  it('keeps the options in the same order every time', () => {
    const first = conjugationQuestions().map(question => question.options.join('|'))
    const second = conjugationQuestions().map(question => question.options.join('|'))
    expect(second).toEqual(first)
  })

  it('never hands over a sentence that is already in order', () => {
    for (const question of everyQuestion()) {
      if (question.kind !== 'order') continue
      expect(question.words.join(' '), question.id).not.toBe(question.answer)
      expect([...question.words].sort(), question.id).toEqual(question.answer.split(' ').sort())
    }
  })
})

describe('checking German answers', () => {
  it('forgives case, spaces and a final full stop', () => {
    expect(isGermanAnswerCorrect('  der   ball. ', ['der Ball'])).toBe(true)
    expect(normalizeGerman('Wie heißt du?')).toBe('wie heißt du')
  })

  it('does not forgive a missing umlaut or ß, because the test would not', () => {
    expect(isGermanAnswerCorrect('zwolf', ['zwölf'])).toBe(false)
    expect(isGermanAnswerCorrect('Fussball', ['Fußball'])).toBe(false)
    expect(isGermanAnswerCorrect('zwölf', ['zwölf'])).toBe(true)
  })

  it('accepts a noun with or without its article', () => {
    const typing = nounTypingQuestions()
    const ball = typing.find(question => question.id === 'noun:Ball')
    expect(ball?.kind).toBe('type')
    if (ball?.kind !== 'type') return
    expect(isGermanAnswerCorrect('Ball', ball.accept)).toBe(true)
    expect(isGermanAnswerCorrect('der Ball', ball.accept)).toBe(true)
    expect(isGermanAnswerCorrect('die Ball', ball.accept)).toBe(false)
  })

  it('checks a built sentence word by word', () => {
    expect(isOrderCorrect(['Ich', 'komme', 'aus', 'Polen.'], 'Ich komme aus Polen.')).toBe(true)
    expect(isOrderCorrect(['Ich', 'aus', 'komme', 'Polen.'], 'Ich komme aus Polen.')).toBe(false)
    expect(shuffledWords('Ich komme aus Polen.').join(' ')).not.toBe('Ich komme aus Polen.')
  })
})

describe('the review before the test', () => {
  const review = buildReview(seeded())
  const questions = review.flatMap(stage => stage.questions)
  /** The German a question is about, whatever form it was asked in. */
  const subject = (question: Question) =>
    question.kind === 'choice' ? (question.say ?? question.prompt) : question.kind === 'type' ? question.accept[0] : question.answer

  it('goes through the chapter in six stages', () => {
    expect(review.map(stage => stage.id)).toEqual(['articles', 'numbers', 'adjectives', 'opinions', 'verbs', 'sentences'])
    expect(review).toHaveLength(REVIEW_STAGE_COUNT)
  })

  it('asks about every noun, number, opinion and gap sentence', () => {
    const asked = new Set(questions.map(subject))
    for (const noun of NOUNS) expect(asked, noun.word).toContain(`${noun.article} ${noun.word}`)
    for (const number of NUMBERS) expect(asked, number.de).toContain(number.de)
    for (const opinion of OPINIONS) expect(asked, opinion.de).toContain(opinion.de)
    for (const gap of GAPS) expect(asked, gap.pl).toContain(`${gap.before}${gap.gap}${gap.after}`)
  })

  it('covers every describing word, either in an opposite pair or on its own', () => {
    const text = questions.map(question => `${subject(question)} ${question.kind === 'choice' ? question.answer : ''}`).join(' | ')
    for (const word of ADJECTIVES) expect(text, word.de).toContain(word.de)
  })

  it('asks about each thing once, not three times in different games', () => {
    const subjects = questions.map(subject)
    expect(new Set(subjects).size).toBe(subjects.length)
    const ids = questions.map(question => question.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('is the same material however it is shuffled', () => {
    const other = buildReview(seeded(7)).flatMap(stage => stage.questions)
    expect(other).toHaveLength(questions.length)
  })

  it('names the stages with fewer than three in four right first time', () => {
    expect(
      weakStages([
        { stageId: 'articles', score: 8, total: 8, missed: [] },
        { stageId: 'numbers', score: 4, total: 6, missed: [] },
        { stageId: 'verbs', score: 6, total: 8, missed: [] },
      ]),
    ).toEqual(['numbers'])
  })
})

describe('the gap sentences', () => {
  it('always leave out the verb, and offer only forms of that verb', () => {
    const forms = VERBS.flatMap(verb => [verb.infinitive, ...Object.values(verb.forms)])
    for (const gap of GAPS) {
      expect(forms, gap.pl).toContain(gap.gap)
      for (const option of gap.choices) expect(forms, `${gap.pl}: ${option}`).toContain(option)
    }
  })
})
