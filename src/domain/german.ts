import { ABOUT_ME, ADJECTIVES, GAPS, NOUNS, NUMBERS, OPINIONS, OPPOSITES, PERSON_PL, SENTENCES, VERBS } from '../data/german'
import type { Article, Person } from '../data/german'
import { pickRandomCards } from './game'

/**
 * The German course: one pool of everything in chapter 2, four games that each draw from the whole
 * of it, and the pre-test review. Built from the material in data/german.ts. Pure functions only - the view in GermanView.tsx asks for questions and reports scores.
 */

export type ChoiceQuestion = {
  kind: 'choice'
  id: string
  prompt: string
  /** A smaller line under the prompt, usually the Polish meaning. */
  sub?: string
  emoji?: string
  /** German read out when the answer is found (or, for listening questions, as the question itself). */
  say?: string
  /** The question is the sound alone: the prompt text is an instruction, the word is not printed. */
  listen?: boolean
  options: string[]
  answer: string
  /** Options are der/die/das and are coloured like the three houses. */
  articles?: boolean
}

export type TypeQuestion = {
  kind: 'type'
  id: string
  prompt: string
  sub?: string
  emoji?: string
  /** Every spelling that counts; the first is the one shown when the child gives up. */
  accept: string[]
  say?: string
}

export type OrderQuestion = {
  kind: 'order'
  id: string
  /** The sentence in Polish; the child builds the German. */
  prompt: string
  /** The German words, shuffled. */
  words: string[]
  answer: string
}

export type Question = ChoiceQuestion | TypeQuestion | OrderQuestion

export type Flashcard = { id: string; front: string; back: string; emoji?: string; article?: Article; say: string }

export type Game = { id: string; title: string; emoji: string; description: string; build: (random?: () => number) => Question[] }

/** A stable number for a string, so option order is the same every time (and in every test run). */
export const hash = (text: string) => Array.from(text).reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) | 0, 7)

/** Same items, in an order fixed by `seed`. Not random on purpose: see "optionRank" in the English games. */
export const stableShuffle = <T>(items: T[], seed: string, key: (item: T) => string = String): T[] =>
  [...items].sort((a, b) => hash(seed + key(a)) - hash(seed + key(b)))

/**
 * German spelling is checked strictly: an umlaut or ß typed as a plain letter is wrong, because it is
 * wrong on the test. Only case, surrounding spaces and a final full stop or question mark are forgiven.
 */
export const normalizeGerman = (text: string) =>
  text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.?!]+$/, '')
    .toLocaleLowerCase('de')

export const isGermanAnswerCorrect = (typed: string, accept: string[]) =>
  accept.some(answer => normalizeGerman(answer) === normalizeGerman(typed))

/** The words of a sentence as tiles. Punctuation stays stuck to its word, as it is printed. */
export const sentenceWords = (sentence: string) => sentence.split(' ').filter(Boolean)

/**
 * Tiles in an order that is never already the answer: a sentence that arrives solved teaches nothing.
 * Two identical words (rare here) make some orders indistinguishable, which is why the comparison is on
 * the joined text and not on positions.
 */
export function shuffledWords(sentence: string): string[] {
  const words = sentenceWords(sentence)
  if (words.length < 2) return words
  for (let attempt = 0; attempt < 8; attempt++) {
    const order = stableShuffle(
      words.map((word, index) => `${index}:${word}`),
      `${sentence}#${attempt}`,
    ).map(entry => entry.slice(entry.indexOf(':') + 1))
    if (order.join(' ') !== words.join(' ')) return order
  }
  return [...words.slice(1), words[0]]
}

export const isOrderCorrect = (built: string[], answer: string) => built.join(' ') === sentenceWords(answer).join(' ')

/** The other answers offered next to the right one: drawn from `pool`, never equal to it, never twice. */
function distractors(answer: string, pool: string[], count: number, seed: string): string[] {
  const others = [...new Set(pool)].filter(item => item !== answer)
  return stableShuffle(others, seed).slice(0, count)
}

function choice(id: string, fields: Omit<ChoiceQuestion, 'kind' | 'id' | 'options'>, pool: string[], count = 2): ChoiceQuestion {
  const options = stableShuffle([fields.answer, ...distractors(fields.answer, pool, count, id)], `${id}:place`)
  return { kind: 'choice', id, options, ...fields }
}

const order = (id: string, pl: string, de: string): OrderQuestion => ({
  kind: 'order',
  id,
  prompt: pl,
  words: shuffledWords(de),
  answer: de,
})

// ---------------------------------------------------------------- question builders, one per game

export const articleQuestions = (): ChoiceQuestion[] =>
  NOUNS.map(noun => ({
    kind: 'choice',
    id: `article:${noun.word}`,
    prompt: noun.word,
    sub: noun.pl,
    emoji: noun.emoji,
    say: `${noun.article} ${noun.word}`,
    options: ['der', 'die', 'das'],
    answer: noun.article,
    articles: true,
  }))

export const nounTypingQuestions = (): TypeQuestion[] =>
  NOUNS.map(noun => ({
    kind: 'type',
    id: `noun:${noun.word}`,
    prompt: `Napisz po niemiecku: „${noun.pl}”`,
    emoji: noun.emoji,
    accept: [`${noun.article} ${noun.word}`, noun.word],
    say: `${noun.article} ${noun.word}`,
  }))

export const numberListeningQuestions = (): ChoiceQuestion[] =>
  NUMBERS.map(number =>
    choice(
      `hear:${number.value}`,
      { prompt: 'Jaką liczbę słyszysz?', say: number.de, listen: true, answer: String(number.value) },
      NUMBERS.map(item => String(item.value)),
      3,
    ),
  )

export const numberTypingQuestions = (): TypeQuestion[] =>
  NUMBERS.map(number => ({
    kind: 'type',
    id: `number:${number.value}`,
    prompt: `Napisz po niemiecku liczbę ${number.value}`,
    sub: number.pl,
    accept: [number.de],
    say: number.de,
  }))

export const adjectiveMeaningQuestions = (): ChoiceQuestion[] =>
  ADJECTIVES.map(word =>
    choice(
      `adj:${word.de}`,
      { prompt: `Co znaczy „${word.de}”?`, emoji: word.emoji, say: word.de, answer: word.pl },
      ADJECTIVES.map(item => item.pl),
    ),
  )

export const oppositeQuestions = (): ChoiceQuestion[] =>
  OPPOSITES.map(pair =>
    choice(
      `opposite:${pair.de}`,
      {
        prompt: `Przeciwieństwo słowa „${pair.de}”`,
        sub: `${pair.pl} ↔ ?`,
        say: `${pair.de}, ${pair.opposite.replace(' / ', ', ')}`,
        answer: pair.opposite,
      },
      OPPOSITES.map(item => item.opposite),
    ),
  )

export const opinionQuestions = (): ChoiceQuestion[] =>
  OPINIONS.map(opinion =>
    choice(
      `opinion:${opinion.de}`,
      { prompt: opinion.de, sub: 'Co to znaczy?', say: opinion.de, answer: opinion.pl },
      OPINIONS.map(item => item.pl),
    ),
  )

const PERSON_WORD: Record<Person, string> = { ich: 'ich', du: 'du', 'er/sie': 'er' }

export const conjugationQuestions = (): ChoiceQuestion[] =>
  VERBS.flatMap(verb =>
    (Object.entries(verb.forms) as [Person, string][]).map(([person, form]) => {
      // The infinitive is a wrong answer for every person, so every verb has at least three options.
      const pool = [...Object.values(verb.forms), verb.infinitive]
      return choice(
        `verb:${verb.infinitive}:${person}`,
        {
          prompt: `${person} ___`,
          sub: `${verb.infinitive} (${verb.pl}) · ${PERSON_PL[person]}`,
          say: `${PERSON_WORD[person]} ${form}`,
          answer: form,
        },
        pool,
      )
    }),
  )

export const gapQuestions = (): ChoiceQuestion[] =>
  GAPS.map(gap => ({
    kind: 'choice',
    id: `gap:${gap.before}${gap.gap}${gap.after}`,
    prompt: `${gap.before}___${gap.after}`,
    sub: gap.pl,
    say: `${gap.before}${gap.gap}${gap.after}`,
    options: stableShuffle(gap.choices, `gap:${gap.gap}:place`),
    answer: gap.gap,
  }))

export const sentenceOrderQuestions = (): OrderQuestion[] =>
  SENTENCES.map(sentence => order(`order:${sentence.de}`, sentence.pl, sentence.de))

export const aboutMeOrderQuestions = (): OrderQuestion[] => ABOUT_ME.map(sentence => order(`me:${sentence.de}`, sentence.pl, sentence.de))

/** "How do you ask…" - the three questions of section 7, each matched to its Polish meaning. */
export const askQuestions = (): ChoiceQuestion[] =>
  SENTENCES.filter(sentence => sentence.de.endsWith('?')).map(sentence =>
    choice(
      `ask:${sentence.de}`,
      { prompt: `Jak zapytasz po niemiecku: „${sentence.pl}”`, say: sentence.de, answer: sentence.de },
      SENTENCES.filter(item => item.de.endsWith('?')).map(item => item.de),
    ),
  )
/** "Co to znaczy?" for the nouns: the German with its article, the Polish to pick. */
export const nounMeaningQuestions = (): ChoiceQuestion[] =>
  NOUNS.map(noun =>
    choice(
      `noun-meaning:${noun.word}`,
      { prompt: `Co znaczy „${noun.article} ${noun.word}”?`, emoji: noun.emoji, say: `${noun.article} ${noun.word}`, answer: noun.pl },
      NOUNS.map(item => item.pl),
    ),
  )

/** Polish to German for the describing words. Two of them share "świetny", so either German counts. */
export const adjectiveTypingQuestions = (): TypeQuestion[] =>
  ADJECTIVES.map(word => ({
    kind: 'type',
    id: `adj-type:${word.de}`,
    prompt: `Napisz po niemiecku: „${word.pl}”`,
    emoji: word.emoji,
    accept: [word.de, ...ADJECTIVES.filter(item => item.pl === word.pl && item.de !== word.de).map(item => item.de)],
    say: word.de,
  }))

/** Heard, not read: a German word or sentence is spoken and the child picks what it means in Polish. */
export const wordListeningQuestions = (): ChoiceQuestion[] => {
  const words = [
    ...NOUNS.map(noun => ({ id: noun.word, de: `${noun.article} ${noun.word}`, pl: noun.pl, sentence: false })),
    ...ADJECTIVES.map(word => ({ id: word.de, de: word.de, pl: word.pl, sentence: false })),
    ...SENTENCES.map(sentence => ({ id: sentence.de, de: sentence.de, pl: sentence.pl, sentence: true })),
  ]
  // Wrong answers come from the same kind of thing, so a sentence is never offered beside a single word.
  return words.map(word =>
    choice(
      `hear-word:${word.id}`,
      { prompt: 'Co słyszysz? Wybierz, co to znaczy.', say: word.de, listen: true, answer: word.pl },
      words.filter(item => item.sentence === word.sentence).map(item => item.pl),
    ),
  )
}

// ---------------------------------------------------------------- one pool: chapter 2

/**
 * Every flashcard of the chapter in one deck. It used to be seven lessons with a deck each, but the
 * material is one test and the child revises it as one.
 */
export const FLASHCARDS: Flashcard[] = (() => {
  const cards: Flashcard[] = [
    ...NOUNS.map(noun => ({
      id: `noun:${noun.word}`,
      front: `${noun.article} ${noun.word}`,
      back: noun.pl,
      emoji: noun.emoji,
      article: noun.article,
      say: `${noun.article} ${noun.word}`,
    })),
    ...NUMBERS.map(number => ({
      id: `number:${number.value}`,
      front: number.de,
      back: `${number.value} · ${number.pl}`,
      emoji: String(number.value),
      say: number.de,
    })),
    ...ADJECTIVES.map(word => ({ id: `adj:${word.de}`, front: word.de, back: word.pl, emoji: word.emoji, say: word.de })),
    ...VERBS.flatMap(verb =>
      (Object.entries(verb.forms) as [Person, string][]).map(([person, form]) => ({
        id: `verb:${verb.infinitive}:${person}`,
        front: `${person} ${form}`,
        back: `${PERSON_PL[person]} · ${verb.pl}`,
        say: `${PERSON_WORD[person]} ${form}`,
      })),
    ),
    ...[...SENTENCES, ...OPINIONS, ...ABOUT_ME].map(sentence => ({
      id: `sentence:${sentence.de}`,
      front: sentence.de,
      back: sentence.pl,
      say: sentence.de,
    })),
  ]
  // "Das Buch ist interessant." is both an opinion and a sentence about oneself; show it once.
  return cards.filter((card, index) => cards.findIndex(other => other.id === card.id) === index)
})()

/** What each game draws from. Exported so the tests can check every question, not just one draw. */
export const GAME_POOLS: Record<string, () => Question[]> = {
  quiz: () => [
    ...articleQuestions(),
    ...nounMeaningQuestions(),
    ...adjectiveMeaningQuestions(),
    ...oppositeQuestions(),
    ...opinionQuestions(),
    ...conjugationQuestions(),
    ...gapQuestions(),
    ...askQuestions(),
  ],
  write: () => [...nounTypingQuestions(), ...numberTypingQuestions(), ...adjectiveTypingQuestions()],
  listen: () => [...numberListeningQuestions(), ...wordListeningQuestions()],
  order: () => [...sentenceOrderQuestions(), ...aboutMeOrderQuestions()],
}

const draw =
  (pool: () => Question[], take: number) =>
  (random: () => number = Math.random) =>
    pickRandomCards(pool(), take, random)

/** Four games, each over the whole chapter. Every round is a fresh random draw from its pool. */
export const GAMES: Game[] = [
  {
    id: 'quiz',
    title: 'Quiz',
    emoji: '🧠',
    description: 'Der, die, das, znaczenia, odmiana i luki w zdaniach. Wszystko z rozdziału 2.',
    build: draw(GAME_POOLS.quiz, 20),
  },
  {
    id: 'write',
    title: 'Napisz po niemiecku',
    emoji: '⌨️',
    description: 'Rzeczowniki, liczby i przymiotniki. Pisz z ä, ö, ü i ß.',
    build: draw(GAME_POOLS.write, 15),
  },
  {
    id: 'listen',
    title: 'Co słyszysz?',
    emoji: '👂',
    description: 'Posłuchaj słowa, liczby albo zdania i wybierz, co znaczy.',
    build: draw(GAME_POOLS.listen, 15),
  },
  {
    id: 'order',
    title: 'Ułóż zdanie',
    emoji: '🧱',
    description: 'Ułóż niemieckie zdanie z rozsypanych słów.',
    build: draw(GAME_POOLS.order, 8),
  },
]

export const findGame = (id: string) => GAMES.find(game => game.id === id)

// ---------------------------------------------------------------- the review before the test

/** `gameId` is where "Poćwicz" on the results screen sends the child to practise that part. */
export type ReviewStage = { id: string; title: string; emoji: string; gameId: string; questions: Question[] }

/** An opinion heard, not read: the sentence is spoken and the child picks its Polish meaning. */
const opinionListeningQuestions = (): ChoiceQuestion[] =>
  OPINIONS.map(opinion =>
    choice(
      `hear-opinion:${opinion.de}`,
      { prompt: 'Co słyszysz? Wybierz, co to znaczy.', say: opinion.de, listen: true, answer: opinion.pl },
      OPINIONS.map(item => item.pl),
    ),
  )

/** True when `sentence` is already asked as a gap, so building it again would ask the same thing twice. */
const isGapSentence = (sentence: string) => GAPS.some(gap => `${gap.before}${gap.gap}${gap.after}` === sentence)

/**
 * The review goes through the whole chapter, and asks about each thing once. Each noun, number,
 * adjective, opinion, verb form and sentence gets exactly one question, in one form, so the child is not
 * asked about "der Ball" three times while "elf" never comes up. Where two parts of the material say the
 * same thing - "Wie heißt du?" is both a sentence and a gap, "Das Buch ist interessant." both an opinion
 * and a sentence about oneself - it is asked once.
 *
 * Which form a number or an extra adjective gets (heard or typed) is drawn afresh each time, as is the
 * order within a stage, so a second go is not a memory test of the first.
 */
export function buildReview(random: () => number = Math.random): ReviewStage[] {
  const mix = <T>(items: T[]) => pickRandomCards(items, Infinity, random)

  const numbers = mix(NUMBERS)
  const half = Math.ceil(numbers.length / 2)
  const heard = new Set(numbers.slice(0, half).map(number => number.value))
  const numberQuestions = [
    ...numberListeningQuestions().filter(question => heard.has(Number(question.answer))),
    // Typing question ids are "number:<value>".
    ...numberTypingQuestions().filter(question => !heard.has(Number(question.id.split(':')[1]))),
  ]

  // The opposite pairs already cover every describing word except these; they are typed.
  const inPairs = new Set(OPPOSITES.flatMap(pair => [pair.de, ...pair.opposite.split(' / ')]))
  const extraAdjectives = adjectiveTypingQuestions().filter(question => !inPairs.has(question.accept[0]))

  // Verb forms the gap sentences do not already ask for.
  const gapAnswers = new Set(GAPS.map(gap => gap.gap))
  const extraForms = conjugationQuestions().filter(question => !gapAnswers.has(question.answer))

  const opinionTexts = new Set(OPINIONS.map(opinion => opinion.de))
  const sentences = [...sentenceOrderQuestions(), ...aboutMeOrderQuestions()].filter(
    question => !isGapSentence(question.answer) && !opinionTexts.has(question.answer),
  )

  const stages: Omit<ReviewStage, 'questions'>[] = [
    { id: 'articles', title: 'Der, die, das', emoji: '🏠', gameId: 'quiz' },
    { id: 'numbers', title: 'Liczby 10–20', emoji: '🔢', gameId: 'listen' },
    { id: 'adjectives', title: 'Jaki jest?', emoji: '🌈', gameId: 'quiz' },
    { id: 'opinions', title: 'Co o tym myślisz?', emoji: '💬', gameId: 'listen' },
    { id: 'verbs', title: 'Czasownik w zdaniu', emoji: '🧩', gameId: 'quiz' },
    { id: 'sentences', title: 'Ułóż zdanie', emoji: '🧱', gameId: 'order' },
  ]
  const questions: Record<string, Question[]> = {
    articles: articleQuestions(),
    numbers: numberQuestions,
    adjectives: [...oppositeQuestions(), ...extraAdjectives],
    opinions: opinionListeningQuestions(),
    verbs: [...gapQuestions(), ...extraForms],
    sentences,
  }
  return stages.map(stage => ({ ...stage, questions: mix(questions[stage.id]) }))
}

/** How many stages the review has, for the tile on the German home screen. */
export const REVIEW_STAGE_COUNT = 6

export type StageResult = { stageId: string; score: number; total: number; missed: string[] }

/** A stage below this share of first-try answers is named on the results screen as worth another go. */
export const WEAK_BELOW = 0.75

export const weakStages = (results: StageResult[]) =>
  results.filter(result => result.total > 0 && result.score / result.total < WEAK_BELOW).map(result => result.stageId)
