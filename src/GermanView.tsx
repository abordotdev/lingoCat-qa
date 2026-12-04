import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowLeft, ArrowRight, RotateCcw, Volume2 } from 'lucide-react'
import type { GermanProgress } from './types'
import {
  FLASHCARDS,
  GAMES,
  REVIEW_STAGE_COUNT,
  buildReview,
  findGame,
  isGermanAnswerCorrect,
  isOrderCorrect,
  weakStages,
} from './domain/german'
import { pickRandomCards } from './domain/game'
import type { ChoiceQuestion, Flashcard, Game, OrderQuestion, Question, ReviewStage, StageResult, TypeQuestion } from './domain/german'
import { speakGerman } from './germanSpeech'
import './german.css'

/**
 * The German course: chapter 2 of the textbook as one pool. It lives beside the English app rather than inside it: its words are not cards in
 * the deck, its games are not the four English ones, and switching language in the sidebar is the only
 * way in. What it shares with the rest is the reward side - coins, the chest and the cat.
 */

/** How many goes at typing or ordering one answer before it is shown, as in "Napisz słówko". */
const TRIES = 3
const NEXT_AFTER_RIGHT_MS = 1300
/** After three misses the right answer stays on screen this long before the next question. */
const NEXT_AFTER_REVEAL_MS = 3000

let audio: AudioContext | null = null
/** A short right-or-wrong sound. Kept here so this file does not reach into App.tsx. */
function beep(right: boolean) {
  try {
    audio ??= new AudioContext()
    const notes = right ? [660, 880] : [220]
    notes.forEach((frequency, index) => {
      const oscillator = audio!.createOscillator()
      const gain = audio!.createGain()
      oscillator.type = right ? 'sine' : 'triangle'
      oscillator.frequency.value = frequency
      const start = audio!.currentTime + index * 0.1
      gain.gain.setValueAtTime(0.12, start)
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18)
      oscillator.connect(gain).connect(audio!.destination)
      oscillator.start(start)
      oscillator.stop(start + 0.2)
    })
  } catch {
    /* No sound is better than a broken game. */
  }
}

type Screen =
  | { kind: 'home' }
  | { kind: 'cards' }
  | { kind: 'game'; game: Game; questions: Question[]; round: number }
  | { kind: 'review'; stages: ReviewStage[]; round: number }

export function GermanView({
  german,
  catUnlocked,
  rewardCat,
  onGameDone,
  onReviewDone,
  onTitleChange,
}: {
  german: GermanProgress
  catUnlocked: boolean
  /** The white cat as the room draws it (picture plus eyes), shown on the review tile as the prize. */
  rewardCat: ReactNode
  onGameDone: (gameId: string, score: number, total: number) => void
  onReviewDone: (score: number, total: number) => void
  onTitleChange: (title: string) => void
}) {
  const [screen, setScreen] = useState<Screen>({ kind: 'home' })

  useEffect(() => {
    onTitleChange(
      screen.kind === 'home'
        ? 'Niemiecki przed sprawdzianem'
        : screen.kind === 'review'
          ? 'Powtórka przed sprawdzianem'
          : screen.kind === 'game'
            ? screen.game.title
            : 'Fiszki',
    )
  }, [screen, onTitleChange])

  const goHome = () => setScreen({ kind: 'home' })
  // `round` makes "Zagraj jeszcze raz" a fresh component, so nothing from the last go carries over.
  const startGame = (game: Game, round = 0) => setScreen({ kind: 'game', game, questions: game.build(), round })
  const startReview = (round = 0) => setScreen({ kind: 'review', stages: buildReview(), round })

  if (screen.kind === 'review')
    return (
      <ReviewRunner
        key={screen.round}
        stages={screen.stages}
        firstTime={!catUnlocked}
        onDone={onReviewDone}
        onExit={goHome}
        onAgain={() => startReview(screen.round + 1)}
        onPractice={gameId => {
          const game = findGame(gameId)
          if (game) startGame(game)
        }}
      />
    )

  if (screen.kind === 'game')
    return (
      <QuestionRunner
        key={screen.round}
        title={screen.game.title}
        questions={screen.questions}
        onExit={goHome}
        onDone={(score, total) => onGameDone(screen.game.id, score, total)}
        onAgain={() => startGame(screen.game, screen.round + 1)}
      />
    )

  if (screen.kind === 'cards') return <FlashDeck onExit={goHome} />

  return (
    <section className="de-home">
      <button className="de-review-hero" onClick={() => startReview()}>
        <span className="de-review-icon">🎯</span>
        <span className="de-review-text">
          <small>{REVIEW_STAGE_COUNT} ETAPÓW · CAŁY ROZDZIAŁ 2, KAŻDA RZECZ RAZ</small>
          <b>Powtórka przed sprawdzianem</b>
          <span>
            {catUnlocked
              ? `Biały kot jest już Twój! Powtórka zrobiona ${german.reviews ?? 1} ${(german.reviews ?? 1) === 1 ? 'raz' : 'razy'}, ostatni wynik: ${Math.round((german.lastReview ?? 0) * 100)}%.`
              : 'Za zrobioną powtórkę czeka nagroda: nowy, biały kot!'}
          </span>
        </span>
        <span className={`de-review-prize ${catUnlocked ? 'won' : ''}`} data-testid="de-prize">
          {rewardCat}
          {!catUnlocked && <em>🔒</em>}
        </span>
      </button>
      <h2 className="de-section-title">Rozdział 2 – wszystko razem</h2>
      <div className="game-grid de-activities">
        <button onClick={() => setScreen({ kind: 'cards' })}>
          <div>🃏</div>
          <span>FISZKI</span>
          <h3>Fiszki</h3>
          <p>{FLASHCARDS.length} fiszek z całego rozdziału. Kliknij kartę, żeby ją odwrócić.</p>
        </button>
        {GAMES.map(game => (
          <button key={game.id} onClick={() => startGame(game)}>
            <div>{game.emoji}</div>
            <span>{bestLabel(german.best?.[game.id])}</span>
            <h3>{game.title}</h3>
            <p>{game.description}</p>
          </button>
        ))}
      </div>
    </section>
  )
}

const bestLabel = (best?: number) => (best === undefined ? 'NOWA GRA' : `NAJLEPIEJ ${Math.round(best * 100)}%`)

// ---------------------------------------------------------------- flashcards

function FlashDeck({ onExit }: { onExit: () => void }) {
  // Shuffled once per opening: a hundred cards in textbook order would always start with the same twenty nouns.
  const [cards] = useState(() => pickRandomCards(FLASHCARDS, Infinity))
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const card: Flashcard = cards[index]
  const go = (step: number) => {
    setFlipped(false)
    setIndex(previous => (previous + step + cards.length) % cards.length)
  }
  return (
    <section className="de-flash">
      <div className="game-session-header">
        <button onClick={onExit} aria-label="Wróć do menu">
          <ArrowLeft size={20} />
          <span>Wstecz</span>
        </button>
        <div>
          <small>FISZKI</small>
          <h2>Rozdział 2</h2>
        </div>
        <b>
          {index + 1}/{cards.length}
        </b>
      </div>
      <button
        className={`de-flashcard ${flipped ? 'flipped' : ''} ${card.article ? `de-${card.article}` : ''}`}
        data-testid="de-flashcard"
        onClick={() => {
          setFlipped(!flipped)
          if (!flipped) speakGerman(card.say)
        }}
      >
        {card.emoji && <span className="de-flash-emoji">{card.emoji}</span>}
        <b>{flipped ? card.back : card.front}</b>
        <small>{flipped ? card.front : 'Kliknij, żeby zobaczyć po polsku'}</small>
      </button>
      <div className="de-flash-controls">
        <button onClick={() => go(-1)} aria-label="Poprzednia fiszka">
          <ArrowLeft size={20} />
        </button>
        <button onClick={() => speakGerman(card.say)} aria-label="Posłuchaj">
          <Volume2 size={20} /> Posłuchaj
        </button>
        <button onClick={() => go(1)} aria-label="Następna fiszka">
          <ArrowRight size={20} />
        </button>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- one round of questions

function QuestionRunner({
  title,
  questions,
  stageLabel,
  onExit,
  onDone,
  onAgain,
  onFinished,
}: {
  title: string
  questions: Question[]
  /** Shown above the question during the review ("Etap 2 z 7"). */
  stageLabel?: string
  onExit: () => void
  /** Called once, when the last question is answered. */
  onDone?: (score: number, total: number, missed: string[]) => void
  onAgain?: () => void
  /** Replaces the results screen: the review moves straight on to its next stage. */
  onFinished?: (score: number, total: number, missed: string[]) => void
}) {
  const [index, setIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [missed, setMissed] = useState<string[]>([])
  const reported = useRef(false)
  const done = index >= questions.length

  useEffect(() => {
    if (!done || reported.current) return
    reported.current = true
    onDone?.(score, questions.length, missed)
    onFinished?.(score, questions.length, missed)
  }, [done, score, missed, questions.length, onDone, onFinished])

  if (done)
    return onFinished ? null : (
      <div className="empty-state de-done">
        <div>{score === questions.length ? '🏆' : '🏅'}</div>
        <h2>
          Wynik: {score}/{questions.length}
        </h2>
        {missed.length > 0 ? (
          <div className="de-missed">
            <b>Do powtórki:</b>
            <ul>
              {missed.map(item => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p>Wszystko za pierwszym razem. Super!</p>
        )}
        <div className="de-done-actions">
          {onAgain && (
            <button onClick={onAgain}>
              <RotateCcw size={18} /> Zagraj jeszcze raz
            </button>
          )}
          <button onClick={onExit}>Wróć do menu</button>
        </div>
      </div>
    )

  const question = questions[index]
  /** `right` is whether it was right on the first try; a revealed answer counts as missed. */
  const next = (right: boolean) => {
    if (right) setScore(value => value + 1)
    else setMissed(list => [...list, answerLine(question)])
    setIndex(value => value + 1)
  }
  return (
    <div className="quiz de-quiz">
      <div className="game-session-header">
        <button onClick={onExit} aria-label="Wyjdź z gry">
          <ArrowLeft size={20} />
          <span>Wstecz</span>
        </button>
        <div>
          <small>{stageLabel ?? 'NIEMIECKI'}</small>
          <h2>{title}</h2>
        </div>
        <b>
          {index + 1}/{questions.length}
        </b>
      </div>
      {question.kind === 'choice' && <ChoiceRound key={question.id + index} question={question} onNext={next} />}
      {question.kind === 'type' && <TypeRound key={question.id + index} question={question} onNext={next} />}
      {question.kind === 'order' && <OrderRound key={question.id + index} question={question} onNext={next} />}
    </div>
  )
}

/** The line listed under "Do powtórki": the question with its right answer. */
function answerLine(question: Question) {
  if (question.kind === 'choice')
    return question.listen
      ? `${question.say} = ${question.answer}`
      : `${question.prompt.replace('___', `[${question.answer}]`)}${question.prompt.includes('___') ? '' : ` → ${question.answer}`}`
  if (question.kind === 'type') return `${question.prompt.replace('Napisz po niemiecku', '').replace(/^[: ]+/, '')} → ${question.accept[0]}`
  return `${question.prompt} → ${question.answer}`
}

function Feedback({ state, text }: { state: 'right' | 'wrong' | 'revealed'; text: string }) {
  const label = state === 'right' ? 'DOBRZE!' : state === 'revealed' ? 'NIE SZKODZI' : 'SPRÓBUJ JESZCZE RAZ'
  return (
    <div className={`feedback feedback-panel ${state === 'right' ? 'correct' : state === 'revealed' ? 'revealed' : 'wrong'}`} role="status">
      <b>{label}</b>
      {text}
    </div>
  )
}

function ChoiceRound({ question, onNext }: { question: ChoiceQuestion; onNext: (right: boolean) => void }) {
  const [wrong, setWrong] = useState<string[]>([])
  const [solved, setSolved] = useState(false)
  useEffect(() => {
    if (question.listen && question.say) speakGerman(question.say)
  }, [question])
  const choose = (option: string) => {
    if (solved || wrong.includes(option)) return
    if (option !== question.answer) {
      beep(false)
      setWrong(list => [...list, option])
      return
    }
    beep(true)
    setSolved(true)
    if (question.say) speakGerman(question.say)
    window.setTimeout(() => onNext(wrong.length === 0), NEXT_AFTER_RIGHT_MS)
  }
  const filled = question.prompt.includes('___') && solved ? question.prompt.replace('___', question.answer) : question.prompt
  return (
    <>
      {question.listen ? (
        <button className="listening-speaker" onClick={() => question.say && speakGerman(question.say)} aria-label="Odtwórz jeszcze raz">
          <Volume2 size={52} />
          <span>Posłuchaj jeszcze raz</span>
        </button>
      ) : (
        <>
          {question.emoji && <div className="quiz-picture de-picture">{question.emoji}</div>}
          <h2 className="de-prompt">
            {filled.split('___').map((part, partIndex, parts) => (
              <span key={partIndex}>
                {part}
                {partIndex < parts.length - 1 && <span className="de-gap">?</span>}
              </span>
            ))}
            {question.say && !question.listen && (
              <button className="de-say" onClick={() => speakGerman(question.say!)} aria-label="Posłuchaj">
                <Volume2 size={20} />
              </button>
            )}
          </h2>
        </>
      )}
      <p className="de-sub">{question.listen ? question.prompt : question.sub}</p>
      <div className={`quiz-options ${question.articles ? 'de-houses' : ''}`}>
        {question.options.map(option => (
          <button
            key={option}
            className={`${question.articles ? `de-${option}` : ''} ${solved && option === question.answer ? 'answer-correct' : wrong.includes(option) ? 'answer-wrong' : ''}`}
            disabled={solved || wrong.includes(option)}
            onClick={() => choose(option)}
          >
            {question.articles && <span aria-hidden="true">🏠</span>}
            {option}
            {wrong.includes(option) && <strong>✕</strong>}
            {solved && option === question.answer && <strong>✓</strong>}
          </button>
        ))}
      </div>
      {solved && <Feedback state="right" text={question.say ?? question.answer} />}
      {!solved && wrong.length > 0 && <Feedback state="wrong" text="To nie to. Wybierz inną odpowiedź." />}
    </>
  )
}

const SPECIAL = ['ä', 'ö', 'ü', 'ß']

function TypeRound({ question, onNext }: { question: TypeQuestion; onNext: (right: boolean) => void }) {
  const [typed, setTyped] = useState('')
  const [tries, setTries] = useState(0)
  const [state, setState] = useState<'' | 'right' | 'wrong' | 'revealed'>('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])
  const finished = state === 'right' || state === 'revealed'
  const insert = (letter: string) => {
    const field = input.current
    const start = field?.selectionStart ?? typed.length
    const end = field?.selectionEnd ?? typed.length
    setTyped(typed.slice(0, start) + letter + typed.slice(end))
    setState('')
    window.setTimeout(() => {
      field?.focus()
      field?.setSelectionRange(start + 1, start + 1)
    }, 0)
  }
  const check = () => {
    if (finished || !typed.trim()) return
    if (isGermanAnswerCorrect(typed, question.accept)) {
      beep(true)
      setState('right')
      if (question.say) speakGerman(question.say)
      window.setTimeout(() => onNext(tries === 0), NEXT_AFTER_RIGHT_MS)
      return
    }
    beep(false)
    const missedNow = tries + 1
    setTries(missedNow)
    if (missedNow < TRIES) return setState('wrong')
    setState('revealed')
    if (question.say) speakGerman(question.say)
    window.setTimeout(() => onNext(false), NEXT_AFTER_REVEAL_MS)
  }
  return (
    <>
      {question.emoji && <div className="quiz-picture de-picture">{question.emoji}</div>}
      <h2 className="de-prompt">{question.prompt}</h2>
      {question.sub && <p className="de-sub">{question.sub}</p>}
      <div className="typing-answer">
        <input
          ref={input}
          aria-label="Twoja odpowiedź"
          disabled={finished}
          value={typed}
          onChange={event => {
            setTyped(event.target.value)
            setState('')
          }}
          onKeyDown={event => {
            if (event.key === 'Enter') check()
          }}
          placeholder="Wpisz po niemiecku…"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <button disabled={!typed.trim() || finished} onClick={check}>
          Sprawdź
        </button>
      </div>
      <div className="de-letters" aria-label="Niemieckie litery">
        {SPECIAL.map(letter => (
          <button key={letter} disabled={finished} onClick={() => insert(letter)}>
            {letter}
          </button>
        ))}
      </div>
      {state === 'right' && <Feedback state="right" text={`„${question.accept[0]}” – napisane poprawnie.`} />}
      {state === 'wrong' && (
        <Feedback state="wrong" text={`Sprawdź literki. Zostały ${TRIES - tries} ${TRIES - tries === 1 ? 'próba' : 'próby'}.`} />
      )}
      {state === 'revealed' && <Feedback state="revealed" text={`Poprawnie jest: „${question.accept[0]}”`} />}
    </>
  )
}

function OrderRound({ question, onNext }: { question: OrderQuestion; onNext: (right: boolean) => void }) {
  /** Indexes into `question.words`, in the order the child placed them. */
  const [built, setBuilt] = useState<number[]>([])
  const [tries, setTries] = useState(0)
  const [state, setState] = useState<'' | 'right' | 'wrong' | 'revealed'>('')
  const finished = state === 'right' || state === 'revealed'
  const words = useMemo(() => question.words, [question])
  const place = (wordIndex: number) => {
    if (finished) return
    setState('')
    setBuilt(list => (list.includes(wordIndex) ? list.filter(item => item !== wordIndex) : [...list, wordIndex]))
  }
  const check = () => {
    if (finished || built.length !== words.length) return
    if (
      isOrderCorrect(
        built.map(item => words[item]),
        question.answer,
      )
    ) {
      beep(true)
      setState('right')
      speakGerman(question.answer)
      window.setTimeout(() => onNext(tries === 0), NEXT_AFTER_RIGHT_MS + 400)
      return
    }
    beep(false)
    const missedNow = tries + 1
    setTries(missedNow)
    if (missedNow < TRIES) return setState('wrong')
    setState('revealed')
    speakGerman(question.answer)
    window.setTimeout(() => onNext(false), NEXT_AFTER_REVEAL_MS)
  }
  return (
    <>
      <h2 className="de-prompt">„{question.prompt}”</h2>
      <p className="de-sub">Ułóż to zdanie po niemiecku. Kliknij słowa po kolei.</p>
      <div className={`de-sentence ${state}`} data-testid="de-sentence">
        {state === 'revealed' ? (
          question.answer
        ) : built.length === 0 ? (
          <span className="de-placeholder">Tu pojawi się zdanie</span>
        ) : (
          built.map(item => (
            <button key={item} onClick={() => place(item)} disabled={finished}>
              {words[item]}
            </button>
          ))
        )}
      </div>
      <div className="de-tiles">
        {words.map((word, wordIndex) => (
          <button
            key={wordIndex}
            className={built.includes(wordIndex) ? 'used' : ''}
            disabled={finished || built.includes(wordIndex)}
            onClick={() => place(wordIndex)}
          >
            {word}
          </button>
        ))}
      </div>
      <div className="de-done-actions">
        <button disabled={finished || built.length === 0} onClick={() => setBuilt([])}>
          Wyczyść
        </button>
        <button disabled={finished || built.length !== words.length} onClick={check}>
          Sprawdź
        </button>
      </div>
      {state === 'right' && <Feedback state="right" text={question.answer} />}
      {state === 'wrong' && (
        <Feedback state="wrong" text={`Kolejność jeszcze nie ta. Zostały ${TRIES - tries} ${TRIES - tries === 1 ? 'próba' : 'próby'}.`} />
      )}
      {state === 'revealed' && <Feedback state="revealed" text={`Poprawnie jest: „${question.answer}”`} />}
    </>
  )
}

// ---------------------------------------------------------------- the review before the test

function ReviewRunner({
  stages,
  firstTime,
  onDone,
  onExit,
  onAgain,
  onPractice,
}: {
  stages: ReviewStage[]
  firstTime: boolean
  onDone: (score: number, total: number) => void
  onExit: () => void
  onAgain: () => void
  onPractice: (gameId: string) => void
}) {
  const [stage, setStage] = useState(0)
  // Read once: finishing the review unlocks the cat, and the results screen must still say it was the first time.
  const [wonCat] = useState(firstTime)
  /** Between stages a short card says what comes next, so the child knows where she is. */
  const [between, setBetween] = useState(true)
  const [results, setResults] = useState<StageResult[]>([])
  const reported = useRef(false)
  const done = results.length === stages.length
  const total = stages.reduce((sum, item) => sum + item.questions.length, 0)
  const score = results.reduce((sum, item) => sum + item.score, 0)

  useEffect(() => {
    if (!done || reported.current) return
    reported.current = true
    onDone(score, total)
  }, [done, score, total, onDone])

  const progressBar = (
    <div className="de-stage-bar" aria-label="Etapy powtórki">
      {stages.map((item, index) => (
        <i key={item.id} className={index < results.length ? 'done' : index === stage ? 'now' : ''} title={item.title}>
          {item.emoji}
        </i>
      ))}
    </div>
  )

  if (done) {
    const weak = weakStages(results)
    return (
      <section className="empty-state de-done de-review-done">
        <div>{wonCat ? '🐱' : '🎯'}</div>
        <h2>
          Powtórka skończona! {score}/{total}
        </h2>
        {wonCat && <p className="de-unlock">Odblokowałaś nowego, białego kota! Zobaczysz go w zakładce Nagrody.</p>}
        <ul className="de-stage-results">
          {results.map((result, index) => (
            <li key={result.stageId} className={weak.includes(result.stageId) ? 'weak' : ''}>
              <span>{stages[index].emoji}</span>
              <b>{stages[index].title}</b>
              <em>
                {result.score}/{result.total}
              </em>
              {weak.includes(result.stageId) && <button onClick={() => onPractice(stages[index].gameId)}>Poćwicz</button>}
            </li>
          ))}
        </ul>
        {/* Every mistake of the whole review once more, with its right answer, so the last thing seen before the test is what to fix. */}
        {results.some(result => result.missed.length > 0) ? (
          <div className="de-missed" data-testid="de-review-missed">
            <b>Twoje błędy – zobacz jeszcze raz, jak powinno być:</b>
            <ul>
              {results
                .flatMap(result => result.missed)
                .map(item => (
                  <li key={item}>{item}</li>
                ))}
            </ul>
          </div>
        ) : (
          <p>Bez ani jednego błędu. Brawo!</p>
        )}
        <div className="de-done-actions">
          <button onClick={onAgain}>
            <RotateCcw size={18} /> Jeszcze raz
          </button>
          <button onClick={onExit}>Wróć do menu</button>
        </div>
      </section>
    )
  }

  const current = stages[stage]
  if (between)
    return (
      <section className="de-between">
        {progressBar}
        <span className="de-between-emoji">{current.emoji}</span>
        <small>
          ETAP {stage + 1} Z {stages.length}
        </small>
        <h2>{current.title}</h2>
        <p>{current.questions.length} pytań</p>
        <div className="de-done-actions">
          <button onClick={onExit}>Przerwij</button>
          <button onClick={() => setBetween(false)}>
            Zaczynam <ArrowRight size={18} />
          </button>
        </div>
      </section>
    )

  return (
    <>
      {progressBar}
      <QuestionRunner
        key={current.id}
        title={current.title}
        stageLabel={`ETAP ${stage + 1} Z ${stages.length}`}
        questions={current.questions}
        onExit={onExit}
        onFinished={(stageScore, stageTotal, missed) => {
          setResults(list => [...list, { stageId: current.id, score: stageScore, total: stageTotal, missed }])
          setStage(value => value + 1)
          setBetween(true)
        }}
      />
    </>
  )
}
