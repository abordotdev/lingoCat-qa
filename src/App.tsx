import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { CSSProperties } from 'react'
import { BookOpen, Gamepad2, Home, Library, Pencil, Plus, RefreshCw, Sparkles, Volume2, X, Trash2, ArrowDown, ArrowRight, ArrowLeft, RotateCcw, Award, Settings } from 'lucide-react'
import { emojiSuggestions, starterCards } from './data'
import type { Card, Friend, Language, Progress, View } from './types'
import { GermanView } from './GermanView'
import { GERMAN_VOICE_KEY, speakGerman } from './germanSpeech'
import type { Profile } from './api'
import { NEEDS_LOGIN, createProfile, createServerBackup, fetchState, isServerUp, listProfiles, listServerBackups, pushState, restoreServerBackup } from './api'
import { enterGuest, isGuest, restore as restoreSession, signIn as signInWithNick, signOut as endSession } from '@auth'
import { isUnlocked, tryUnlock } from './gate'
import type { ServerBackup } from './api'
import type { Snapshot } from './storage'
import { activeProfileId, defaultProgress, forgetProfileForSession, hasDataToMigrate, migrateLegacyDataTo, profileChosenThisSession, rememberProfileForSession, replaceLocalState, setActiveProfile } from './storage'
import { applyPetDecay, backupFolderName, canUseBackupFolder, chooseBackupFolder, clearEverything, createBackup, deleteStoredCard, ensureFolderPermission, keepStoragePersistent, lastBackupAt, listSnapshots, loadProgress, loadStoredCards, markBackupDone, optimizeImage, restoreBackup, newCardId, restoreSnapshot, saveBackupToFolder, saveProgress, saveStoredCard, takeSnapshotIfDue } from './storage'
import { needsSnapshot, shouldRemindAboutBackup } from './domain/backup'
import { hasNewAppBuild, UPDATE_CHECK_MS } from './domain/update'
import dictionary from './data/dictionary.json'
import { decodeFriend, encodeFriend } from './domain/friendCode'
import { FINISH_REWARDS, STOP_COUNT, STOP_REWARDS, TRAIL_PACKS, isTrailScope, nextQueue, packName, stopState, testDone, trailFinished } from './domain/trail'
import { emojiForPolishWord } from './emojiMatcher'
import { closestPolishWord, findWord } from './wordKnowledge'
import { NO_PICTURE, cardsWithPicture, isEnglishAnswerCorrect, pickRandomCards, uniqueCardsByEnglish } from './domain/game'
import { accessorySlot, cleanPoop, trackPoop } from './domain/pet'
import { englishTime } from './domain/clock'
import { FittedPetAccessory } from './petAccessories'

/**
 * The chosen reader is one setting for the whole app, so the name is read back from storage whenever a
 * caller does not pass one. "Moje słówka", the flashcards in "Powtórka" and the pairs game all called
 * this without a name and silently spoke in the system default voice, which made the setting look
 * broken: it changed the voice in the games and nowhere else.
 */
function speak(word: string, voiceName?: string) {
  speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(word)
  utterance.lang = 'en-GB'; utterance.rate = 0.78
  const chosen = voiceName || localStorage.getItem('lingocat-voice') || ''
  const voice = speechSynthesis.getVoices().find(item => item.name === chosen)
  if (voice) { utterance.voice = voice; utterance.lang = voice.lang }
  speechSynthesis.speak(utterance)
}

/**
 * A squishy that talks: Polish, pitched as high as the voice goes and hurried, so it comes out squeaky
 * rather than like the lektor. Any Polish voice will do; without one the browser default still speaks.
 */
function squeakySay(text: string) {
  if (!('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'pl-PL'; utterance.pitch = 2; utterance.rate = 1.35
  const voice = speechSynthesis.getVoices().find(item => item.lang.toLowerCase().startsWith('pl'))
  if (voice) utterance.voice = voice
  speechSynthesis.speak(utterance)
}

/**
 * "Odśwież" for a device that already has the app installed. The service worker answers from its cache
 * whenever the network fails, so a tablet that was offline once can keep showing an old build long
 * after a new one is deployed, with no way for the child to force the issue — a tab reload goes through
 * the same worker. This throws the caches away, asks the worker to fetch a fresh copy of itself, and
 * reloads, so the next request has to reach the server.
 *
 * On the hosted build it also drops the mid-play session flag, so the next boot loads the account
 * from the cloud instead of keeping the browser copy (coins edited in the console would otherwise
 * stay invisible). The household build keeps the flag: clearing it would send the child back to
 * the profile picker.
 *
 * The button that calls this refuses to run while the tablet is offline: throwing the cache away with
 * no network to refill it from leaves the child with nothing to open.
 */
async function refreshApp() {
  /*
   * Every step is optional and the reload is not. A browser that refuses to open its cache store -
   * private mode, blocked site data - used to leave the button disabled on "Odświeżam…" for good,
   * which is a worse failure than not clearing the cache.
   */
  try {
    if ('caches' in window) {
      const names = await caches.keys()
      await Promise.all(names.map(name => caches.delete(name)))
    }
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration()
      await registration?.update()
    }
  } catch {
    /* Reloading past a stale worker is still worth trying. */
  }
  if (NEEDS_LOGIN) forgetProfileForSession()
  location.reload()
}

/**
 * A card shows one of three kinds of picture: a photo the child took (a data URL in `image`), a drawn
 * icon from the dictionary (a path under /assets/icons in `emoji`) or a plain emoji character. The
 * first two are files and belong in an <img>, the third is text. Every view that shows a card goes
 * through here, so teaching the app a new kind of picture means changing one place, not five.
 */
function CardPicture({ image, emoji, lazy }: { image?: string; emoji?: string; lazy?: boolean }) {
  const drawn = Boolean(emoji && (emoji.startsWith('/assets/') || emoji.startsWith('data:')))
  const file = image || (drawn ? emoji : '')
  /*
   * A photo the child took fills its frame; a drawn icon is a 64-square that has to fit inside one.
   * Sharing the `object-fit: cover` rule with photos scaled a 64px icon to the frame's width and cut
   * the middle out of it - on the flashcard that is a 510px square cropped to a 220px band.
   */
  if (file) return <img className={drawn && !image ? 'drawn-picture' : undefined} loading={lazy ? 'lazy' : undefined} src={file} alt=""/>
  return <>{emoji}</>
}

type Tone = { frequency: number; start: number; duration: number; type?: OscillatorType; volume?: number; glideTo?: number }

// One shared AudioContext for the whole page: browsers keep audio suspended until it is resumed
// after a user gesture, and closing the context after every sound cut the longer ones (the purr) short.
let sharedAudio: AudioContext | null = null

function audioContext() {
  const Ctx = window.AudioContext || (window as typeof window & { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  sharedAudio = sharedAudio ?? new Ctx()
  if (sharedAudio.state === 'suspended') void sharedAudio.resume()
  return sharedAudio
}

/**
 * Soft attack and release on every tone. The old envelope jumped straight to full volume and cut
 * off at the end, which clicked and crackled — it sounded broken rather than like a cat.
 */
/**
 * A gentle "mew": a pure sine with a quiet harmonic on top, a soft rise and fall in pitch and a
 * slow fade at both ends. Sawtooth waves gave a buzzy, harsh sound that did not fit a kitten.
 */
function playMeow(volume = 0.075) {
  const context = audioContext(), now = context.currentTime
  const end = now + 0.42
  const filter = context.createBiquadFilter()
  const gain = context.createGain()

  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(1200, now)
  filter.Q.setValueAtTime(0.7, now)

  gain.gain.setValueAtTime(0, now)
  gain.gain.linearRampToValueAtTime(volume, now + 0.09)
  gain.gain.setValueAtTime(volume, now + 0.24)
  gain.gain.linearRampToValueAtTime(0, end)
  filter.connect(gain).connect(context.destination)

  // Base note plus a much quieter octave; the pitch lifts a little and settles back down.
  ;[
    { type: 'sine' as OscillatorType, level: 1, base: 620, peak: 760, tail: 520 },
    { type: 'triangle' as OscillatorType, level: 0.18, base: 1240, peak: 1520, tail: 1040 },
  ].forEach(({ type, level, base, peak, tail }) => {
    const oscillator = context.createOscillator()
    const mix = context.createGain()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(base, now)
    oscillator.frequency.linearRampToValueAtTime(peak, now + 0.13)
    oscillator.frequency.linearRampToValueAtTime(tail, end)
    mix.gain.setValueAtTime(level, now)
    oscillator.connect(mix).connect(filter)
    oscillator.start(now)
    oscillator.stop(end + 0.02)
  })

  // Barely audible wobble, so the note breathes instead of sounding like a test tone.
  const vibrato = context.createOscillator()
  const depth = context.createGain()
  vibrato.frequency.setValueAtTime(11, now)
  depth.gain.setValueAtTime(7, now)
  vibrato.connect(depth).connect(filter.frequency)
  vibrato.start(now)
  vibrato.stop(end + 0.02)
}

function playTones(tones: Tone[]) {
  const context = audioContext(), now = context.currentTime
  tones.forEach(({ frequency, start, duration, type = 'triangle', volume = .12, glideTo }) => {
    const oscillator = context.createOscillator(), gain = context.createGain()
    const begin = now + start, end = begin + duration
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, begin)
    if (glideTo) oscillator.frequency.exponentialRampToValueAtTime(glideTo, end)
    gain.gain.setValueAtTime(0, begin)
    gain.gain.linearRampToValueAtTime(volume, begin + Math.min(.06, duration * .35))
    gain.gain.setValueAtTime(volume, end - Math.min(.08, duration * .4))
    gain.gain.linearRampToValueAtTime(0, end)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start(begin); oscillator.stop(end + .03)
  })
}

/** Shared by the Settings button and the reminder bar, so both stamp the "last backup" date. */
async function downloadBackup() {
  const backup = await createBackup()
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `lingocat-kopia-${backup.exportedAt.slice(0, 10)}.json`
  link.click()
  URL.revokeObjectURL(url)
  markBackupDone()
  return backup
}

/** How many words one game round covers. */
export const ROUNDS_PER_GAME = 8
/** The matching game shows ten pairs at once. */
/** How many goes at spelling one word before the app just shows it. */
const TYPING_TRIES = 3
export const PAIRS_PER_GAME = 10

const nav = [
  { id: 'home' as View, label: 'Start', icon: Home },
  { id: 'cards' as View, label: 'Moje słówka', icon: Library },
  { id: 'learn' as View, label: 'Powtórka', icon: BookOpen },
  { id: 'games' as View, label: 'Gry', icon: Gamepad2 },
  { id: 'rewards' as View, label: 'Nagrody', icon: Award },
  { id: 'settings' as View, label: 'Ustawienia', icon: Settings },
]

/** German has its own lessons and nothing else of the English side; rewards and settings are shared. */
const navGerman = [
  { id: 'german' as View, label: 'Lekcje', icon: BookOpen },
  { id: 'rewards' as View, label: 'Nagrody', icon: Award },
  { id: 'settings' as View, label: 'Ustawienia', icon: Settings },
]
const LANGUAGE_KEY = 'lingocat-language'
/** The views that exist in German mode; landing on any other one while learning German goes to the lessons. */
const GERMAN_VIEWS: View[] = ['german', 'rewards', 'settings']
/** Won by finishing "Powtórka przed sprawdzianem" for the first time. */
const SNOW_CAT = 'cat-snow'

export function App() {
  // Test hook: setting this key makes the app throw, which is how the crash screen is verified.
  if (localStorage.getItem('lingocat-crash-test')) throw new Error('Celowa awaria wywołana przez test')

  const [cards, setCards] = useState<Card[]>(starterCards)
  const [loading, setLoading] = useState(true)
  const [chosenView, setView] = useState<View>('home')
  const [adding, setAdding] = useState(false)
  const [editingCard, setEditingCard] = useState<Card | null>(null)
  const [toast, setToast] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [deletingCard, setDeletingCard] = useState<Card | null>(null)
  const [progress, setProgress] = useState<Progress>(loadProgress)
  const [voiceName, setVoiceName] = useState(() => localStorage.getItem('lingocat-voice') || '')
  const [userName, setUserName] = useState(() => localStorage.getItem('lingocat-user-name') || '')
  const [rewardChest, setRewardChest] = useState(false)
  const [gameTitle, setGameTitle] = useState('Wybierz grę')
  const [studyScope, setStudyScope] = useState(() => localStorage.getItem('lingocat-study-scope') || 'all')
  const [language, setLanguage] = useState<Language>(() => (localStorage.getItem(LANGUAGE_KEY) === 'de' ? 'de' : 'en'))
  const [germanTitle, setGermanTitle] = useState('Niemiecki przed sprawdzianem')
  const chooseLanguage = (next: Language) => { setLanguage(next); localStorage.setItem(LANGUAGE_KEY, next); setView(next === 'de' ? 'german' : 'home') }
  // A view from the other language (opening a profile lands on 'home', the cat suggests 'learn') shows that language's start instead.
  const view: View = language === 'de' && !GERMAN_VIEWS.includes(chosenView) ? 'german' : language === 'en' && chosenView === 'german' ? 'home' : chosenView

  const [remindBackup, setRemindBackup] = useState(false)
  const [updateAvailable, setUpdateAvailable] = useState(false)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [serverUp, setServerUp] = useState(true)
  const [pickingProfile, setPickingProfile] = useState(false)

  /** How much there is to lose: used to compare the browser copy with the database copy. */
  const richness = (progressValue: Progress, cardCount: number) =>
    cardCount + (progressValue.ownedItems?.length ?? 0) + (progressValue.games ?? 0) + (progressValue.lessons ?? 0)

  /**
   * The database is the durable copy. If the browser lost its data — cleared storage, a new
   * browser profile — the app used to show an empty room and then push that emptiness to the
   * server. Now the richer copy always wins on start-up.
   */
  const adoptServerStateIfRicher = async (chosen: Profile) => {
    const state = await fetchState(chosen.id).catch(() => null)
    if (!state) return
    const localProgress = loadProgress()
    const localCards = await loadStoredCards()
    const server = richness({ ...defaultProgress, ...state.progress }, state.cards.length)
    if (server <= richness(localProgress, localCards.length)) return
    await replaceLocalState(chosen.id, { ...defaultProgress, ...state.progress }, state.cards)
    setProgress(loadProgress())
    setCards(await loadStoredCards())
  }

  // One snapshot a day per child, kept in the database next to the live state.
  const takeDailyServerBackup = async (id: string) => {
    const backups = await listServerBackups(id).catch(() => null)
    if (!backups || !needsSnapshot(backups[0]?.takenAt, Date.now(), 20)) return
    await createServerBackup(id).catch(() => null)
  }

  const openProfile = async (chosen: Profile) => {
    setActiveProfile(chosen.id)
    rememberProfileForSession(chosen.id)
    const state = await fetchState(chosen.id).catch(() => null)
    if (state && (state.cards.length > 0 || Object.keys(state.progress).length > 0)) {
      await replaceLocalState(chosen.id, { ...defaultProgress, ...state.progress }, state.cards)
    }
    localStorage.setItem('lingocat-user-name', chosen.name)
    setUserName(chosen.name)
    setProfile(chosen)
    setPickingProfile(false)
    setProgress(loadProgress())
    setCards(await loadStoredCards())
    setView('home')
  }

  // isUnlocked answers "yes" whenever no passphrase is set, so this is false only on the public site.
  const [unlocked, setUnlocked] = useState(isUnlocked)
  const [needsSignIn, setNeedsSignIn] = useState(false)
  const [sessionStart, setSessionStart] = useState(0)

  /*
   * Boot. The web build asks who this is before anything else, because with nobody signed in there
   * is no cloud to talk to. A guest skips the question and plays on browser storage - which is what
   * the app already does whenever the local server is down.
   */
  useEffect(() => {
    void (async () => {
      if (NEEDS_LOGIN && !isGuest()) {
        const account = await restoreSession().catch(() => null)
        if (!account) {
          // Reload after sign-out keeps sessionStorage, so without this the next login
          // looks like a mid-play refresh and keeps the old coins instead of the cloud's.
          forgetProfileForSession()
          return setNeedsSignIn(true)
        }
      }
      setNeedsSignIn(false)
      const up = await isServerUp()
      setServerUp(up)
      if (!up) return setPickingProfile(false)
      const available = await listProfiles().catch(() => [])
      setProfiles(available)
      const saved = available.find(item => item.id === activeProfileId())
      // Who is playing is asked at every start; a refresh mid-play keeps the child where they were.
      if (saved && profileChosenThisSession()) {
        await adoptServerStateIfRicher(saved)
        setProfile(saved)
        void takeDailyServerBackup(saved.id)
      } else if (NEEDS_LOGIN && available.length === 1) {
        // An account is one learner, so the picker would offer a single choice. Skip it.
        await openProfile(available[0])
      } else setPickingProfile(true)
    })()
  }, [sessionStart])


  const addProfile = async (name: string, moveExisting: boolean) => {
    const created = await createProfile(name)
    setActiveProfile(created.id)
    if (moveExisting) await migrateLegacyDataTo(created.id)
    const localProgress = loadProgress()
    const localCards = await loadStoredCards()
    await pushState(created.id, localProgress, localCards).catch(() => setServerUp(false))
    localStorage.setItem('lingocat-user-name', created.name)
    setUserName(created.name)
    setProfiles([...profiles, created])
    setProfile(created)
    setPickingProfile(false)
    setProgress(localProgress)
    setCards(localCards)
  }

  useEffect(() => { loadStoredCards().then(setCards).finally(() => setLoading(false)) }, [])
  useEffect(() => {
    if (!import.meta.env.PROD) return
    const running = document.querySelector('script[type="module"]')?.getAttribute('src') ?? ''
    const check = async () => {
      if (!navigator.onLine) return
      const response = await fetch('/index.html', { cache: 'no-store' }).catch(() => null)
      if (!response?.ok) return
      const html = await response.text()
      if (hasNewAppBuild(running, html)) setUpdateAvailable(true)
    }
    void check()
    const onVisible = () => { if (!document.hidden) void check() }
    document.addEventListener('visibilitychange', onVisible)
    const timer = window.setInterval(() => void check(), UPDATE_CHECK_MS)
    return () => { document.removeEventListener('visibilitychange', onVisible); window.clearInterval(timer) }
  }, [])
  useEffect(() => {
    // Safety net: persistent storage, a daily in-app snapshot and a copy written to the chosen
    // folder whenever the window goes away.
    void keepStoragePersistent()
    void takeSnapshotIfDue()
    void ensureFolderPermission()
    const saveOnHide = () => { if (document.visibilityState === 'hidden') void saveBackupToFolder() }
    document.addEventListener('visibilitychange', saveOnHide)
    window.addEventListener('pagehide', saveOnHide)
    return () => { document.removeEventListener('visibilitychange', saveOnHide); window.removeEventListener('pagehide', saveOnHide) }
  }, [])
  useEffect(() => {
    // A minute only counts as played when the tab is open, which is exactly when this timer fires.
    const decay = (playedMinutes = 0) => setProgress(previous => { const next = trackPoop(applyPetDecay(previous), { minutes: playedMinutes }); saveProgress(next); return next })
    const timer = window.setInterval(() => decay(1), 60000)
    const onVisible = () => { if (!document.hidden) decay() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [])
  // Nag only once there is something to lose, and only right after loading — dismissing must stick.
  useEffect(() => {
    if (loading) return
    const worthProtecting = cards.length > starterCards.length || progress.lessons > 0 || progress.games > 0 || (progress.coins || 0) > 0
    setRemindBackup(worthProtecting && shouldRemindAboutBackup(lastBackupAt(), Date.now()))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally evaluated once, after the first load
  }, [loading])

  // Local first: the browser stays the working copy and the server gets a debounced copy of it.
  useEffect(() => {
    if (!profile || !serverUp || loading) return
    const timer = window.setTimeout(() => {
      void (async () => {
        // Never let an empty browser overwrite a full database — that is how progress disappears.
        const server = await fetchState(profile.id).catch(() => null)
        if (server && richness({ ...defaultProgress, ...server.progress }, server.cards.length) > richness(progress, cards.length)) return
        await pushState(profile.id, progress, cards).catch(() => setServerUp(false))
      })()
    }, 1500)
    return () => window.clearTimeout(timer)
  }, [profile, serverUp, loading, progress, cards])

  const due = cards.filter(c => new Date(c.dueAt) <= new Date())
  const learned = cards.filter(c => c.level >= 3).length
  const scopedCards = studyScope === 'all' ? cards : studyScope.startsWith('set:') ? cards.filter(card => card.studySet === studyScope.slice(4)) : cards.filter(card => card.category === studyScope.slice(9))
  const changeStudyScope = (scope:string) => { setStudyScope(scope); localStorage.setItem('lingocat-study-scope',scope) }
  /** Every set in use, with how many cards are in it, straight off the cards. */
  const studySets = useMemo(() => {
    const counts = new Map<string, number>()
    for (const card of cards) if (card.studySet) counts.set(card.studySet, (counts.get(card.studySet) ?? 0) + 1)
    return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name, 'pl'))
  }, [cards])
  /*
   * Removing a set takes the label off its cards; the cards themselves stay, which is why this does not
   * ask the way deleting a card does. If the child was learning from that set, the scope has to move off
   * it too, or the review would be left pointing at a set that no longer exists.
   */
  const removeStudySet = async (name: string) => {
    const changed = cards.map(card => (card.studySet === name ? { ...card, studySet: undefined } : card))
    await Promise.all(changed.filter((card, index) => card !== cards[index]).map(card => saveStoredCard(card)))
    setCards(changed)
    if (studyScope === `set:${name}`) changeStudyScope('all')
    notify(`Zestaw „${name}" usunięty`)
  }
  const notify = (text: string) => { setToast(text); window.setTimeout(() => setToast(''), 2200) }
  const addProgress = (changes: Partial<Progress>) => setProgress(previous => {
    const today = new Date().toISOString().slice(0, 10)
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
    const streak = previous.lastActiveDate === today ? previous.streak : previous.lastActiveDate === yesterday ? previous.streak + 1 : 1
    const next = { ...previous, ...changes, streak, lastActiveDate: today }
    saveProgress(next); return next
  })

  const trailPassed = progress.trailPassed ?? 0
  const trailPacks = progress.trailPacks ?? []
  const friends = progress.friends ?? []
  const [testStop, setTestStop] = useState<number | null>(null)

  /** The code the child sends a friend: how far she got and what the cat has on, nothing else. */
  const myCode = useMemo(
    () => encodeFriend({ stops: trailPassed, items: progress.equippedItems ?? [], nick: userName }),
    [trailPassed, progress.equippedItems, userName],
  )

  /*
   * Starting a stop is the only thing that puts autumn words in the deck, and it does it once: a
   * child can open a pack, wander off for a week and come back, and the ten cards must not arrive
   * twice. It also points "Uczę się teraz z" at the new set, so the review and all four games are
   * already on this pack when she opens them - the trail teaches nothing itself.
   */
  const startPack = async (stop: number) => {
    const set = packName(stop)
    const now = new Date().toISOString()
    const fresh = TRAIL_PACKS[stop]
      .filter(polish => !cards.some(card => card.polish === polish && card.studySet === set))
      .map(polish => dictionary.find(word => word.pl === polish))
      .filter((word): word is (typeof dictionary)[number] => Boolean(word))
      .map(word => ({ id: newCardId(), polish: word.pl, english: word.en.toLowerCase(), category: word.category, studySet: set, emoji: word.emoji, level: 0, dueAt: now, correct: 0, wrong: 0, createdAt: now }))
    await Promise.all(fresh.map(card => saveStoredCard(card)))
    if (fresh.length > 0) setCards([...fresh, ...cards])
    addProgress({ trailPacks: [...new Set([...trailPacks, stop])] })
    changeStudyScope(`set:${set}`)
    notify(`Paczka „${set}" jest w Twoich słówkach!`)
  }

  /*
   * Passing the last stop hands over the four pieces the eight stops had no room for, in the same
   * breath as the eighth - so finishing the trail is worth something on its own.
   */
  const passStop = (stop: number) => {
    const passed = stop + 1
    const won = trailFinished(passed) ? [STOP_REWARDS[stop], ...FINISH_REWARDS] : [STOP_REWARDS[stop]]
    addProgress({ trailPassed: Math.max(trailPassed, passed), ownedItems: [...new Set([...(progress.ownedItems ?? []), ...won])] })
    setTestStop(null)
    playFanfare()
    notify(won.length > 1 ? 'Cała trasa przeszła! Cztery ubranka czekają w szafie.' : `Zdobywasz: ${itemName(STOP_REWARDS[stop])}!`)
  }

  /** Newest first, three kept, and the same friend twice replaces herself rather than piling up. */
  const addFriend = (text: string) => {
    const read = decodeFriend(text)
    if (!read.ok) return notify(read.error)
    const fresh: Friend = { nick: read.state.nick ?? '', stops: read.state.stops, items: [...read.state.items], at: new Date().toISOString() }
    /*
     * Ta sama koleżanka zastępuje samą siebie, a nie dokłada się do listy: kod jest zdjęciem, więc
     * nowsze zdjęcie unieważnia starsze i nie może być tak, że stoi na trasie w dwóch miejscach.
     * Rozpoznajemy ją po imieniu, bo nic innego kod nie niesie - zmiana imienia zrobi z niej kogoś
     * nowego, i to jest cena za to, że nie ma tu żadnych kont.
     */
    addProgress({ friends: [fresh, ...friends.filter(friend => friend.nick !== fresh.nick)].slice(0, 3) })
    notify(`${fresh.nick || 'Koleżanka'} jest na trasie!`)
  }

  const forgetFriend = (nick: string) => addProgress({ friends: friends.filter(friend => friend.nick !== nick) })

  /** A German game pays like an English one, and keeps its best first-try share for the lesson tile. */
  const finishGermanGame = (gameId: string, score: number, total: number) => {
    const german = progress.german ?? {}
    const share = total ? score / total : 0
    addProgress({ games: progress.games + 1, correctAnswers: progress.correctAnswers + score, treats: (progress.treats || 0) + 1, coins: (progress.coins || 0) + 3, german: { ...german, best: { ...german.best, [gameId]: Math.max(german.best?.[gameId] ?? 0, share) } } })
    setRewardChest(true)
  }
  /*
   * Finishing the review is worth more than one game, and the first time it also hands over the white
   * cat and puts it straight in the room - the reward should be seen the moment the child goes to look.
   */
  const finishGermanReview = (score: number, total: number) => {
    const german = progress.german ?? {}
    const owned = progress.ownedItems ?? []
    const first = !owned.includes(SNOW_CAT)
    addProgress({ games: progress.games + 1, correctAnswers: progress.correctAnswers + score, coins: (progress.coins || 0) + 10, german: { ...german, reviews: (german.reviews ?? 0) + 1, lastReview: total ? score / total : 0 }, ...(first ? { ownedItems: [...owned, SNOW_CAT], petSkin: 'snow' as const } : {}) })
    playFanfare()
    setRewardChest(true)
  }

  if (loading) return <div className="loading-screen"><div>L</div><p>Ładuję słówka…</p></div>
  /** In the web build this signs out. The session flag has to go too, or reload looks like a mid-play refresh. */
  const switchUser = async () => {
    if (!NEEDS_LOGIN) return setPickingProfile(true)
    forgetProfileForSession()
    await endSession().catch(() => null)
    location.reload()
  }

  const requestRefresh = () => {
    if (!navigator.onLine) return notify('Brak internetu — odśwież, gdy wróci')
    setRefreshing(true)
    void refreshApp()
  }

  if (!unlocked) return <GateScreen onOpen={() => setUnlocked(true)}/>
  if (needsSignIn) return <LoginGate onSignedIn={() => setSessionStart(count => count + 1)} onGuest={() => { enterGuest(); setSessionStart(count => count + 1) }}/>
  if (pickingProfile) return <ProfilePicker profiles={profiles} onPick={openProfile} onCreate={addProfile}/>
  return <div className="app-shell">
    <aside className="sidebar">
      <button className="brand" onClick={() => setView('home')}><span>L</span><strong>LingoCat</strong></button>
      {(profile || NEEDS_LOGIN) && <button className="profile-switch" onClick={() => void switchUser()}>👤 {profile?.name || (isGuest() ? 'Gość' : 'Konto')}<small>{NEEDS_LOGIN ? 'wyloguj' : 'przełącz użytkownika'}</small></button>}
      <div className="language-switch" role="group" aria-label="Język nauki"><button className={language === 'en' ? 'active' : ''} aria-pressed={language === 'en'} onClick={() => chooseLanguage('en')}>Angielski</button><button className={language === 'de' ? 'active' : ''} aria-pressed={language === 'de'} onClick={() => chooseLanguage('de')}>Niemiecki</button></div>
      {/* A guest plays on this device by design, so "no server" would only alarm them. */}
      {!serverUp && !isGuest() && <span className="offline-note" title="Serwer nie odpowiada. Gra działa dalej, a zmiany dojdą do bazy po jego powrocie.">📴 tryb bez serwera</span>}
      <nav>{(language === 'de' ? navGerman : nav).map(({ id, label, icon: Icon }) => <button key={id} className={view === id ? 'active' : ''} onClick={() => { if ((id === 'games' || id === 'learn') && isTrailScope(studyScope)) changeStudyScope('all'); setView(id) }}><Icon size={20}/><span>{label}</span>{id === 'learn' && due.length > 0 && <b>{due.length}</b>}</button>)}</nav>
      <button className="refresh-app" disabled={refreshing} onClick={requestRefresh} title="Pobierz najnowszą wersję aplikacji"><RefreshCw size={18}/><span>{refreshing ? 'Odświeżam…' : 'Odśwież'}</span></button>
      <div className="side-quote"><Sparkles size={18}/><p>Małe kroki.<br/><strong>Wielkie postępy!</strong></p></div>
    </aside>

    <main>
      {updateAvailable && <div className="backup-reminder" role="status"><span>🔄</span><p>Jest nowa wersja aplikacji.</p><button onClick={requestRefresh}>Pobierz</button><button className="reminder-close" aria-label="Ukryj przypomnienie" onClick={() => setUpdateAvailable(false)}>✕</button></div>}
      {remindBackup && <div className="backup-reminder" role="status"><span>💾</span><p>Dawno nie było kopii zapasowej. Zapisz plik, żeby nie stracić fiszek ani nagród.</p><button onClick={async () => { await downloadBackup(); setRemindBackup(false); notify('Kopia zapisana w Pobranych') }}>Zapisz kopię</button><button className="reminder-close" aria-label="Ukryj przypomnienie" onClick={() => setRemindBackup(false)}>✕</button></div>}
      <header><div><span className="eyebrow">{language === 'de' ? 'NIEMIECKI BEZ NUDY' : 'ANGIELSKI BEZ NUDY'}</span><h1>{view === 'german' ? germanTitle : view === 'home' ? `Cześć${userName ? `, ${userName}` : ''}! Gotowi na słówka?` : view === 'cards' ? 'Moje słówka' : view === 'learn' ? 'Czas na powtórkę' : view === 'games' ? gameTitle : view === 'rewards' ? 'Album nagród' : view === 'trail' ? 'Jesienna trasa' : 'Ustawienia'}</h1></div>{view !== 'settings' && view !== 'rewards' && view !== 'trail' && view !== 'german' && <button className="add-button" onClick={() => setAdding(true)}><Plus size={20}/> Dodaj fiszkę</button>}</header>
      {view === 'home' && <HomeView cards={cards} due={due.length} learned={learned} trailPassed={trailPassed} onLearn={() => setView('learn')} onGames={() => { if (isTrailScope(studyScope)) changeStudyScope('all'); setView('games') }} onTrail={() => { setTestStop(null); setView('trail') }}/>}
      {view === 'cards' && <CardsView cards={cards} onEdit={setEditingCard} onDelete={setDeletingCard}/>} 
      {(view === 'learn' || view === 'games') && <StudyScope cards={cards} value={studyScope} count={scopedCards.length} onChange={changeStudyScope}/>} 
      {view === 'learn' && <LearnView key={`learn-${studyScope}`} cards={scopedCards} onFinish={() => { addProgress({ lessons: progress.lessons + 1, milk: (progress.milk || 0) + 1 }); setRewardChest(true) }} onUpdate={async (card) => { await saveStoredCard(card); setCards(cards.map(c => c.id === card.id ? card : c)) }}/>} 
      {view === 'games' && <GamesView key={`games-${studyScope}`} cards={scopedCards} voiceName={voiceName} onTitleChange={setGameTitle} onGameFinish={(correct) => { addProgress({ games: progress.games + 1, correctAnswers: progress.correctAnswers + correct, treats: (progress.treats || 0) + 1, coins: (progress.coins || 0) + 3 }); setRewardChest(true) }}/>} 
      {view === 'rewards' && <RewardsView progress={progress} cards={cards} voiceName={voiceName} onChange={(next) => { setProgress(next); saveProgress(next) }}/>} 
      {view === 'trail' && (testStop === null
        ? <TrailView passed={trailPassed} started={trailPacks} friends={friends} myCode={myCode} onStart={stop => void startPack(stop)} onTest={setTestStop} onLearn={() => { setTestStop(null); changeStudyScope(`set:${packName(trailPassed)}`); setView('learn') }} onGames={() => { setTestStop(null); changeStudyScope(`set:${packName(trailPassed)}`); setView('games') }} onFriend={addFriend} onForget={forgetFriend} onBack={() => { setTestStop(null); setView('home') }}/>
        : <TrailTest stop={testStop} cards={cards} voiceName={voiceName} onPass={() => passStop(testStop)} onLeave={() => setTestStop(null)}/>)}
      {view === 'german' && <GermanView german={progress.german ?? {}} catUnlocked={(progress.ownedItems ?? []).includes(SNOW_CAT)} rewardCat={<span className="de-prize-cat"><img src="/assets/cat-snow.png" alt="Biały kot"/><SnowCatFace/></span>} onGameDone={finishGermanGame} onReviewDone={finishGermanReview} onTitleChange={setGermanTitle}/>}
      {view === 'settings' && <SettingsView studySets={studySets} onRemoveStudySet={removeStudySet} userName={userName} onUserNameChange={setUserName} voiceName={voiceName} onVoiceChange={setVoiceName} profileName={profile?.name} profileId={profile?.id} onSwitchProfile={() => void switchUser()} petName={progress.petName || 'Mruczek'} onPetNameChange={name => setProgress(previous => { const next = { ...previous, petName: name }; saveProgress(next); return next })}/>}
    </main>
    {(adding || editingCard) && <OptimizedAddCard key={editingCard?.id ?? 'new'} cards={cards} editing={editingCard} onClose={() => { setAdding(false); setEditingCard(null) }} onAdd={async (card) => { await saveStoredCard(card); setCards(cards.some(item => item.id === card.id) ? cards.map(item => (item.id === card.id ? card : item)) : [card, ...cards]); const wasEditing = Boolean(editingCard); setAdding(false); setEditingCard(null); setView('cards'); notify(wasEditing ? 'Fiszka poprawiona!' : 'Nowa fiszka jest gotowa!') }}/>}
    {view !== 'rewards' && view !== 'german' && !adding && !editingCard && !deletingCard && <MruAssistant view={view} due={due.length} progress={progress} onAction={setView}/>} 
    {deletingCard && <ConfirmDelete card={deletingCard} onCancel={() => setDeletingCard(null)} onConfirm={async () => { const card = deletingCard; setDeletingCard(null); await deleteStoredCard(card.id); setCards(cards.filter(item => item.id !== card.id)); notify(`Fiszka „${card.polish}" usunięta`) }}/>}
    {toast && <div className="toast">✓ {toast}</div>}
    {rewardChest && <RewardChest progress={progress} onClose={()=>setRewardChest(false)} onAward={(next,label)=>{setProgress(next);saveProgress(next);notify(`Zdobywasz: ${label}!`)}}/>}
    {!userName && <ProfileSetup onSave={setUserName}/>} 
  </div>
}

/**
 * Stands in front of everything on the public address. It guards nothing that firestore.rules does
 * not already guard - its job is only to keep the site from being something a stranger can open and
 * read. On localhost it never appears, so it is never in the way while working.
 */
/**
 * Deleting a card used to happen on one tap of a small bin icon in the corner of every card in a dense
 * grid, with nothing between the tap and the card being gone. The word is named in the question because
 * the tap that goes wrong is the one that hits the card next to the intended one, and a bare "are you
 * sure?" cannot catch that.
 */
function ConfirmDelete({ card, onCancel, onConfirm }: { card: Card; onCancel: () => void; onConfirm: () => void }) {
  return <div className="modal-backdrop" onMouseDown={onCancel}><div className="modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-delete-title" onMouseDown={e => e.stopPropagation()}>
    <div className="confirm-picture"><CardPicture image={card.image} emoji={card.emoji}/></div>
    <h2 id="confirm-delete-title">Usunąć fiszkę „{card.polish}"?</h2>
    <p>{card.english} — tej fiszki nie da się przywrócić inaczej niż z kopii zapasowej.</p>
    <div className="confirm-buttons">
      <button type="button" className="confirm-keep" onClick={onCancel}>Zostaw</button>
      <button type="button" className="confirm-remove" onClick={onConfirm}>Usuń fiszkę</button>
    </div>
  </div></div>
}

function GateScreen({ onOpen }: { onOpen: () => void }) {
  const [passphrase, setPassphrase] = useState('')
  const [wrong, setWrong] = useState(false)
  const [busy, setBusy] = useState(false)
  const open = async () => {
    if (!passphrase || busy) return
    setBusy(true)
    setWrong(false)
    if (await tryUnlock(passphrase)) return onOpen()
    setWrong(true)
    setBusy(false)
  }
  return <div className="profile-backdrop"><form className="profile-card" onSubmit={e => { e.preventDefault(); void open() }}>
    <div>🔒</div><span className="eyebrow">HASŁO DOSTĘPU</span><h2>Ta strona jest prywatna</h2>
    <p>Wpisz wspólne hasło, które dostałaś. Podaje się je raz na urządzeniu.</p>
    <label htmlFor="gate-pass">Hasło</label>
    <input id="gate-pass" autoFocus type="password" autoComplete="current-password" value={passphrase} onChange={e => setPassphrase(e.target.value)}/>
    {wrong && <span className="login-error" role="alert">Złe hasło. Spróbuj jeszcze raz.</span>}
    <button disabled={!passphrase || busy} type="submit">Wejdź</button>
  </form></div>
}

/** Firebase reports failures by code; the child needs a sentence. */
function loginProblem(problem: unknown): string {
  const code = (problem as { code?: string })?.code ?? ''
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') return 'Zły nick albo hasło.'
  if (code === 'auth/too-many-requests') return 'Za dużo prób. Poczekaj chwilę i spróbuj jeszcze raz.'
  if (code === 'auth/network-request-failed') return 'Brak internetu. Sprawdź połączenie.'
  return 'Nie udało się zalogować.'
}

/**
 * Shown only by the web build, in place of the profile picker. There is no way to create an account
 * here on purpose: accounts are made by hand in the Firebase console, so nobody who stumbles onto
 * the address can make one.
 */
function LoginGate({ onSignedIn, onGuest }: { onSignedIn: () => void; onGuest: () => void }) {
  const [nick, setNick] = useState('')
  const [password, setPassword] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)
  const enter = async () => {
    if (!nick.trim() || busy) return
    setBusy(true)
    setProblem('')
    try { await signInWithNick(nick, password); onSignedIn() } catch (failure) { setProblem(loginProblem(failure)); setBusy(false) }
  }
  return <div className="profile-backdrop"><form className="profile-card" onSubmit={e => { e.preventDefault(); void enter() }}>
    <div>🐱</div><span className="eyebrow">LOGOWANIE</span><h2>Kto dziś gra?</h2>
    <p>Wpisz swój nick i hasło. Fiszki, monety i Mruczek znajdą się na każdym urządzeniu, na którym się zalogujesz.</p>
    <label htmlFor="login-nick">Nick</label>
    <input id="login-nick" autoFocus autoComplete="username" spellCheck={false} maxLength={30} value={nick} onChange={e => setNick(e.target.value)} placeholder="Wpisz nick"/>
    <label htmlFor="login-password">Hasło</label>
    <input id="login-password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}/>
    {problem && <span className="login-error" role="alert">{problem}</span>}
    <button disabled={!nick.trim() || busy} type="submit">{busy ? 'Loguję…' : 'Zaczynamy!'}</button>
    <button className="guest-entry" type="button" onClick={onGuest}>Wejdź jako gość</button>
    <span className="field-note">Gość gra bez konta — postęp zostaje tylko na tym urządzeniu i nie trafia do chmury.</span>
  </form></div>
}

function ProfilePicker({ profiles, onPick, onCreate }: { profiles: Profile[]; onPick: (profile: Profile) => void; onCreate: (name: string, moveExisting: boolean) => void }) {
  const [name, setName] = useState('')
  const [canMigrate, setCanMigrate] = useState(false)
  const [moveExisting, setMoveExisting] = useState(true)
  const [busy, setBusy] = useState(false)
  useEffect(() => { void hasDataToMigrate().then(setCanMigrate) }, [])
  const create = () => { const clean = name.trim().slice(0, 30); if (!clean || busy) return; setBusy(true); onCreate(clean, canMigrate && moveExisting) }
  return <div className="profile-backdrop"><form className="profile-card" onSubmit={e => { e.preventDefault(); create() }}>
    <div>🐱</div><span className="eyebrow">PROFIL DZIECKA</span><h2>Kto dziś gra?</h2>
    <p>Każde dziecko ma własne fiszki, monety i swojego Mruczka. Wszystko zostaje na tym komputerze.</p>
    {profiles.length > 0 && <div className="profile-list">{profiles.map(item => <button type="button" key={item.id} onClick={() => onPick(item)}>👤 {item.name}</button>)}</div>}
    <label htmlFor="new-profile">{profiles.length > 0 ? 'Albo dodaj nowe dziecko' : 'Imię dziecka'}</label>
    <input id="new-profile" autoFocus maxLength={30} value={name} onChange={e => setName(e.target.value)} placeholder="Wpisz imię"/>
    {canMigrate && profiles.length === 0 && <label className="migrate-choice"><input type="checkbox" checked={moveExisting} onChange={e => setMoveExisting(e.target.checked)}/> Przenieś fiszki i nagrody zapisane w tej przeglądarce</label>}
    <button disabled={!name.trim() || busy} type="submit">{busy ? 'Tworzę…' : 'Zaczynamy!'}</button>
  </form></div>
}

function ProfileSetup({ onSave }: { onSave: (name: string) => void }) {
  const [name, setName] = useState('')
  const save = () => { const clean = name.trim().slice(0, 30); if (!clean) return; localStorage.setItem('lingocat-user-name', clean); onSave(clean) }
  return <div className="profile-backdrop"><form className="profile-card" onSubmit={e => { e.preventDefault(); save() }}><div>👋</div><span className="eyebrow">TWÓJ PROFIL</span><h2>Jak masz na imię?</h2><p>Imię zapisujemy tylko na tym urządzeniu. Nie potrzebujesz hasła ani adresu e-mail.</p><label htmlFor="profile-name">Imię</label><input id="profile-name" autoFocus maxLength={30} value={name} onChange={e => setName(e.target.value)} placeholder="Wpisz imię"/><button disabled={!name.trim()} type="submit">Zaczynamy!</button></form></div>
}

function StudyScope({cards,value,count,onChange}:{cards:Card[];value:string;count:number;onChange:(value:string)=>void}) {
  const sets=[...new Set(cards.map(card=>card.studySet).filter((item):item is string=>Boolean(item)))]
  const categories=[...new Set(cards.map(card=>card.category))]
  return <section className="study-scope"><div><span className="eyebrow">ZAKRES MATERIAŁU</span><b>Uczę się teraz z:</b></div><select aria-label="Zakres materiału" value={value} onChange={e=>onChange(e.target.value)}><option value="all">Wszystkie słówka</option>{sets.length>0&&<optgroup label="Moje zestawy">{sets.map(set=><option value={`set:${set}`} key={set}>{set}</option>)}</optgroup>}<optgroup label="Działy">{categories.map(category=><option value={`category:${category}`} key={category}>{category}</option>)}</optgroup></select><span>{count} {count===1?'fiszka':'fiszek'}</span></section>
}

function HomeView({ cards, due, learned, trailPassed, onLearn, onGames, onTrail }: { cards: Card[]; due: number; learned: number; trailPassed: number; onLearn: () => void; onGames: () => void; onTrail: () => void }) {
  const categories = new Set(cards.map(c => c.category)).size
  return <>
    <section className="hero-card"><div><span className="pill">DZISIEJSZA MISJA</span><h2>{due ? `${due} słówek czeka na Ciebie` : 'Wszystko powtórzone!'}</h2><p>Krótka powtórka wystarczy, żeby zapamiętać je na dłużej.</p><button onClick={onLearn}>Zaczynamy <ArrowRight size={19}/></button><button className="hero-trail" data-testid="hero-trail" onClick={onTrail}><span>🍂</span>Jesienna trasa czeka<ArrowDown size={17}/></button></div><div className="hero-art"><span>ABC</span><div>🚀</div></div></section>
    <section className="stats"><div><span className="stat-icon purple">★</span><p><b>{cards.length}</b><small>wszystkich słówek</small></p></div><div><span className="stat-icon green">✓</span><p><b>{learned}</b><small>dobrze opanowane</small></p></div><div><span className="stat-icon orange">▦</span><p><b>{categories}</b><small>działy tematyczne</small></p></div></section>
    <div className="section-title"><div><span className="eyebrow">NA DOBRY POCZĄTEK</span><h2>Co dzisiaj robimy?</h2></div></div>
    <button className="trail-card" data-testid="trail-card" onClick={onTrail}><div className="trail-card-art">🍂</div><div><span className="pill">JESIENNA TRASA</span><h2>{trailFinished(trailPassed) ? 'Cała trasa przeszła!' : trailPassed === 0 ? 'Osiem przystanków, osiem ubranek' : `Przystanek ${trailPassed + 1} z ${STOP_COUNT}`}</h2><p>{trailFinished(trailPassed) ? 'Wszystkie ubranka są w szafie.' : `Czeka na Ciebie: ${itemName(STOP_REWARDS[trailPassed])}.`}</p></div><i><ArrowRight size={20}/></i></button>
    <section className="action-grid"><button onClick={onLearn} className="action-card lavender"><div className="card-visual">🧠</div><span>POWTÓRKA</span><h3>Zapamiętaj na długo</h3><p>Przećwicz słówka wybrane specjalnie na dziś.</p><i><ArrowRight size={20}/></i></button><button onClick={onGames} className="action-card peach"><div className="card-visual">🎮</div><span>NA WESOŁO</span><h3>Zagraj i poćwicz</h3><p>Dopasuj obrazki i sprawdź, ile już umiesz.</p><i><ArrowRight size={20}/></i></button></section>
  </>
}

/**
 * The autumn trail. Eight stops, a pack of ten words at each, one piece of clothing for passing it.
 *
 * The trail hands out material and checks it at the end; it adds no new way of learning. Starting a
 * stop drops ten cards into the deck and points "Uczę się teraz z" at them, and from there the child
 * uses the review and the four games that already exist. Only the test moves the pin - not games,
 * not reviews - so the trail cannot be walked by clicking, and there is one rule to explain.
 */
/*
 * Koleżanka na trasie to jej kot, nie sam napis z imieniem. Kod niesie strój właśnie po to - bez
 * tego widać było tylko „Zosia jest tutaj", co niczego nie pokazuje i wygląda jak błąd.
 *
 * Rysunki ubranek żyją w tym samym kwadracie 230 co obrazek kota, więc wystarczy nałożyć jedno na
 * drugie i zmniejszyć całość - dokładnie tak, jak robi to pokój.
 */
function FriendPin({ friend }: { friend: Friend }) {
  const name = friend.nick || 'Koleżanka'
  return (
    <span className="trail-pin" data-testid={`friend-pin-${name}`} title={`${name} — przystanek ${friend.stops + 1}`}>
      <span className="trail-pin-cat">
        <img src="/assets/cat.png" alt=""/>
        {friend.items.map(id => <FittedPetAccessory id={id} key={id}/>)}
      </span>
      <b>{name}</b>
    </span>
  )
}

function TrailView({ passed, started, friends, myCode, onStart, onTest, onLearn, onGames, onFriend, onForget, onBack }: { passed: number; started: number[]; friends: Friend[]; myCode: string; onStart: (stop: number) => void; onTest: (stop: number) => void; onLearn: () => void; onGames: () => void; onFriend: (text: string) => void; onForget: (nick: string) => void; onBack: () => void }) {
  const [pasted, setPasted] = useState('')
  const [copied, setCopied] = useState('')
  const done = trailFinished(passed)

  /*
   * The clipboard needs a secure context, and the tablet opens this over plain http on the home
   * network, so navigator.clipboard is simply missing there. The code stays selectable either way.
   */
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(myCode)
      setCopied('Skopiowane! Wyślij koleżance.')
    } catch {
      setCopied('Zaznacz kod i skopiuj ręcznie.')
    }
    window.setTimeout(() => setCopied(''), 2600)
  }

  return <div className="trail">
    <section className="trail-top"><button className="trail-back" onClick={onBack}>← Wróć</button><div><span className="eyebrow">JESIENNA TRASA</span><h2>{done ? 'Cała trasa przeszła!' : 'Ubranka czekają na trasie'}</h2><p>{done ? 'Wszystkie osiem przystanków zaliczone. Cztery ostatnie ubranka czekają w szafie.' : `Na tym przystanku czeka: ${itemName(STOP_REWARDS[passed])}. Dostajesz dziesięć słówek, a ubranko za zdany test.`}</p></div></section>

    <ol className="trail-route">{TRAIL_PACKS.map((pack, stop) => {
      const state = stopState(passed, stop)
      const reward = STOP_REWARDS[stop]
      const tu = friends.filter(friend => friend.stops === stop)
      return <li key={stop} className={`trail-stop trail-${state}`} data-testid={`stop-${stop}`}>
        <div className="trail-dot">{state === 'passed' ? '✓' : stop + 1}</div>
        <div className="trail-body">
          <header><h3>{packName(stop)}</h3><span className="trail-prize"><i><ItemPicture id={reward}/></i><b>{itemName(reward)}</b></span></header>
          {tu.length > 0 && <div className="trail-friends-here">{tu.map(friend => <FriendPin friend={friend} key={friend.nick + friend.at}/>)}</div>}
          {state === 'open' && <>
            <ul className="trail-words">{pack.map(word => <li key={word}>{word}</li>)}</ul>
            {started.includes(stop)
              ? <div className="trail-actions"><div className="trail-buttons"><button className="trail-go" data-testid="trail-test" onClick={() => onTest(stop)}>Napisz test</button><button className="trail-side" data-testid="trail-learn" onClick={onLearn}>Powtórka</button><button className="trail-side" data-testid="trail-games" onClick={onGames}>Gry</button></div><small>Powtórka i gry są już ustawione na tę paczkę. Test: dziesięć słówek, pisane — pomyłka nie kończy testu, słówko wraca później, a podchodzić możesz ile chcesz.</small></div>
              : <div className="trail-actions"><button className="trail-go" data-testid="trail-start" onClick={() => onStart(stop)}>Rozpocznij podróż</button><small>Te dziesięć fiszek trafi do Twoich słówek, a nauka i gry przestawią się na nie.</small></div>}
          </>}
          {state === 'locked' && <p className="trail-locked">Otworzy się po zdaniu poprzedniego przystanku.</p>}
        </div>
      </li>
    })}
    {/* Meta. Bez niej cztery ostatnie ubranka byłyby niespodzianką, o której nie wiadomo — a to one
        mają dać powód, żeby przejść ósmy przystanek, a nie zatrzymać się na siódmym. */}
    <li className={`trail-stop trail-finish ${done ? 'trail-passed' : 'trail-locked'}`} data-testid="stop-meta">
      <div className="trail-dot">{done ? '✓' : '★'}</div>
      <div className="trail-body">
        <header><h3>Meta</h3></header>
        <p className="trail-locked">{done ? 'Wszystkie cztery są już w szafie.' : 'Za przejście całej trasy — cztery ubranka naraz.'}</p>
        <div className="trail-prizes">{FINISH_REWARDS.map(id => <span className="trail-prize" key={id}><i><ItemPicture id={id}/></i><b>{itemName(id)}</b></span>)}</div>
      </div>
    </li></ol>

    <section className="trail-race"><h3>Ściganie</h3><p>Wyślij koleżance swój kod, a ona zobaczy Cię na swojej trasie. To zdjęcie, nie podgląd na żywo — jak zajdziesz dalej, wyślij nowy kod.</p>
      <label>Twój kod<input readOnly value={myCode} data-testid="my-code" onFocus={event => event.currentTarget.select()}/></label>
      <button className="trail-copy" onClick={copy}>Kopiuj mój kod</button>{copied && <span className="trail-copied">{copied}</span>}
      <label>Kod koleżanki<textarea rows={2} value={pasted} placeholder="wklej kod" data-testid="friend-code" onChange={event => setPasted(event.target.value)}/></label>
      <button className="trail-copy" data-testid="show-friend" onClick={() => { onFriend(pasted); setPasted('') }}>Pokaż na trasie</button>
      {friends.length > 0 && <ul className="trail-friend-list">{friends.map(friend => <li key={friend.nick + friend.at}><b>{friend.nick || 'Koleżanka'}</b><small>przystanek {friend.stops + 1} z {STOP_COUNT}</small><button onClick={() => onForget(friend.nick)} aria-label={`Usuń: ${friend.nick || 'Koleżanka'}`}>Usuń</button></li>)}</ul>}
    </section>
  </div>
}

/**
 * The test at a stop. Ten words, typed, and a miss costs nothing but a place in the queue: the word
 * goes to the back and comes round again in the same sitting. That is the only way the queue can
 * empty, so passing really does mean all ten were written correctly.
 *
 * A miss shows the spelling before moving on. The child has to write it correctly later anyway, so
 * hiding it would only make the test a wall rather than the last step of learning the pack.
 */
function TrailTest({ stop, cards, voiceName, onPass, onLeave }: { stop: number; cards: Card[]; voiceName: string; onPass: () => void; onLeave: () => void }) {
  const pack = TRAIL_PACKS[stop]
  const [queue, setQueue] = useState<string[]>([...pack])
  const [typed, setTyped] = useState('')
  const [shown, setShown] = useState<{ ok: boolean; word: string; english: string } | null>(null)
  const word = queue[0]
  /*
   * Z fiszki tej paczki, nie z pierwszej lepszej o tym samym polskim słowie: dziecko mogło mieć w
   * talii starszą kartę z innym tłumaczeniem, a wtedy test wymagałby słowa, którego na trasie nigdzie
   * nie widziało. Na końcu słownik, bo to z niego paczka została zbudowana.
   */
  const answer = (polish: string) =>
    cards.find(card => card.studySet === packName(stop) && card.polish === polish)?.english ??
    dictionary.find(word => word.pl === polish)?.en.toLowerCase() ??
    cards.find(card => card.polish === polish)?.english ??
    ''

  if (!word) return <div className="trail-test trail-test-done"><h2>Przystanek zaliczony!</h2><p>Wszystkie dziesięć napisane dobrze. Ubranko czeka w szafie.</p><button className="trail-go" data-testid="test-done" onClick={onPass}>Odbierz nagrodę</button></div>

  /*
   * A correct answer used to say nothing at all - the counter moved and that was it - so the child
   * had no way to tell that the word had been accepted. Both answers now leave the same kind of mark,
   * and it names the word it is about, because by then the next one is already on the screen.
   */
  const check = () => {
    const expected = answer(word)
    const right = isEnglishAnswerCorrect(typed, expected)
    setShown({ ok: right, word, english: expected })
    if (right) speak(expected, voiceName)
    playTones(
      right
        ? [{ frequency: 660, start: 0, duration: 0.12, volume: 0.1 }, { frequency: 880, start: 0.1, duration: 0.16, volume: 0.1 }]
        : [{ frequency: 220, start: 0, duration: 0.18, volume: 0.1, type: 'triangle' }],
    )
    setQueue(nextQueue(queue, right))
    setTyped('')
  }

  return <div className="trail-test">
    <div className="trail-test-top"><button className="trail-back" onClick={onLeave}>← Przerwij</button><span>{testDone(queue, pack.length)} z {pack.length}</span></div>
    <div className="progress-row"><div><i style={{ width: `${(testDone(queue, pack.length) / pack.length) * 100}%` }}/></div></div>
    <h2>{word}</h2>
    <p>Napisz po angielsku.</p>
    <input autoFocus value={typed} data-testid="test-answer" aria-label="Odpowiedź po angielsku" onChange={event => setTyped(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') check() }}/>
    <button className="trail-go" data-testid="test-check" disabled={!typed.trim()} onClick={check}>Sprawdź</button>
    {shown && (shown.ok
      ? <p className="trail-answer trail-answer-ok" data-testid="test-verdict"><b>Dobrze!</b> „{shown.word}” to <b>{shown.english}</b>.</p>
      : <p className="trail-answer trail-answer-no" data-testid="test-verdict"><b>Nie tym razem.</b> „{shown.word}” to <b>{shown.english}</b> — wróci jeszcze raz.</p>)}
  </div>
}

function CardsView({ cards, onDelete, onEdit }: { cards: Card[]; onDelete: (card: Card) => void; onEdit: (card: Card) => void }) {
  const [filter, setFilter] = useState('Wszystkie')
  const [limit, setLimit] = useState(36)
  const categories = ['Wszystkie', ...new Set(cards.map(c => c.category))]
  const filtered = filter === 'Wszystkie' ? cards : cards.filter(c => c.category === filter)
  const shown = filtered.slice(0, limit)
  return <><div className="filters">{categories.map(c => <button className={filter === c ? 'selected' : ''} onClick={() => { setFilter(c); setLimit(36) }} key={c}>{c}</button>)}</div><section className="cards-grid">{shown.map(card => <article className="word-card" key={card.id}><button className="edit" data-testid={`edit-${card.id}`} onClick={() => onEdit(card)} aria-label={`Edytuj: ${card.polish}`}><Pencil size={16}/></button><button className="delete" onClick={() => onDelete(card)} aria-label={`Usuń: ${card.polish}`}><Trash2 size={17}/></button><div className="word-picture">{<CardPicture image={card.image} emoji={card.emoji} lazy/>}</div><small>{card.category}</small><h3>{card.english}</h3><p>{card.polish}</p><button className="speak" onClick={() => speak(card.english)}><Volume2 size={18}/> Posłuchaj</button><div className="level"><span style={{width: `${Math.min(100, card.level * 25)}%`}}/></div></article>)}</section>{shown.length < filtered.length && <button className="load-more" onClick={() => setLimit(limit + 36)}>Pokaż kolejne ({filtered.length - shown.length})</button>}</>
}

function LearnView({ cards, onUpdate, onFinish }: { cards: Card[]; onUpdate: (card: Card) => void; onFinish: () => void }) {
  const [due, setDue] = useState(() => cards.filter(c => new Date(c.dueAt) <= new Date()).sort(() => Math.random() - .5))
  const [index, setIndex] = useState(0); const [flipped, setFlipped] = useState(false); const [done, setDone] = useState(0)
  const [rewardSaved, setRewardSaved] = useState(false)
  useEffect(() => { if (due.length > 0 && index >= due.length && !rewardSaved) { setRewardSaved(true); onFinish() } }, [index, due.length, rewardSaved, onFinish])
  const restart = () => { setDue([...cards].sort(() => Math.random() - .5)); setIndex(0); setDone(0); setFlipped(false); setRewardSaved(false) }
  if (!due.length || index >= due.length) return <div className="empty-state"><div>🏆</div><h2>Powtórka skończona!</h2><p>Dobra robota. Możesz od razu przećwiczyć cały zestaw ponownie.</p><button onClick={restart}><RotateCcw size={18}/> Jeszcze raz</button></div>
  const card = due[index]
  const flipCard = () => { if (!flipped) { setFlipped(true); speak(card.english); return } setFlipped(false) }
  const answer = (remembered: boolean) => {
    const level = remembered ? Math.min(5, card.level + 1) : Math.max(0, card.level - 1)
    const days = remembered ? [1, 2, 4, 7, 14, 30][level] : 0
    const next = new Date(); next.setDate(next.getDate() + days); if (!remembered) next.setMinutes(next.getMinutes() + 10)
    onUpdate({ ...card, level, dueAt: next.toISOString(), correct: card.correct + (remembered ? 1 : 0), wrong: card.wrong + (remembered ? 0 : 1) })
    setDone(done + 1); setFlipped(false); setIndex(index + 1)
  }
  return <div className="learn-wrap"><div className="progress-row"><span>{done} z {due.length}</span><div><i style={{width: `${done / due.length * 100}%`}}/></div></div><button className={`flashcard ${flipped ? 'flipped' : ''}`} onClick={flipCard}><small>{flipped ? 'PO ANGIELSKU' : 'CO TO JEST?'}</small><div>{<CardPicture image={card.image} emoji={card.emoji}/>}</div><h2>{flipped ? card.english : card.polish}</h2>{flipped && <span className="audio-round" onClick={(e) => { e.stopPropagation(); speak(card.english) }}><Volume2/></span>}<p>{flipped ? 'Kliknij głośnik, żeby posłuchać' : 'Kliknij kartę, aby sprawdzić'}</p></button>{flipped && <div className="answer-buttons"><button className="again" onClick={() => answer(false)}>Jeszcze nie pamiętam</button><button className="know" onClick={() => answer(true)}>Umiem!</button></div>}</div>
}

function GamesView({ cards, voiceName, onGameFinish, onTitleChange }: { cards: Card[]; voiceName: string; onGameFinish: (correct: number) => void; onTitleChange: (title: string) => void }) {
  const [playing, setPlaying] = useState(false); const [round, setRound] = useState(0); const [score, setScore] = useState(0); const [feedback, setFeedback] = useState('')
  const [mode, setMode] = useState<'choice' | 'typing' | 'listening' | 'pairs'>('choice')
  const [typedAnswer, setTypedAnswer] = useState('')
  /** Misses on the word being typed right now; the answer is shown on the third. */
  const [typedTries, setTypedTries] = useState(0)
  /*
   * Told apart from a correct answer on purpose. Both freeze the input while the round finishes, but
   * only one of them earned the green panel reading "POPRAWNA PISOWNIA" - showing that to a child who
   * had just missed three times told them the opposite of what happened.
   */
  const [revealed, setRevealed] = useState(false)
  /** The pending round-advance, so leaving the game cannot leave it to fire into the next one. */
  const advance = useRef(0)
  const [, setSelectedId] = useState('')
  const [wrongIds, setWrongIds] = useState<string[]>([])
  const [answeredCorrectly, setAnsweredCorrectly] = useState(false)
  const typingInput = useRef<HTMLInputElement>(null)
  const leaveGame = () => { window.clearTimeout(advance.current); setPlaying(false); onTitleChange('Wybierz grę'); setRound(0); setScore(0); setTypedAnswer(''); setFeedback(''); setWrongIds([]); setAnsweredCorrectly(false); setRevealed(false); setTypedTries(0) }
  useEffect(() => () => onTitleChange('Wybierz grę'), [onTitleChange])
  useEffect(() => { if (playing && mode === 'typing' && !answeredCorrectly) window.setTimeout(()=>typingInput.current?.focus(),0) }, [playing, mode, round, answeredCorrectly])
  const uniqueCards = useMemo(() => uniqueCardsByEnglish(cards), [cards])
  /**
   * "Co widzisz?" can only ask about a card that has a picture of its own. When the chosen material has
   * none - a set built from words the dictionary has no icon for - the game used to open on an empty
   * round and go straight to the "finished" screen, which reads as the game being broken. The tile says
   * so instead.
   */
  const pictureCards = useMemo(() => cardsWithPicture(uniqueCards), [uniqueCards])
  // Questions are drawn when a round starts, not during render, so the same round keeps the same set.
  const [questions, setQuestions] = useState<Card[]>([])
  const startGame = (gameMode: 'choice' | 'typing' | 'listening' | 'pairs', title: string) => {
    /* A round left over from the last game would start this one on question two, or straight on 0/1. */
    window.clearTimeout(advance.current)
    setRound(0)
    setScore(0)
    setFeedback('')
    setAnsweredCorrectly(false)
    setRevealed(false)
    setTypedTries(0)
    setTypedAnswer('')
    setMode(gameMode)
    const pool = gameMode === 'choice' ? pictureCards : uniqueCards
    setQuestions(pickRandomCards(pool, gameMode === 'pairs' ? PAIRS_PER_GAME : ROUNDS_PER_GAME))
    setPlaying(true)
    onTitleChange(title)
  }
  useEffect(() => { if (playing && mode === 'listening' && round < questions.length) speak(questions[round].english, voiceName) }, [playing, mode, round, questions, voiceName])
  if (!playing) return <section className="game-grid"><button disabled={pictureCards.length===0} onClick={() => startGame('choice', 'Gra: Co widzisz?')}><div>🖼️</div><span>OBRAZEK I SŁOWO</span><h3>Co widzisz?</h3><p>{pictureCards.length===0?'Żadna fiszka z tego zestawu nie ma obrazka. Dodaj obrazek albo wybierz inny zakres.':'Wybierz angielską nazwę obrazka.'}</p></button><button onClick={() => startGame('typing', 'Gra: Napisz słówko')}><div>⌨️</div><span>PISANIE</span><h3>Napisz słówko</h3><p>Wpisz odpowiedź i przyciskiem sprawdź pisownię.</p></button><button onClick={() => startGame('listening', 'Gra: Co słyszysz?')}><div>👂</div><span>SŁUCHANIE</span><h3>Co słyszysz?</h3><p>Posłuchaj słowa i wskaż polskie tłumaczenie.</p></button><button onClick={() => startGame('pairs', 'Gra: Dopasuj pary')}><div>🃏</div><span>PAMIĘĆ</span><h3>Dopasuj pary</h3><p>Połącz polskie słówko z angielskim. Dziesięć par w jednej rundzie.</p></button></section>
  if (mode === 'pairs' && playing) return <PairsGame cards={questions} onBack={leaveGame} onFinish={onGameFinish}/>
  if (round >= questions.length) return <GameComplete score={score} total={questions.length} onDone={() => onGameFinish(score)} onBack={leaveGame}/>
  const q = questions[round]
  const optionRank = (id: string) => Array.from(id + q.id).reduce((sum, char) => ((sum * 31) + char.charCodeAt(0)) | 0, 7)
  const options = [...uniqueCards.filter(c => !isEnglishAnswerCorrect(c.english, q.english)).sort((a, b) => optionRank(a.id) - optionRank(b.id)).slice(0, 2), q].sort((a, b) => optionRank(a.id + 'place') - optionRank(b.id + 'place'))
  if (mode === 'typing') {
    const checkTyped = () => {
      const ok = isEnglishAnswerCorrect(typedAnswer, q.english)
      if (!ok) {
        const missed = typedTries + 1
        setTypedTries(missed)
        if (missed < TYPING_TRIES) { setFeedback('Jeszcze nie. Sprawdź literki i spróbuj ponownie!'); return }
        /*
         * Three misses in a row is not practice any more, it is a child stuck on a word they cannot
         * spell. The answer is shown and read out - no point scored - and the round moves on.
         */
        setAnsweredCorrectly(true); setRevealed(true); setFeedback(`Poprawnie jest: „${q.english}"`); speak(q.english, voiceName)
        advance.current = window.setTimeout(() => { setFeedback(''); setTypedAnswer(''); setAnsweredCorrectly(false); setRevealed(false); setTypedTries(0); setRound(round + 1) }, 2800)
        return
      }
      setAnsweredCorrectly(true); setFeedback(`Świetnie! „${q.english}” jest napisane poprawnie.`); setScore(score + 1); speak(q.english, voiceName)
      advance.current = window.setTimeout(() => { setFeedback(''); setTypedAnswer(''); setAnsweredCorrectly(false); setTypedTries(0); setRound(round + 1) }, 1500)
    }
    return <div className="quiz"><div className="game-session-header"><button onClick={leaveGame} aria-label="Wróć do wyboru gry"><ArrowLeft size={20}/><span>Wstecz</span></button><div><small>WYBRANA GRA</small><h2>Napisz słówko</h2></div><b>{round + 1}/{questions.length}</b></div><div className="quiz-picture">{<CardPicture image={q.image} emoji={q.emoji}/>}</div><h2>Napisz po angielsku: „{q.polish}”</h2><div className="typing-answer"><input ref={typingInput} autoFocus disabled={answeredCorrectly} value={typedAnswer} onChange={e => { setTypedAnswer(e.target.value); setFeedback('') }} onKeyDown={e => { if (e.key === 'Enter') checkTyped() }} placeholder="Wpisz słówko…"/><button disabled={!typedAnswer.trim() || answeredCorrectly} onClick={checkTyped}>Sprawdź</button></div>{feedback && <div className={`feedback feedback-panel ${revealed ? 'revealed' : answeredCorrectly ? 'correct' : 'wrong'}`}><b>{revealed ? 'NIE SZKODZI' : answeredCorrectly ? 'POPRAWNA PISOWNIA' : 'SPRÓBUJ JESZCZE RAZ'}</b>{feedback}</div>}</div>
  }
  if (mode === 'listening') {
    const chooseTranslation = (card: Card) => {
      const ok = card.id === q.id; setSelectedId(card.id)
      if (!ok) { setWrongIds(previous => [...previous, card.id]); setFeedback(`Nie, „${card.polish}” to inne słowo. Posłuchaj jeszcze raz!`); return }
      setAnsweredCorrectly(true); setFeedback(`Tak! „${q.english}” oznacza „${q.polish}” 🎉`); setScore(score + 1)
      setTimeout(() => { setFeedback(''); setSelectedId(''); setWrongIds([]); setAnsweredCorrectly(false); setRound(round + 1) }, 1500)
    }
    return <div className="quiz listening-game"><div className="game-session-header"><button onClick={leaveGame} aria-label="Wróć do wyboru gry"><ArrowLeft size={20}/><span>Wstecz</span></button><div><small>WYBRANA GRA</small><h2>Co słyszysz?</h2></div><b>{round + 1}/{questions.length}</b></div><button className="listening-speaker" onClick={()=>speak(q.english,voiceName)} aria-label="Odtwórz słowo ponownie"><Volume2 size={52}/><span>Posłuchaj jeszcze raz</span></button><h2>Które polskie słowo usłyszałaś?</h2><div className="quiz-options">{options.map(o=><button className={answeredCorrectly&&o.id===q.id?'answer-correct':wrongIds.includes(o.id)?'answer-wrong':''} disabled={answeredCorrectly||wrongIds.includes(o.id)} onClick={()=>chooseTranslation(o)} key={o.id}>{o.polish}{wrongIds.includes(o.id)&&<strong>✕</strong>}{answeredCorrectly&&o.id===q.id&&<strong>✓</strong>}</button>)}</div>{feedback&&<div className={`feedback feedback-panel ${answeredCorrectly?'correct':'wrong'}`}><b>{answeredCorrectly?'DOBRA ODPOWIEDŹ':'TO NIE TA ODPOWIEDŹ'}</b>{feedback}<small>{answeredCorrectly?'Następne słowo za chwilę…':'Kliknij głośnik i spróbuj ponownie.'}</small></div>}</div>
  }
  const choose = (card: Card) => {
    const ok = isEnglishAnswerCorrect(card.english, q.english)
    setSelectedId(card.id)
    if (!ok) {
      setWrongIds(previous => [...previous, card.id])
      setFeedback(`Nie, „${card.english}” nie pasuje do tego obrazka. Spróbuj jeszcze raz!`)
      speak(card.english, voiceName)
      return
    }
    setAnsweredCorrectly(true); setFeedback(`Tak! To jest „${q.english}” 🎉`); setScore(score + 1); speak(q.english, voiceName)
    setTimeout(() => { setFeedback(''); setSelectedId(''); setWrongIds([]); setAnsweredCorrectly(false); setRound(round + 1) }, 1500)
  }
  return <div className="quiz"><div className="game-session-header"><button onClick={leaveGame} aria-label="Wróć do wyboru gry"><ArrowLeft size={20}/><span>Wstecz</span></button><div><small>WYBRANA GRA</small><h2>Co widzisz?</h2></div><b>{round + 1}/{questions.length}</b></div><div className="quiz-top"><span>Pytanie {round + 1} z {questions.length}</span><small>Głos zmienisz w Ustawieniach</small></div><div className="quiz-picture">{<CardPicture image={q.image} emoji={q.emoji}/>}</div><h2>Jak to jest po angielsku?</h2><div className="quiz-options">{options.map(o => <button className={answeredCorrectly && o.id === q.id ? 'answer-correct' : wrongIds.includes(o.id) ? 'answer-wrong' : ''} disabled={answeredCorrectly || wrongIds.includes(o.id)} onClick={() => choose(o)} key={o.id}>{o.english}{wrongIds.includes(o.id) && <strong>✕</strong>}{answeredCorrectly && o.id === q.id && <strong>✓</strong>}</button>)}</div>{feedback && <div className={`feedback feedback-panel ${answeredCorrectly ? 'correct' : 'wrong'}`}><b>{answeredCorrectly ? 'DOBRA ODPOWIEDŹ' : 'TO NIE TA ODPOWIEDŹ'}</b>{feedback}<small>{answeredCorrectly ? 'Następny obrazek pojawi się za chwilę…' : 'Wybierz inną odpowiedź — próbuj aż się uda.'}</small></div>}</div>
}

/** Matching game: two columns, Polish on the left, English shuffled on the right. */
function PairsGame({ cards, onBack, onFinish }: { cards: Card[]; onBack: () => void; onFinish: (correct: number) => void }) {
  const englishColumn = useMemo(() => pickRandomCards(cards, cards.length), [cards])
  const [picked, setPicked] = useState<{ polish?: string; english?: string }>({})
  const [matched, setMatched] = useState<string[]>([])
  const [wrong, setWrong] = useState(false)
  const [mistakes, setMistakes] = useState(0)

  const choose = (side: 'polish' | 'english', id: string) => {
    if (matched.includes(id) || wrong) return
    const next = { ...picked, [side]: id }
    if (!next.polish || !next.english) return setPicked(next)
    if (next.polish === next.english) {
      playTones([{ frequency: 660, start: 0, duration: 0.12, volume: 0.14 }, { frequency: 880, start: 0.1, duration: 0.16, volume: 0.14 }])
      setMatched(previous => [...previous, id])
      setPicked({})
      return
    }
    playTones([{ frequency: 220, start: 0, duration: 0.18, volume: 0.12, type: 'triangle' }])
    setMistakes(count => count + 1)
    setWrong(true)
    setPicked(next)
    window.setTimeout(() => { setWrong(false); setPicked({}) }, 700)
  }

  const done = matched.length === cards.length && cards.length > 0
  const cardClass = (id: string, side: 'polish' | 'english') =>
    matched.includes(id) ? 'matched' : picked[side] === id ? (wrong ? 'wrong' : 'picked') : ''

  if (done) return <GameComplete score={Math.max(0, cards.length - mistakes)} total={cards.length} onDone={() => onFinish(Math.max(0, cards.length - mistakes))} onBack={onBack}/>

  return <section className="pairs-game">
    <div className="game-session-header"><button onClick={onBack}><ArrowLeft size={18}/><span>Wróć do wyboru gry</span></button><div><small>DOPASUJ PARY</small><h2>Połącz słówka</h2></div><b>{matched.length}/{cards.length}</b></div>
    <div className="pairs-columns">
      <div className="pairs-column" data-testid="pairs-polish">{cards.map(card => <button key={card.id} data-testid={`pair-pl-${card.id}`} className={cardClass(card.id, 'polish')} disabled={matched.includes(card.id)} onClick={() => choose('polish', card.id)}><span className="pair-icon"><CardPicture image={card.image} emoji={card.emoji}/></span>{card.polish}</button>)}</div>
      <div className="pairs-column" data-testid="pairs-english">{englishColumn.map(card => <button key={card.id} data-testid={`pair-en-${card.id}`} className={cardClass(card.id, 'english')} disabled={matched.includes(card.id)} onClick={() => { speak(card.english); choose('english', card.id) }}>{card.english}</button>)}</div>
    </div>
    <p className="pairs-hint">Kliknij polskie słówko, a potem jego angielski odpowiednik.</p>
  </section>
}

function GameComplete({ score, total, onDone, onBack }: { score: number; total: number; onDone: () => void; onBack: () => void }) {
  const [saved, setSaved] = useState(false)
  useEffect(() => { if (!saved) { setSaved(true); onDone() } }, [saved, onDone])
  return <div className="empty-state"><div>🏅</div><h2>Wynik: {score}/{total}</h2><p>Świetny trening! Zajrzyj do albumu nagród.</p><button onClick={onBack}>Wróć do gier</button></div>
}

function SettingsView({ studySets, onRemoveStudySet, userName, onUserNameChange, voiceName, onVoiceChange, profileName, profileId, onSwitchProfile, petName, onPetNameChange }: { studySets: { name: string; count: number }[]; onRemoveStudySet: (name: string) => void; userName: string; onUserNameChange: (name: string) => void; voiceName: string; onVoiceChange: (name: string) => void; profileName?: string; profileId?: string; onSwitchProfile: () => void; petName: string; onPetNameChange: (name: string) => void }) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const [voicesDe, setVoicesDe] = useState<SpeechSynthesisVoice[]>([])
  const [voiceDe, setVoiceDe] = useState(() => localStorage.getItem(GERMAN_VOICE_KEY) || '')
  const chooseDe = (name: string) => { setVoiceDe(name); localStorage.setItem(GERMAN_VOICE_KEY, name) }
  useEffect(() => {
    const update = () => { setVoices(speechSynthesis.getVoices().filter(voice => voice.lang.toLowerCase().startsWith('en'))); setVoicesDe(speechSynthesis.getVoices().filter(voice => voice.lang.toLowerCase().startsWith('de'))) }
    update(); speechSynthesis.addEventListener('voiceschanged', update)
    return () => speechSynthesis.removeEventListener('voiceschanged', update)
  }, [])
  const [resetting, setResetting] = useState(false)
  const choose = (name: string) => { onVoiceChange(name); localStorage.setItem('lingocat-voice', name) }
  const rename = (name: string) => { const clean=name.trim().slice(0,30); if(!clean)return; localStorage.setItem('lingocat-user-name',clean); onUserNameChange(clean) }
  const renamePet = (name: string) => { const clean = name.trim().slice(0, 20); if (clean && clean !== petName) onPetNameChange(clean) }
  const startOver = async () => { await clearEverything(); location.reload() }
  const [backupNote, setBackupNote] = useState('')
  const [folder, setFolder] = useState<string | null>(null)
  const [snapshots, setSnapshots] = useState<Snapshot[]>([])
  const [serverBackups, setServerBackups] = useState<ServerBackup[]>([])
  useEffect(() => {
    void backupFolderName().then(setFolder)
    void listSnapshots().then(setSnapshots)
    if (profileId) void listServerBackups(profileId).then(setServerBackups).catch(() => setServerBackups([]))
  }, [profileId])
  // The local copy has to follow the database, otherwise the next sync would push the old state back.
  const restoreFromDatabase = async (backupId: string) => {
    if (!profileId) return
    await restoreServerBackup(profileId, backupId)
    const state = await fetchState(profileId)
    await replaceLocalState(profileId, { ...defaultProgress, ...state.progress }, state.cards)
    location.reload()
  }
  const saveBackup = async () => {
    const backup = await downloadBackup()
    setBackupNote(`Zapisano kopię: ${backup.cards.length} fiszek, ${backup.progress.coins || 0} ⭐ i ${(backup.progress.ownedItems || []).length} przedmiotów.`)
  }
  const pickFolder = async () => {
    try {
      const name = await chooseBackupFolder()
      if (!name) return
      setFolder(name)
      await saveBackupToFolder()
      setBackupNote(`Kopia będzie zapisywana sama w folderze: ${name}`)
    } catch {
      /* the folder picker was closed */
    }
  }
  const undoTo = async (takenAt: string) => { await restoreSnapshot(takenAt); location.reload() }
  const loadBackup = async (file?: File) => {
    if (!file) return
    try {
      await restoreBackup(JSON.parse(await file.text()))
      location.reload()
    } catch (error) {
      // The check happens before anything is overwritten, so the reason can be shown safely.
      setBackupNote(error instanceof Error ? error.message : 'Nie udało się wczytać tego pliku.')
    }
  }
  return <div className="settings-list">{(profileName || NEEDS_LOGIN) && <section className="settings-card"><div className="settings-icon">🐱</div><div><span className="eyebrow">UŻYTKOWNIK</span><h2>{profileName || (isGuest() ? 'Gość' : 'Konto')}</h2><p>{NEEDS_LOGIN ? 'Wylogowanie nie kasuje postępu. Po zalogowaniu fiszki i Mruczek wrócą.' : 'Każde dziecko ma własne fiszki, monety i swojego Mruczka. Zmiana dziecka nie kasuje niczyjego postępu.'}</p><button onClick={onSwitchProfile}>{NEEDS_LOGIN ? 'Wyloguj' : '👥 Przełącz użytkownika'}</button></div></section>}<section className="settings-card"><div className="settings-icon">👤</div><div><span className="eyebrow">PROFIL</span><h2>Twoje imię</h2><p>Profil jest lokalny i nie wysyła żadnych danych do internetu.</p><input aria-label="Imię użytkownika" maxLength={30} defaultValue={userName} onBlur={e=>rename(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();rename(e.currentTarget.value);e.currentTarget.blur()}}}/></div></section><section className="settings-card"><div className="settings-icon"><Volume2/></div><div><span className="eyebrow">LEKTOR</span><h2>Wybierz angielski głos</h2><p>Lista zawiera głosy zainstalowane w Windowsie. Wybór działa we wszystkich grach.</p><select value={voiceName} onChange={e => choose(e.target.value)}><option value="">Domyślny głos angielski</option>{voices.map(voice => <option value={voice.name} key={voice.name}>{voice.name} — {voice.lang}</option>)}</select><button onClick={() => speak('Hello! Let us learn English together.', voiceName)}><Volume2 size={18}/> Posłuchaj próbki</button></div></section><section className="settings-card"><div className="settings-icon"><Volume2/></div><div><span className="eyebrow">LEKTOR NIEMIECKI</span><h2>Wybierz niemiecki głos</h2><p>{voicesDe.length===0?'W tym systemie nie ma niemieckiego głosu. Lekcje czyta wtedy głos domyślny. Niemiecki głos doinstalujesz w ustawieniach mowy Windowsa.':'Ten głos czyta lekcje niemieckiego.'}</p><select aria-label="Niemiecki głos" value={voiceDe} onChange={e => chooseDe(e.target.value)}><option value="">Domyślny głos niemiecki</option>{voicesDe.map(voice => <option value={voice.name} key={voice.name}>{voice.name} — {voice.lang}</option>)}</select><button onClick={() => speakGerman('Hallo! Wie heißt du?')}><Volume2 size={18}/> Posłuchaj próbki</button></div></section><section className="settings-card"><div className="settings-icon">📚</div><div><span className="eyebrow">ZESTAWY DO NAUKI</span><h2>Twoje zestawy</h2><p>Zestaw istnieje tak długo, jak należy do niego jakaś fiszka. Usunięcie zdejmuje etykietę — <b>fiszki zostają</b>.</p>{studySets.length===0?<small className="field-note">Nie masz jeszcze żadnego zestawu. Nazwij go przy dodawaniu fiszki.</small>:<ul className="study-set-list">{studySets.map(set=><li key={set.name}><span>{set.name}</span><small>{set.count} {set.count===1?'fiszka':'fiszek'}</small><button type="button" onClick={()=>onRemoveStudySet(set.name)} aria-label={`Usuń zestaw: ${set.name}`}>Usuń zestaw</button></li>)}</ul>}</div></section><section className="settings-card"><div className="settings-icon">🐾</div><div><span className="eyebrow">TWÓJ KOT</span><h2>Jak ma na imię?</h2><p>Imię kota widać w pokoju nagród i w podpowiedziach. Każde dziecko może nazwać swojego kota inaczej.</p><input aria-label="Imię kota" id="pet-name" maxLength={20} defaultValue={petName} onBlur={e=>renamePet(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();renamePet(e.currentTarget.value);e.currentTarget.blur()}}}/></div></section><section className="settings-card"><div className="settings-icon">💾</div><div><span className="eyebrow">KOPIA ZAPASOWA</span><h2>Zapisz albo przywróć postęp</h2><p>Kopia zawiera fiszki, monety, nagrody i wystrój pokoju. Przyda się przed czyszczeniem przeglądarki albo przy przenosinach na inny komputer.</p><div className="backup-actions"><button onClick={saveBackup}>💾 Zapisz kopię</button><label className="upload">📂 Wczytaj kopię<input type="file" accept="application/json" onChange={e=>loadBackup(e.target.files?.[0])}/></label>{canUseBackupFolder()&&<button className="folder-button" onClick={pickFolder}>{folder?'📁 Zmień folder':'📁 Zapisuj sama do folderu'}</button>}</div>{folder&&<span className="field-note">Kopia zapisuje się sama w folderze <b>{folder}</b> przy zamykaniu aplikacji.</span>}{backupNote && <span className="field-ok">{backupNote}</span>}{serverBackups.length>0&&<div className="snapshot-list"><b>Kopie w bazie na dysku</b>{serverBackups.slice(0,5).map(backup=><button key={backup.id} onClick={()=>restoreFromDatabase(backup.id)}>🗄️ Przywróć stan z {new Date(backup.takenAt).toLocaleString('pl-PL',{dateStyle:'short',timeStyle:'short'})}</button>)}</div>}{snapshots.length>0&&<div className="snapshot-list"><b>Zapisy z ostatnich dni (w przeglądarce)</b>{snapshots.map(snapshot=><button key={snapshot.takenAt} onClick={()=>undoTo(snapshot.takenAt)}>↩️ Cofnij do stanu z {new Date(snapshot.takenAt).toLocaleString('pl-PL',{dateStyle:'short',timeStyle:'short'})} ({snapshot.cards.length} fiszek, {snapshot.progress.coins||0} ⭐)</button>)}</div>}</div></section><section className="settings-card"><div className="settings-icon">🧹</div><div><span className="eyebrow">CZYSTY START</span><h2>Zacznij od nowa</h2><p>Kasuje imię, fiszki, monety, szafę i stan Mruczka. Tej operacji nie da się cofnąć.</p>{resetting
    ? <div className="reset-confirm"><button className="reset-yes" onClick={startOver}>Tak, kasuj wszystko</button><button className="reset-no" onClick={()=>setResetting(false)}>Nie, zostaw</button></div>
    : <button onClick={()=>setResetting(true)}>🧹 Zacznij od nowa</button>}</div></section></div>
}

const rewards = [
  { need: 1, value: (p: Progress) => p.lessons, sticker: '🐱📘', name: 'Pierwsza lekcja' },
  { need: 3, value: (p: Progress) => p.lessons, sticker: '🐱⭐', name: 'Pilny uczeń' },
  { need: 1, value: (p: Progress) => p.games, sticker: '🐱🎮', name: 'Pierwsza gra' },
  { need: 5, value: (p: Progress) => p.games, sticker: '🐱🏆', name: 'Mistrz gier' },
  { need: 10, value: (p: Progress) => p.correctAnswers, sticker: '🐱🧠', name: 'Bystry Mruczek' },
  { need: 3, value: (p: Progress) => p.streak, sticker: '🐱🔥', name: 'Seria 3 dni' },
]

const petItems = [
  { id: 'crown', icon: '👑', name: 'Korona', cost: 15, kind: 'wear' }, { id: 'bow', icon: '🎀', name: 'Kokarda', cost: 10, kind: 'wear' },
  { id: 'glasses', icon: '👓', name: 'Okulary', cost: 12, kind: 'wear' }, { id: 'hat', icon: '🎩', name: 'Cylinder', cost: 18, kind: 'wear' },
  { id: 'cap', icon: '🧢', name: 'Czapka', cost: 14, kind: 'wear' }, { id: 'scarf', icon: '🧣', name: 'Szalik', cost: 16, kind: 'wear' },
  { id: 'party', icon: '🎉', name: 'Czapeczka', cost: 20, kind: 'wear' }, { id: 'plant', icon: '🪴', name: 'Roślina', cost: 8, kind: 'room' },
  { id: 'bed', icon: '🛏️', name: 'Łóżko', cost: 25, kind: 'room' }, { id: 'bath', icon: '🛁', name: 'Wanna', cost: 30, kind: 'room' },
  { id: 'headphones', icon: '🎧', name: 'Słuchawki', cost: 18, kind: 'wear' }, { id: 'wings', icon: '🪽', name: 'Skrzydełka', cost: 22, kind: 'wear' },
  { id: 'sunglasses', icon: '🕶️', name: 'Okulary słoneczne', cost: 20, kind: 'wear' }, { id: 'flower-crown', icon: '🌸', name: 'Wianek', cost: 22, kind: 'wear' },
  { id: 'cape', icon: '🦸', name: 'Peleryna', cost: 30, kind: 'wear' }, { id: 'eyepatch', icon: '🏴\u200d☠️', name: 'Opaska pirata', cost: 16, kind: 'wear' },
  { id: 'color-pink', icon: '🩷', name: 'Różowy spray', cost: 28, kind: 'wear' }, { id: 'color-blue', icon: '🩵', name: 'Niebieski spray', cost: 28, kind: 'wear' },
  { id: 'color-rainbow', icon: '🌈', name: 'Tęczowy spray', cost: 35, kind: 'wear' }, { id: 'color-purple-pink', icon: '💜', name: 'Różowo-fioletowy spray', cost: 32, kind: 'wear' },
  { id: 'color-mint', icon: '🌿', name: 'Miętowy spray', cost: 30, kind: 'wear' }, { id: 'color-orange', icon: '🧡', name: 'Pomarańczowy spray', cost: 30, kind: 'wear' },
  { id: 'color-gold', icon: '💛', name: 'Złoty spray', cost: 34, kind: 'wear' }, { id: 'color-pastel', icon: '🍭', name: 'Pastelowy spray', cost: 33, kind: 'wear' },
  { id: 'a_wreath', icon: '🍁', name: 'Wianek z liści', cost: 0, kind: 'wear' }, { id: 'a_bobble', icon: '👒', name: 'Czapka z pomponem', cost: 0, kind: 'wear' },
  { id: 'a_crown', icon: '🌰', name: 'Korona z żołędzi', cost: 0, kind: 'wear' }, { id: 'a_witch', icon: '🧙', name: 'Czapka czarownicy', cost: 0, kind: 'wear' },
  { id: 'a_collar', icon: '🎗️', name: 'Kokardka na szyję', cost: 0, kind: 'wear' }, { id: 'a_tailbow', icon: '💝', name: 'Kokardka na ogonek', cost: 0, kind: 'wear' },
  { id: 'a_mittens', icon: '🐾', name: 'Rękawiczki na łapki', cost: 0, kind: 'wear' },
  { id: 'a_earmuffs', icon: '🍊', name: 'Nauszniki-dynie', cost: 0, kind: 'wear' }, { id: 'a_jumper', icon: '👕', name: 'Sweter', cost: 0, kind: 'wear' },
  { id: 'a_band', icon: '💗', name: 'Różowa opaska', cost: 0, kind: 'wear' }, { id: 'a_dots', icon: '🟣', name: 'Opaska w kropki', cost: 0, kind: 'wear' },
  { id: 'a_rowan', icon: '🌺', name: 'Wianek z jarzębiny', cost: 0, kind: 'wear' },
  { id: 'ball', icon: '🎾', name: 'Piłka', cost: 12, kind: 'room' }, { id: 'mixer', icon: '🥤', name: 'Mikser', cost: 26, kind: 'room' },
  { id: 'rug', icon: '🟤', name: 'Dywanik', cost: 14, kind: 'room' },
  { id: 'scratcher', icon: '/assets/icons/scratching-post.svg', name: 'Drapak', cost: 20, kind: 'room' }, { id: 'lamp', icon: '💡', name: 'Lampka', cost: 16, kind: 'room' },
  { id: 'picture', icon: '🖼️', name: 'Obrazek', cost: 18, kind: 'room' },
  { id: 'bookshelf', icon: '📚', name: 'Regał z książkami', cost: 22, kind: 'room' },
  { id: 'clock', icon: '🕰️', name: 'Zegar', cost: 15, kind: 'room' },
  { id: 'aquarium', icon: '🐠', name: 'Akwarium', cost: 32, kind: 'room' },
  { id: 'toybox', icon: '🪅', name: 'Kosz na zabawki', cost: 17, kind: 'room' },
  { id: 'bowl', icon: '🍚', name: 'Miska na karmę', cost: 10, kind: 'room' },
  { id: 'yarn', icon: '🧶', name: 'Kłębek włóczki', cost: 12, kind: 'room' }, { id: 'mouse', icon: '🐭', name: 'Myszka na sznurku', cost: 14, kind: 'room' },
  { id: 'teddy', icon: '🧸', name: 'Pluszowy miś', cost: 19, kind: 'room' },
  { id: 'balloons', icon: '🎈', name: 'Balony', cost: 12, kind: 'room' },
  { id: 'guitar', icon: '🎸', name: 'Gitara', cost: 28, kind: 'room' },
  // Autumn shelf. Dearer than everything above on purpose: the cheapest thing here costs more than
  // the dearest thing before it, so one of them is a few days of learning rather than an afternoon.
  { id: 'pumpkin', icon: '🎃', name: 'Dynia', cost: 40, kind: 'room' },
  { id: 'parasol', icon: '☂️', name: 'Parasolka', cost: 44, kind: 'room' },
  { id: 'rain', icon: '🌧️', name: 'Deszcz za oknem', cost: 38, kind: 'room' },
  { id: 'leafshake', icon: '🍃', name: 'Spadające liście', cost: 45, kind: 'room' },
  // Wallpapers: bought like everything else, then hung on the wall. The shop draws the real pattern
  // instead of an emoji, so the child sees what they are paying for.
  { id: 'wall-mint', icon: '', name: 'Miętowa tapeta', cost: 14, kind: 'wall' },
  { id: 'wall-pink', icon: '', name: 'Różowa tapeta', cost: 14, kind: 'wall' },
  { id: 'wall-dots', icon: '', name: 'Tapeta w kropki', cost: 18, kind: 'wall' },
  { id: 'wall-stripes', icon: '', name: 'Tapeta w paski', cost: 18, kind: 'wall' },
  { id: 'wall-stars', icon: '', name: 'Tapeta w gwiazdki', cost: 22, kind: 'wall' },
  { id: 'wall-clouds', icon: '', name: 'Tapeta w chmurki', cost: 22, kind: 'wall' },
  // Floor colours work the same way, on the lower part of the room.
  { id: 'floor-oak', icon: '', name: 'Jasny dąb', cost: 12, kind: 'floor' },
  { id: 'floor-grey', icon: '', name: 'Szara podłoga', cost: 12, kind: 'floor' },
  { id: 'floor-mint', icon: '', name: 'Miętowa podłoga', cost: 16, kind: 'floor' },
  { id: 'floor-pink', icon: '', name: 'Różowa podłoga', cost: 16, kind: 'floor' },
  { id: 'floor-blue', icon: '', name: 'Niebieska podłoga', cost: 16, kind: 'floor' },
  // Rug colours. Buying one also puts a rug in the room, so a colour is never a dead purchase.
  { id: 'rug-red', icon: '', name: 'Czerwony dywanik', cost: 10, kind: 'rug' },
  { id: 'rug-blue', icon: '', name: 'Niebieski dywanik', cost: 10, kind: 'rug' },
  { id: 'rug-mint', icon: '', name: 'Miętowy dywanik', cost: 10, kind: 'rug' },
  { id: 'rug-violet', icon: '', name: 'Fioletowy dywanik', cost: 14, kind: 'rug' },
  // Jesienne powierzchnie — droższe od reszty, tak jak reszta rzeczy z tego sezonu.
  { id: 'wall-leaves', icon: '', name: 'Tapeta w listki', cost: 42, kind: 'wall' },
  { id: 'wall-pumpkins', icon: '', name: 'Tapeta w dynie', cost: 42, kind: 'wall' },
  { id: 'wall-mushrooms', icon: '', name: 'Tapeta w grzybki', cost: 42, kind: 'wall' },
  { id: 'wall-acorns', icon: '', name: 'Tapeta w żołędzie', cost: 42, kind: 'wall' },
  { id: 'floor-cream', icon: '', name: 'Kremowa podłoga', cost: 36, kind: 'floor' },
  { id: 'floor-peach', icon: '', name: 'Brzoskwiniowa podłoga', cost: 36, kind: 'floor' },
  { id: 'floor-sage', icon: '', name: 'Szałwiowa podłoga', cost: 36, kind: 'floor' },
  { id: 'floor-lavender', icon: '', name: 'Lawendowa podłoga', cost: 36, kind: 'floor' },
  { id: 'rug-rust', icon: '', name: 'Rudy dywanik', cost: 34, kind: 'rug' },
  { id: 'rug-cream', icon: '', name: 'Kremowy dywanik', cost: 34, kind: 'rug' },
  { id: 'rug-rose', icon: '', name: 'Różowy dywanik', cost: 34, kind: 'rug' },
  { id: 'rug-sun', icon: '', name: 'Słoneczny dywanik', cost: 14, kind: 'rug' },
  // Squishies: kept in the cupboard, and a tap squeezes one in front of the cat.
  { id: 'sq-donut', icon: '🍩', name: 'Gniotek pączek', cost: 15, kind: 'squishy' },
  { id: 'sq-cupcake', icon: '🧁', name: 'Gniotek babeczka', cost: 15, kind: 'squishy' },
  { id: 'sq-frog', icon: '🐸', name: 'Gniotek żabka', cost: 18, kind: 'squishy' },
  { id: 'sq-octopus', icon: '🐙', name: 'Gniotek ośmiorniczka', cost: 18, kind: 'squishy' },
  { id: 'sq-avocado', icon: '🥑', name: 'Gniotek awokado', cost: 20, kind: 'squishy' },
  { id: 'sq-unicorn', icon: '🦄', name: 'Gniotek jednorożec', cost: 24, kind: 'squishy' },
  { id: 'sq-dumpling', icon: '🥟', name: 'Gniotek pierożek', cost: 16, kind: 'squishy' },
  { id: 'sq-butter', icon: '🧈', name: 'Gniotek masełko', cost: 16, kind: 'squishy' },
  { id: 'sq-bun', icon: '🍞', name: 'Gniotek bułeczka', cost: 15, kind: 'squishy' },
  { id: 'sq-cube', icon: '🧊', name: 'Gniotek tęczowa kostka', cost: 22, kind: 'squishy' },
] as const

/**
 * Milkshake mini-game: pick exactly three of these after switching the mixer on. Raspberries have
 * no emoji of their own, so they are drawn in CSS like the pet accessories.
 */
const shakeIngredients = [
  { id: 'strawberry', icon: '🍓', name: 'Truskawka', color: '#f2688a' },
  { id: 'watermelon', icon: '🍉', name: 'Arbuz', color: '#f4766c' },
  { id: 'raspberry', icon: '', name: 'Maliny', color: '#cf3f7d' },
  { id: 'blueberry', icon: '🫐', name: 'Borówki', color: '#5f6bd0' },
  { id: 'banana', icon: '🍌', name: 'Banan', color: '#f3d05e' },
  { id: 'shakeMilk', icon: '🥛', name: 'Mleko', color: '#fdf1e2' },
] as const

const shakeExtras = [
  { id: 'straw', icon: '', name: 'Słomka' },
  { id: 'umbrella', icon: '🌂', name: 'Parasolka' },
  { id: 'cherry', icon: '🍒', name: 'Wisienka' },
  { id: 'mint', icon: '🌿', name: 'Miętka' },
  { id: 'sparkles', icon: '✨', name: 'Iskierki' },
] as const

const SHAKE_SIZE = 3
const EXTRAS_LIMIT = 2
/** Mixing costs a couple of stars, so the shake is a small decision rather than a free click. */
const SHAKE_COST = 2

/** Hangs on the wall; everything else lines up on the floor. The clock is drawn in CSS, further down. */
const WALL_DECOR: string[] = []

/** Shop items that repaint a surface of the room rather than standing in it. */
type SurfaceKind = 'wall' | 'floor' | 'rug'

/** Decorations that simply stand in the room once bought. */
const roomDecor = [
  // First in the list so it is first on the floor: the row clips whatever sits at its end.
  { id: 'bookshelf', icon: '📚', name: 'Regał z książkami' },
  { id: 'aquarium', icon: '🐠', name: 'Akwarium' },
  { id: 'toybox', icon: '🪅', name: 'Kosz na zabawki' },
  { id: 'bowl', icon: '🍚', name: 'Miska na karmę' },
  { id: 'teddy', icon: '🧸', name: 'Pluszowy miś' },
  { id: 'balloons', icon: '🎈', name: 'Balony' },
  { id: 'guitar', icon: '🎸', name: 'Gitara' },
  { id: 'yarn', icon: '🧶', name: 'Kłębek włóczki' },
  { id: 'mouse', icon: '🐭', name: 'Myszka na sznurku' },
  { id: 'parasol', icon: '☂️', name: 'Parasolka' },
  { id: 'leafshake', icon: '🍃', name: 'Spadające liście' },
] as const

/**
 * These four wait in the cupboard until the child puts them out, and go back when tapped again. The
 * older nine appear the moment they are bought, as they always have, because a room somebody already
 * arranged must not empty itself.
 *
 * Who decides which things stand on the floor has to be the child, because the floor holds about nine
 * of them before they start running off its edge. Every season adds more; a room that filled itself
 * would be full by winter with nothing to be done about it.
 */
/**
 * Two things that are used rather than owned: tapping one in the cupboard plays it and nothing stays
 * behind in the room. The pumpkin is next to them but works the other way - it stands where
 * features.css puts it - and the tea moved to the fridge, because it is a drink.
 */
const CUPBOARD_SHOWS: string[] = ['parasol', 'leafshake']

/*
 * The name and the wardrobe icon of a shop item. The trail shows the prize before it is won, and it
 * shows the icon rather than the drawing: a drawing lives in the cat's coordinates, so a jumper fills
 * the bottom of its box and nothing else, and in a small square it reads as an off-centre smudge.
 */
const itemName = (id: string): string => petItems.find(item => item.id === id)?.name ?? id
/*
 * Rzeczy z trasy pokazują swój własny rysunek w miniaturze, a nie emoji. Dla czapki z pomponem czy
 * nauszników-dyń nie ma pasującego emoji i każde podstawione kłamało: najpierw płatek śniegu, potem
 * kapelusz. Rysunek już istnieje, więc wystarczy go obciąć do samej rzeczy - THUMB w petAccessories.
 */
const ItemPicture = ({ id }: { id: string }) =>
  TRAIL_ITEMS.includes(id) ? <FittedPetAccessory id={id} thumb/> : <>{itemIcon(id)}</>

const itemIcon = (id: string): string => petItems.find(item => item.id === id)?.icon ?? '🎁'

/**
 * The white cat is the striped one with the stripes painted out (public/assets/cat-snow.png), so every
 * piece of clothing fitted to Mruczek fits it too. Its old eyes were painted out as well; these are the
 * new ones, drawn in the cat's own 230-unit space like the clothes, where the owner placed them.
 */
/**
 * How each squishy answers a squeeze: its own sound for one press (one tap is one press), whether it
 * is squashed flat or pulled long, and what it says, if it talks. The cube is an ice-cube emoji run through
 * the rainbow, because there is no emoji for a coloured squishy cube.
 */
const tone = (frequency: number, start: number, duration: number, glideTo?: number, type: OscillatorType = 'sine', volume = .06): Tone => ({ frequency, start, duration, glideTo, type, volume })
/** How long a squishy stays out in front of the cat after the last tap. */
const SQUISHY_IDLE_MS = 5000

const SQUISHY: Record<string, { press: (at: number) => Tone[]; stretch?: boolean; rainbow?: boolean; says?: string }> = {
  // Some squishies talk back, in the same squeaky voice: the child picked the words.
  // "Squishy" is spelt the Polish way, because the voice reading it is Polish.
  'sq-donut': { press: at => [tone(760, at, .16, 1180)], says: 'skłiszi, skłiszi' },
  'sq-cupcake': { press: at => [tone(1100, at, .07, 1500), tone(1250, at + .1, .07, 1700)] },
  'sq-frog': { press: at => [tone(190, at, .09, 150, 'square', .035), tone(170, at + .13, .11, 130, 'square', .035)], stretch: true, says: 'kum, kum' },
  'sq-octopus': { press: at => [tone(420, at, .22, 120)], stretch: true },
  'sq-avocado': { press: at => [tone(220, at, .2, 340, 'triangle', .08)] },
  'sq-unicorn': { press: at => [tone(1319, at, .08), tone(1568, at + .08, .08), tone(1760, at + .16, .12)] },
  'sq-dumpling': { press: at => [tone(380, at, .12, 190, 'triangle', .08), tone(200, at + .13, .12, 360, 'triangle', .07)], stretch: true, says: 'pieróg, pieróg' },
  'sq-butter': { press: at => [tone(520, at, .12, 980, 'triangle', .03)], says: 'płakał, płakał' },
  'sq-bun': { press: at => [tone(150, at, .24, 230, 'sine', .1)] },
  'sq-cube': { press: at => [tone(220, at, .12, 720), tone(720, at + .13, .12, 300)], stretch: true, rainbow: true, says: 'nido, nido' },
}
/*
 * Two squishies are drawn rather than emoji: the butter emoji comes on a dish, and the dumpling needs a
 * face. Drawing them also makes them look the same on every tablet, where emoji differ by system.
 * Both are drawn on a 100-unit grid, cropped to the shape so they fill as much of the box as an emoji does.
 */
const DRAWN_SQUISHY: Record<string, ReactNode> = {
  'sq-butter': <svg viewBox="7 13 88 88" aria-hidden="true"><path d="M14 50 34 30h54L70 50z" fill="#ffe993" stroke="#d99a1e" strokeWidth="3" strokeLinejoin="round"/><path d="M70 50 88 30v34L70 84z" fill="#e8b33a" stroke="#d99a1e" strokeWidth="3" strokeLinejoin="round"/><rect x="14" y="50" width="56" height="34" rx="5" fill="#fbd04f" stroke="#d99a1e" strokeWidth="3"/><path d="M22 58h20" stroke="#fff6c8" strokeWidth="4" strokeLinecap="round"/><ellipse cx="46" cy="39" rx="12" ry="4" fill="#fffbe2" opacity=".85"/></svg>,
  'sq-dumpling': <svg viewBox="4 4 92 92" aria-hidden="true"><defs><radialGradient id="dumpling-body" cx="40%" cy="35%" r="70%"><stop offset="0" stopColor="#fffaf0"/><stop offset=".65" stopColor="#f4e2bf"/><stop offset="1" stopColor="#dcc08f"/></radialGradient></defs><path d="M8 70Q8 30 50 26q42 4 42 44-42 16-84 0z" fill="url(#dumpling-body)" stroke="#c9a66c" strokeWidth="2.5" strokeLinejoin="round"/><path d="M24 36q3 6 0 11M37 29q3 7 0 12M50 27q3 7 0 12M63 29q3 7 0 12M76 36q3 6 0 11" stroke="#c9a66c" strokeWidth="2.2" fill="none" strokeLinecap="round"/><ellipse cx="34" cy="48" rx="10" ry="4" fill="#fff" opacity=".7"/><circle cx="38" cy="58" r="4.6" fill="#2f2523"/><circle cx="62" cy="58" r="4.6" fill="#2f2523"/><circle cx="36.6" cy="56.4" r="1.6" fill="#fff"/><circle cx="60.6" cy="56.4" r="1.6" fill="#fff"/><ellipse cx="29" cy="65" rx="5.5" ry="3" fill="#ff9fb0" opacity=".75"/><ellipse cx="71" cy="65" rx="5.5" ry="3" fill="#ff9fb0" opacity=".75"/><path d="M44 64q6 7 12 0" stroke="#2f2523" strokeWidth="2.4" fill="none" strokeLinecap="round"/></svg>,
}
/** A squishy as the child sees it, on the shelf, in the cupboard and in front of the cat: soft and lit from above. */
const SquishyPicture = ({ id, icon }: { id: string; icon: string }) => <span className="squishy-pic">{DRAWN_SQUISHY[id] ?? icon}</span>
const catPicture = (progress: Progress) => (progress.petSkin === 'snow' ? '/assets/cat-snow.png' : '/assets/cat.png')
/** The owner's fit from the cat canvas: face "stars", eyes y -3.5, spread 0, size 98 (scale .98). */
const SNOW_EYE_SCALE = .98
const SNOW_EYES: [number, number][] = [[77.5, 73], [136.5, 79.5]]
const snowEye = ([x, y]: [number, number], k = SNOW_EYE_SCALE) => <g key={x}><ellipse cx={x} cy={y} rx={15 * k} ry={16 * k} fill="#fff"/><circle cx={x} cy={y + k} r={12.5 * k} fill="#3f8fe0"/><circle cx={x} cy={y + 2 * k} r={7 * k} fill="#173a6b"/><circle cx={x - 4.5 * k} cy={y - 4 * k} r={3.6 * k} fill="#fff"/><circle cx={x + 4 * k} cy={y + 5 * k} r={1.8 * k} fill="#fff"/><path d={`M${x + 3 * k} ${y - 8 * k}l${1.5 * k} ${3.5 * k} ${3.5 * k} ${1.5 * k}-${3.5 * k} ${1.5 * k}-${1.5 * k} ${3.5 * k}-${1.5 * k}-${3.5 * k}-${3.5 * k}-${1.5 * k} ${3.5 * k}-${1.5 * k}z`} fill="#fff"/><ellipse cx={x} cy={y} rx={15 * k} ry={16 * k} fill="none" stroke="#3a2a2a" strokeWidth={1.6 * k}/></g>
/** Two lashes above the outer corner of each eye. */
const snowLashes = ([[lx, ly], [rx, ry]] = SNOW_EYES, k = SNOW_EYE_SCALE) => `M${lx - 15 * k} ${ly - 11 * k}l-5-4M${lx - 11 * k} ${ly - 15 * k}l-3-5M${rx + 15 * k} ${ry - 11 * k}l5-4M${rx + 11 * k} ${ry - 15 * k}l3-5`
const SnowCatFace = () => <svg viewBox="0 0 230 230" aria-hidden="true" data-testid="snow-face">{SNOW_EYES.map(eye => snowEye(eye))}<path d={snowLashes()} stroke="#3a2a2a" strokeWidth={1.8} strokeLinecap="round"/><path d="M97.5 86q6.5-4.5 13 0q-6.5 7.5-6.5 7.5t-6.5-7.5z" fill="#ff7aa8"/></svg>

/*
 * The autumn clothes are won on the trail, one per stop, so they must not be reachable any other way:
 * they are kept out of the shop and out of the reward chest. Without the second one a single flipped
 * flashcard could hand out the prize for finishing a whole pack of ten words.
 */
/*
 * Nowości sezonu, wystawione na osobnej półce na samej górze sklepu. Wszystkie cztery były
 * w sklepie od początku, tylko w jednym rzędzie z sześćdziesięcioma innymi rzeczami - czyli
 * praktycznie nie do znalezienia. To jedyne, co je wyróżnia; kupuje się je tak samo jak resztę.
 */
const SEASON_SHOP: string[] = ['pumpkin', 'parasol', 'leafshake', 'rain']

const TRAIL_ITEMS: string[] = [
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

/** Kept in the cupboard too, but this one stands in the room once the child puts it out. */
const CUPBOARD_PLACED: string[] = ['pumpkin', 'rain']

/** One fall, start to finish: 6.5s in the air plus the 0.6s the last leaf waits before it sets off. */
const LEAF_SHOW_MS = 7400

const foodItems = [
  // Every `fill` is half what it was. At the old numbers ten meals filled the meter from empty and
  // the child watched it top out in a minute, which ends the game rather than being the game.
  { id:'milk', key:'milk', icon:'🥛', name:'Mleko', cost:4, fill:5 }, { id:'treats', key:'treats', icon:'🐟', name:'Rybka', cost:3, fill:4 },
  { id:'iceCream', key:'iceCream', icon:'🍦', name:'Lody', cost:5, fill:4 }, { id:'cake', key:'cake', icon:'🍰', name:'Ciasto', cost:6, fill:5 },
  { id:'pizza', key:'pizza', icon:'🍕', name:'Pizza', cost:7, fill:6 }, { id:'hotDog', key:'hotDog', icon:'🌭', name:'Hot dog', cost:6, fill:5 },
  { id:'kibble', key:'kibble', icon:'🥫', name:'Karma', cost:2, fill:3 },
  // Tea is the one thing in here that warms rather than fills, so `fill` is 0 and `warms` does the work.
  { id:'tea', key:'tea', icon:'☕', name:'Herbata', cost:5, fill:0, warms:14 },
] as const


/** Rising fanfare when the chest opens — the moment children wait for. */
function playFanfare() {
  playTones([
    { frequency: 523, start: 0, duration: 0.16, volume: 0.16 },
    { frequency: 659, start: 0.13, duration: 0.16, volume: 0.16 },
    { frequency: 784, start: 0.26, duration: 0.18, volume: 0.17 },
    { frequency: 1047, start: 0.42, duration: 0.34, volume: 0.19 },
    { frequency: 1319, start: 0.52, duration: 0.4, volume: 0.14, type: 'triangle' },
  ])
}

function ShakeCup({ fruits, extras, extra = '' }: { fruits: string[]; extras: string[]; extra?: string }) {
  const colors = fruits.map(id => shakeIngredients.find(item => item.id === id)?.color ?? '#f6d7e4')
  return (
    <span className={`shake-cup ${extra}`} style={{ background: `linear-gradient(160deg, ${colors.join(', ')})` }}>
      {extras.includes('straw') && <i className="shake-straw" />}
      {extras
        .filter(id => id !== 'straw')
        .map(id => (
          <b key={id} className={`shake-extra extra-${id}`}>
            {shakeExtras.find(item => item.id === id)?.icon}
          </b>
        ))}
    </span>
  )
}

function RewardChest({progress,onAward,onClose}:{progress:Progress;onAward:(next:Progress,label:string)=>void;onClose:()=>void}) {
  const [opened,setOpened]=useState(false); const [label,setLabel]=useState(''); const [icon,setIcon]=useState('🎁')
  const open=()=>{if(opened)return; playFanfare(); const prizes=[...foodItems,...petItems.filter(item=>item.kind==='wear'&&!TRAIL_ITEMS.includes(item.id))], prize=prizes[Math.floor(Math.random()*prizes.length)]; let next:Progress
    if('fill' in prize){const key=prize.key as 'milk'|'treats'|'iceCream'|'cake'|'pizza'|'hotDog'|'kibble';next={...progress,[key]:(progress[key]||0)+1};setLabel(prize.name);setIcon(prize.icon)}
    else {const owned=progress.ownedItems||[];next=owned.includes(prize.id)?{...progress,coins:(progress.coins||0)+8}:{...progress,ownedItems:[...owned,prize.id]};setLabel(owned.includes(prize.id)?'8 monet':prize.name);setIcon(owned.includes(prize.id)?'⭐':prize.icon)}
    onAward(next,('fill' in prize||!(progress.ownedItems||[]).includes(prize.id))?prize.name:'8 monet');setOpened(true)}
  return <div className="reward-chest-backdrop"><section className={`reward-chest ${opened?'opened':''}`}><span className="eyebrow">NAGRODA ZA NAUKĘ</span><h2>{opened?'Skarb jest Twój!':'Otwórz tajemniczą skrzynię'}</h2><button className="chest-box" onClick={open} aria-label="Otwórz skrzynię"><span>{opened?icon:'🧰'}</span></button>{opened?<><strong>{label}</strong><button className="chest-close" onClick={onClose}>Super!</button></>:<p>Kliknij skrzynię i zobacz, co dziś wygrywasz.</p>}</section></div>
}

/**
 * Dragging food and clothes onto the cat, with a finger as well as with a mouse.
 *
 * It used to be HTML5 drag-and-drop - `draggable` plus dragstart and drop - which mobile Safari does
 * not implement for touch at all. On the tablet the app is actually used on, dragging had never once
 * worked; only the plain tap did. Pointer events are one code path for both.
 *
 * Three things have to hold at once. A press that does not move is still a tap, so the item's own
 * onClick is left alone. A press that does turn into a drag has its click swallowed afterwards, or the
 * cat would be fed twice from one gesture. And a finger is told apart from a mouse: the mouse starts
 * dragging as soon as it moves, while a finger has to be held still first, so a quick swipe across the
 * shelf stays a swipe.
 */
const DRAG_HOLD_MS = 220
const DRAG_SLOP = 10

function useDragOntoPet(iconFor: (id: string) => string, onDrop: (id: string) => void, onDraggingChange: (id: string) => void) {
  const drag = useRef<{ id: string; x: number; y: number; ghost: HTMLElement | null; hold: number } | null>(null)
  const swallowClick = useRef(false)

  const moveGhost = (x: number, y: number) => {
    const ghost = drag.current?.ghost
    if (ghost) {
      ghost.style.left = `${x - 42}px`
      ghost.style.top = `${y - 42}px`
    }
  }
  const begin = (id: string, x: number, y: number) => {
    if (!drag.current || drag.current.ghost) return
    const ghost = document.createElement('div')
    ghost.className = 'floating-drag-icon'
    ghost.textContent = iconFor(id)
    document.body.appendChild(ghost)
    drag.current.ghost = ghost
    moveGhost(x, y)
    onDraggingChange(id)
  }
  const stop = () => {
    if (!drag.current) return
    window.clearTimeout(drag.current.hold)
    drag.current.ghost?.remove()
    drag.current = null
    onDraggingChange('')
  }
  const overPet = (x: number, y: number) => Boolean(document.elementFromPoint(x, y)?.closest('.pet-stage'))

  // A drag left half-finished by an unmount would leave its ghost stuck to the page.
  useEffect(() => stop, [])

  return (id: string) => ({
    onPointerDown: (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      // Keeps the move and up events coming once the finger leaves the item it started on. It throws
      // for a pointer id the browser does not know, which is what a dispatched event in a test is.
      try {
        event.currentTarget.setPointerCapture(event.pointerId)
      } catch {
        /* not a real pointer */
      }
      /*
       * A drag already running means a second finger came down. Without this its ghost is orphaned on
       * screen until a reload, and its hold timer goes on to hang the wrong item's icon off the new one.
       */
      stop()
      /*
       * Cleared here rather than only in onClickCapture: a touch drag usually produces no click at all,
       * which used to leave the flag set and silently swallow the next honest tap on any item.
       */
      swallowClick.current = false
      const x = event.clientX
      const y = event.clientY
      drag.current = { id, x, y, ghost: null, hold: 0 }
      if (event.pointerType !== 'mouse') drag.current.hold = window.setTimeout(() => begin(id, x, y), DRAG_HOLD_MS)
    },
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
      const current = drag.current
      if (!current) return
      if (!current.ghost) {
        if (Math.hypot(event.clientX - current.x, event.clientY - current.y) <= DRAG_SLOP) return
        // A finger that moves before the hold is over was scrolling, not picking anything up.
        if (event.pointerType !== 'mouse') return stop()
        begin(current.id, event.clientX, event.clientY)
      }
      moveGhost(event.clientX, event.clientY)
    },
    onPointerUp: (event: React.PointerEvent<HTMLElement>) => {
      const current = drag.current
      if (!current) return
      const dropped = Boolean(current.ghost) && overPet(event.clientX, event.clientY)
      swallowClick.current = Boolean(current.ghost)
      stop()
      if (dropped) onDrop(id)
    },
    onPointerCancel: stop,
    onClickCapture: (event: React.MouseEvent) => {
      // React dispatches capture before bubble, so stopping here also stops the item's own onClick.
      if (!swallowClick.current) return
      swallowClick.current = false
      event.stopPropagation()
      event.preventDefault()
    },
  })
}

function RewardsView({ progress, onChange, cards, voiceName }: { progress: Progress; onChange: (progress: Progress) => void; cards: Card[]; voiceName: string }) {
  const [reaction, setReaction] = useState('')
  const [dragging, setDragging] = useState('')
  const [activity, setActivity] = useState<'sleep'|'bath'|'eating'|'play'|'shake'|'guitar'|'aquarium'|'teddy'|'balloon'|'reading'|'scratch'|'clock'|'leaves'|'pumpkin'|'tea'|'parasol'|'squish'|''>('')
  /** The squishy being squeezed in front of the cat right now. */
  const [squishy, setSquishy] = useState('')
  /** Which squishy is out, so the show can stretch it or run it through the rainbow. */
  const [squishyId, setSquishyId] = useState('')
  /** Counts the taps on the squishy, so each one restarts the squash animation. */
  const [squishyPress, setSquishyPress] = useState(0)
  /** Puts the squishy away after a while without a tap. */
  const squishyTimer = useRef(0)
  const [toyOut, setToyOut] = useState('')
  /** The word the cat is reading out of the bookshelf, shown next to it. */
  const [bookWord, setBookWord] = useState('')
  /** The time the clock has just read out, digital form plus the English words. */
  const [clockText, setClockText] = useState('')
  /** null = follow the clock; true/false = the child flicked the lamp switch. */
  const [lampOff, setLampOff] = useState<boolean | null>(null)
  /** The candle stays lit until it is blown out, the way the lamp stays on. Not a three-second show. */
  const [pumpkinLit, setPumpkinLit] = useState(false)
  const [bathTool,setBathTool]=useState<'soap'|'sponge'|''>('')
  /** Which half of the cupboard is open. The wardrobe is the one the child sees on the way in. */
  const [cupboard, setCupboard] = useState<'closet' | 'fridge'>('closet')
  const [mixerOpen, setMixerOpen] = useState(false)
  const [chosenIngredients, setChosenIngredients] = useState<string[]>([])
  const [chosenExtras, setChosenExtras] = useState<string[]>([])
  const [readyShake, setReadyShake] = useState<{ fruits: string[]; extras: string[] } | null>(null)
  const [snack, setSnack] = useState('')
  /** True while the broom is sweeping the mess away; the mess itself is cleared when it finishes. */
  const [sweeping, setSweeping] = useState(false)
  const [snackShake, setSnackShake] = useState<{ fruits: string[]; extras: string[] } | null>(null)
  const [petting, setPetting] = useState(false)
  const [roomHour, setRoomHour] = useState(() => new Date().getHours())
  /** The wall clock shows the real time, so it needs the minutes too. */
  const [roomMinute, setRoomMinute] = useState(() => new Date().getMinutes())
  useEffect(() => { const timer=window.setInterval(()=>{const now=new Date();setRoomHour(now.getHours());setRoomMinute(now.getMinutes())},60000); return()=>window.clearInterval(timer) }, [])
  const petName = progress.petName || 'Mruczek'
  const coins = progress.coins || 0, fed = progress.fed ?? 65, energy = progress.energy ?? 70, cleanliness = progress.cleanliness ?? 70, fun = progress.fun ?? 70, owned = progress.ownedItems || []
  const foodCount = (key:string) => Number(progress[key as keyof Progress] || 0)
  const react = (text: string) => { setReaction(text); window.setTimeout(() => setReaction(''), 1700) }
  const meow = () => playMeow()
  const sound = (type: 'drink'|'eat'|'shop'|'dress') => {
    const notes = type === 'drink' ? [520, 640] : type === 'eat' ? [240, 300] : type === 'shop' ? [660, 880] : [520, 700]
    playTones(notes.map((frequency, index) => ({ frequency, start: index * .12, duration: .16, volume: .09, type: type === 'eat' ? 'triangle' : 'sine' })))
  }
  const purr = () => playTones(Array.from({ length: 10 }, (_, index) => ({ frequency: index % 2 ? 88 : 100, start: index * .1, duration: .12, type: 'sine' as OscillatorType, volume: .06 })))
  /** Long, slow purring for the sleep scene. */
  const sleepPurr = () => playTones(Array.from({ length: 16 }, (_, index) => ({ frequency: index % 2 ? 80 : 92, start: index * .15, duration: .17, type: 'sine' as OscillatorType, volume: .055 })))
  /** Bubbles: soft low blips at uneven spacing, like water in the tub. */
  const bubbles = () => playTones([0, .17, .31, .49, .62, .8, .96].map((start, index) => ({
    frequency: 240 + (index % 3) * 45,
    start,
    duration: .13,
    volume: .07,
    type: 'sine' as OscillatorType,
    glideTo: 420 + (index % 3) * 60,
  })))
  const petCat = () => { if (petting) return; setPetting(true); window.setTimeout(() => setPetting(false), 700); meow(); window.setTimeout(purr, 320); react('Mrrr… lubię głaskanie! 💛') }
  /**
   * Every action that touches the cat moves its decay clock forward, so the stamp is applied here
   * instead of in each handler. Reading the clock in fifteen separate places also tripped the purity
   * lint rule fifteen times over, which left no headroom under the commit hook's warning limit.
   */
  const stamped = (changes: Partial<Progress>) => ({ ...progress, ...changes, petUpdatedAt: Date.now() })
  const shownDecor = progress.shownDecor||[]
  // The row on the floor holds however many toys the child has bought, and its icons have to shrink to
  // fit them: past nine the last one used to slide out through the wall. The count goes to the CSS.
  const floorDecor = roomDecor.filter(item=>!WALL_DECOR.includes(item.id)&&!CUPBOARD_SHOWS.includes(item.id)&&owned.includes(item.id))
  const toggleDecor = (id:string) => { if(!owned.includes(id))return; const out=shownDecor.includes(id); onChange(stamped({shownDecor:out?shownDecor.filter(item=>item!==id):[...shownDecor,id]})); sound('dress'); react(out?'Odkładam do szafy.':'Ładnie tu teraz! ✨') }
  const feed = (kind: 'milk'|'treats'|'iceCream'|'cake'|'pizza'|'hotDog'|'kibble'|'tea') => { const item=foodItems.find(food=>food.key===kind)!,count=foodCount(kind); if(!count){react('Kup najpierw jedzenie!');return} const warms=('warms' in item?item.warms:0)||0; if(warms){ if(energy>=100){react('Mam mnóstwo siły!');return} setActivity('eating');setSnack(item.icon);window.setTimeout(()=>{setActivity('');setSnack('')},1500);onChange(stamped({[kind]:count-1,energy:Math.min(100,energy+warms)})); sound('drink'); setTimeout(purr,700); react(`Ciepła ${item.name} — od razu raźniej! ${item.icon}`); return } if(fed>=100){react('Mój brzuszek jest już pełny!');return} setActivity('eating');setSnack(item.icon);window.setTimeout(()=>{setActivity('');setSnack('')},1500);onChange(trackPoop(stamped({[kind]:count-1,fed:Math.min(100,fed+item.fill)}),{meals:1})); sound(kind==='milk'?'drink':'eat'); setTimeout(meow,kind==='milk'?420:350); setTimeout(purr,1000); react(`Mniam! ${item.name} było pyszne! ${item.icon}`) }
  const buyFood = (kind:'milk'|'treats'|'iceCream'|'cake'|'pizza'|'hotDog'|'kibble'|'tea',cost:number) => { if(coins<cost){react('Potrzebuję więcej monet!');return} onChange({...progress,coins:coins-cost,[kind]:foodCount(kind)+1}); sound('shop'); react('Kupione! Teraz przeciągnij to na mnie.') }
  const buyItem = (id:string,cost:number) => { if(coins<cost||owned.includes(id))return; onChange({...progress,coins:coins-cost,ownedItems:[...owned,id]}); sound('shop'); react('Nowy przedmiot jest już w szafie!') }
  const equippedIds = progress.equippedItems ?? (progress.equippedItem ? [progress.equippedItem] : [])
  /** Seasonal decorations wait in the cupboard; this puts one out into the room and takes it back. */
  const toggleWearable = (id:string) => { if(!owned.includes(id))return; const removing=equippedIds.includes(id), next=removing?equippedIds.filter(item=>item!==id):[...equippedIds.filter(item=>accessorySlot(item)!==accessorySlot(id)),id]; onChange(stamped({equippedItems:next,equippedItem:next[0]||''})); sound('dress'); setTimeout(meow,260); react(removing?'Odkładam do szafy.':'Jak wyglądam? ✨') }
  /*
   * Tapping the mess is the whole of cleaning it up; the cleanliness it cost comes back in the bath.
   * The tap starts the broom and the mess is only removed when the sweep ends - taking it away on the
   * click would leave the broom sweeping bare floor.
   */
  const cleanUpPoop = () => { if(sweeping)return; setSweeping(true); bubbles(); window.setTimeout(()=>{ onChange(stamped(cleanPoop(progress))); setSweeping(false); react('Uff, już czysto! 🧹') },800) }
  const activateRoomItem = (id:string) => { if(!owned.includes(id))return; if(id==='bed'){setActivity('sleep');onChange(stamped({energy:Math.min(100,energy+30)}));sound('dress');window.setTimeout(sleepPurr,500);react('Dobranoc… Zzz… 💤');window.setTimeout(()=>setActivity(''),3200);return} if(id==='bath'){setActivity('bath');onChange(stamped({cleanliness:Math.min(100,cleanliness+35)}));bubbles();window.setTimeout(purr,1400);react('Plusk, plusk! Jestem czyściutki! 🫧');window.setTimeout(()=>setActivity(''),3200);return} if(id==='ball'){setActivity('play');onChange(stamped({fun:Math.min(100,fun+25),energy:Math.max(0,energy-4)}));sound('shop');window.setTimeout(meow,300);window.setTimeout(purr,1400);react('Hop, hop! Łapię piłkę! 🎾');window.setTimeout(()=>setActivity(''),2400);return} if(id==='mixer'){setMixerOpen(true);setChosenIngredients([]);react('Wrzuć trzy składniki do miksera! 🥤');return} react('Pięknie tu teraz!') }
  const toggleIngredient = (id: string) => {
    if (activity === 'shake') return
    setChosenIngredients(previous =>
      previous.includes(id) ? previous.filter(item => item !== id) : previous.length >= SHAKE_SIZE ? previous : [...previous, id],
    )
  }
  /** Bought decorations that do something: the guitar plays, the toy box hands out a toy. */
  const strum = () =>
    playTones([392, 494, 587, 784].map((frequency, index) => ({ frequency, start: index * 0.07, duration: 0.55, volume: 0.045, type: 'sine' as OscillatorType })))
  const playGuitar = () => {
    if (activity === 'guitar') return
    setActivity('guitar')
    strum()
    window.setTimeout(strum, 700)
    window.setTimeout(purr, 1500)
    onChange(stamped({ fun: Math.min(100, fun + 8) }))
    react(`${petName} gra na gitarze! 🎵`)
    window.setTimeout(() => setActivity(''), 2600)
  }
  const TOYS = ['🧸', '🪀', '🎲', '🪁', '🧩', '🚂', '🪆']
  const pickToy = () => {
    const toy = TOYS[Math.floor(Math.random() * TOYS.length)]
    setToyOut(toy)
    sound('shop')
    window.setTimeout(meow, 350)
    onChange(stamped({ fun: Math.min(100, fun + 5) }))
    react(`Zabawka z kosza: ${toy}`)
    window.setTimeout(() => setToyOut(''), 2200)
  }
  /** Aquarium: bubbles rise, the water ripples and the cat stares at the fish. */
  const watchAquarium = () => {
    if (activity === 'aquarium') return
    setActivity('aquarium')
    bubbles()
    onChange(stamped({ fun: Math.min(100, fun + 6) }))
    window.setTimeout(purr, 900)
    react('Rybki! Patrz, jak pływają… 🐠')
    // Long enough for the last fish, which starts a second after the first one.
    window.setTimeout(() => setActivity(''), 4400)
  }
  /** Teddy bear: the cat hugs it and purrs into its fur. */
  const hugTeddy = () => {
    if (activity === 'teddy') return
    setActivity('teddy')
    window.setTimeout(meow, 200)
    window.setTimeout(purr, 800)
    onChange(stamped({ fun: Math.min(100, fun + 10) }))
    react(`${petName} przytula misia! 🧸`)
    window.setTimeout(() => setActivity(''), 2600)
  }
  /** Balloon: it floats up on a rising tone, then pops. */
  const flyBalloon = () => {
    if (activity === 'balloon') return
    setActivity('balloon')
    playTones([{ frequency: 320, start: 0, duration: .55, volume: .05, type: 'sine' as OscillatorType, glideTo: 880 }])
    window.setTimeout(() => playTones([{ frequency: 1100, start: 0, duration: .07, volume: .11, type: 'square' as OscillatorType }]), 620)
    window.setTimeout(meow, 780)
    onChange(stamped({ fun: Math.min(100, fun + 6) }))
    react('Balon leci do góry… pyk! 🎈')
    // Long enough for the slowest balloon (0.45s late, 2.9s long) to leave through the ceiling.
    window.setTimeout(() => setActivity(''), 3600)
  }
  /** Shake the branch: leaves come down across the whole room. Balloons upside down, near enough. */
  const dropLeaves = () => {
    if (activity === 'leaves') return
    setActivity('leaves')
    playTones([{ frequency: 900, start: 0, duration: .5, volume: .04, type: 'sine' as OscillatorType, glideTo: 380 }])
    window.setTimeout(purr, 900)
    onChange(stamped({ fun: Math.min(100, fun + 6) }))
    react('Szuuu… lecą liście! 🍂')
    window.setTimeout(() => setActivity(''), LEAF_SHOW_MS)
  }
  /** The candle: on until it is blown out. A show that ends by itself is not something you can light. */
  const lightPumpkin = () => {
    const next = !pumpkinLit
    setPumpkinLit(next)
    playTones([{ frequency: next ? 520 : 240, start: 0, duration: .3, volume: .05, type: 'sine' as OscillatorType }])
    onChange(stamped({ fun: Math.min(100, fun + (next ? 4 : 0)) }))
    react(next ? 'Świeczka się pali! 🎃' : 'Zdmuchuję świeczkę… 🎃')
  }
  /** The parasol opens and drips. Decoration, but it is the one thing the rain has to fall on. */
  const openParasol = () => {
    if (activity === 'parasol') return
    setActivity('parasol')
    playTones([{ frequency: 620, start: 0, duration: .18, volume: .06, type: 'triangle' as OscillatorType }])
    onChange(stamped({ fun: Math.min(100, fun + 4) }))
    react('Kap, kap — ale my pod parasolem! ☂️')
    window.setTimeout(() => setActivity(''), LEAF_SHOW_MS)
  }
  /** One tap on a squishy that is out: one squash (or pull), with its own sound, and the put-away timer starts over. */
  const pressSquishy = (id: string) => {
    const press = SQUISHY[id]?.press ?? SQUISHY['sq-donut'].press
    playTones(press(0))
    const says = SQUISHY[id]?.says
    if (says) squeakySay(says)
    setSquishyPress(count => count + 1)
    window.clearTimeout(squishyTimer.current)
    squishyTimer.current = window.setTimeout(() => { setActivity(''); setSquishy(''); setSquishyId('') }, SQUISHY_IDLE_MS)
  }
  /** A squishy from the cupboard is put in front of the cat and squeezed once; after that the child squeezes it by tapping it. */
  const squeeze = (id: string) => {
    if (!owned.includes(id)) return
    if (activity === 'squish' && squishyId === id) return pressSquishy(id)
    if (activity && activity !== 'squish') return
    setActivity('squish')
    setSquishy(itemIcon(id))
    setSquishyId(id)
    pressSquishy(id)
    window.setTimeout(purr, 900)
    onChange(stamped({ fun: Math.min(100, fun + 6) }))
    react(`Stukaj w gniotka, żeby go ścisnąć! ${itemIcon(id)}`)
  }
  /** The white cat, once won, can be swapped for Mruczek and back; the clothes fit both. */
  const chooseSkin = (skin: 'snow' | '') => { if (skin && !owned.includes(SNOW_CAT)) return; onChange({ ...progress, petSkin: skin || 'striped' }); sound('dress'); setTimeout(meow, 260); react(skin ? 'Nowe futerko! ✨' : 'To znowu ja, w paski!') }
  /** Bookshelf: the cat reads one of the child's own flashcards, and the voice says it in English. */
  const readBook = () => {
    if (activity === 'reading') return
    const card = pickRandomCards(cards, 1)[0]
    if (!card) { react('Najpierw dodaj kilka fiszek! 📚'); return }
    setActivity('reading')
    setBookWord(`${card.english} — ${card.polish}`)
    window.setTimeout(() => speak(card.english, voiceName), 450)
    onChange(stamped({ fun: Math.min(100, fun + 6) }))
    react(`${petName} czyta: „${card.english}"! 📚`)
    window.setTimeout(() => { setActivity(''); setBookWord('') }, 3400)
  }
  /** Food bowl: eat what is in it, otherwise say it is empty. */
  const useBowl = () => {
    if (foodCount('kibble') > 0) { feed('kibble'); return }
    react('Miska jest pusta — dosyp karmy z lodówki! 🍚')
  }
  /** Scratching post: claws out, a low rasping sound, and it costs a little energy. */
  const scratchPost = () => {
    if (activity === 'scratch') return
    setActivity('scratch')
    playTones([0, .15, .3, .45].map(start => ({ frequency: 160, start, duration: .11, volume: .05, type: 'sawtooth' as OscillatorType, glideTo: 90 })))
    window.setTimeout(meow, 520)
    onChange(stamped({ fun: Math.min(100, fun + 8), energy: Math.max(0, energy - 3) }))
    react('Ciach, ciach! Ostrzę pazurki! 🪵')
    window.setTimeout(() => setActivity(''), 2400)
  }
  /** The lamp switch overrides the clock, so the room can be dark in the afternoon too. */
  const clockSaysNight = roomHour < 7 || roomHour >= 19
  const toggleLamp = () => {
    const next = !(lampOff ?? clockSaysNight)
    setLampOff(next)
    playTones([{ frequency: next ? 420 : 700, start: 0, duration: .1, volume: .07, type: 'sine' as OscillatorType }])
    react(next ? 'Gaszę światło… 🌙' : 'Zapalam lampkę! 💡')
  }
  /** The clock reads the real time in the school phrasing, with the digital form beside it. */
  const readClock = () => {
    if (activity === 'clock') return
    const { spoken, digital } = englishTime(new Date())
    setActivity('clock')
    setClockText(`${digital} · ${spoken}`)
    playTones([0, .5].map(start => ({ frequency: 880, start, duration: .18, volume: .06, type: 'sine' as OscillatorType })))
    window.setTimeout(() => speak(spoken, voiceName), 400)
    onChange(stamped({ fun: Math.min(100, fun + 4) }))
    react(`${petName} czyta godzinę! 🕰️`)
    window.setTimeout(() => { setActivity(''); setClockText('') }, 4600)
  }
  /**
   * Wall, floor and rug: bought in the shop like everything else, then a click puts them down or takes
   * them up. All three live in the closet as well, so the child never has to scroll to the shop.
   */
  const surfaceField = { wall: 'wallpaper', floor: 'floor', rug: 'rug' } as const
  // A row of bare colour swatches says nothing about what it changes, so the closet groups them by kind.
  const surfaceGroups = [
    { kind: 'wall', label: 'TAPETY' },
    { kind: 'floor', label: 'PODŁOGI' },
    { kind: 'rug', label: 'DYWANIKI' },
  ] as const
  const surfaceOf = (kind: SurfaceKind) => progress[surfaceField[kind]] || ''
  const wallpaper = surfaceOf('wall')
  const floor = surfaceOf('floor')
  const rug = surfaceOf('rug')
  const chooseSurface = (id: string, kind: SurfaceKind) => {
    if (!owned.includes(id)) return
    const removing = surfaceOf(kind) === id
    onChange(stamped({ [surfaceField[kind]]: removing ? '' : id }))
    sound('dress')
    react(removing ? 'Zdejmuję to.' : 'Ładnie tu teraz! ✨')
  }
  /** Both hands follow the real time, so the child can match the face with what the voice says. */
  const clockHands = { hour: ((roomHour % 12) + roomMinute / 60) * 30, minute: roomMinute * 6 }

  const toggleExtra = (id: string) => {
    setChosenExtras(previous =>
      previous.includes(id) ? previous.filter(item => item !== id) : previous.length >= EXTRAS_LIMIT ? previous : [...previous, id],
    )
  }
  /** Blending only produces the drink; the child still has to carry it to the cat. */
  const blendShake = () => {
    if (chosenIngredients.length !== SHAKE_SIZE || activity === 'shake') return
    if (coins < SHAKE_COST) { react(`Miksowanie kosztuje ${SHAKE_COST} ⭐ — brakuje monet!`); return }
    onChange({ ...progress, coins: coins - SHAKE_COST })
    setActivity('shake')
    sound('shop')
    window.setTimeout(() => {
      setActivity('')
      setReadyShake({ fruits: chosenIngredients, extras: chosenExtras })
      react(`Szejk gotowy! Przeciągnij go na ${petName} 🥤`)
    }, 1700)
  }
  const drinkShake = () => {
    if (!readyShake) return
    const names = readyShake.fruits.map(id => shakeIngredients.find(item => item.id === id)!.name.toLowerCase())
    setActivity('eating')
    setSnackShake(readyShake)
    window.setTimeout(() => { setActivity(''); setSnackShake(null) }, 1500)
    // Halved with the rest of the food, or the shake becomes the quickest way to fill the meter.
    onChange(stamped({ fun: Math.min(100, fun + 20), fed: Math.min(100, fed + 6) }))
    sound('drink')
    window.setTimeout(meow, 420)
    window.setTimeout(purr, 1000)
    react(`Mniam! Szejk z ${names.join(', ')}! 🥤`)
    setReadyShake(null)
    setMixerOpen(false)
    setChosenIngredients([])
    setChosenExtras([])
  }
  const applyBathTool=(tool:'soap'|'sponge')=>{setBathTool(tool);react(tool==='soap'?'Wlewamy pachnący płyn! 🫧':'Szorujemy miękką gąbką! 🧽');onChange(stamped({cleanliness:Math.min(100,cleanliness+5)}));window.setTimeout(()=>setBathTool(''),1100)}
  /** Every decoration that does something, in one place: the room, drag-and-drop and the shop button all read it. */
  const decorAction: Record<string, { run: () => void; hint: string }> = {
    guitar: { run: playGuitar, hint: 'Kliknij, żeby kot zagrał' },
    toybox: { run: pickToy, hint: 'Kliknij, żeby wyjąć zabawkę' },
    aquarium: { run: watchAquarium, hint: 'Kliknij, żeby popatrzeć na rybki' },
    teddy: { run: hugTeddy, hint: 'Kliknij, żeby kot przytulił misia' },
    balloons: { run: flyBalloon, hint: 'Kliknij, żeby puścić balon' },
    bookshelf: { run: readBook, hint: 'Kliknij, żeby kot poczytał słówko' },
    bowl: { run: useBowl, hint: 'Kliknij, żeby kot zjadł z miski' },
    scratcher: { run: scratchPost, hint: 'Kliknij, żeby kot poostrzył pazurki' },
    lamp: { run: toggleLamp, hint: 'Kliknij, żeby zgasić albo zapalić światło' },
    clock: { run: readClock, hint: 'Kliknij, żeby usłyszeć godzinę po angielsku' },
    yarn: { run: () => { setToyOut('🧶'); window.setTimeout(() => setToyOut(''), 2200); react('Mrrr! Kłębek się rozwija! 🧶'); purr(); onChange(stamped({ fun: Math.min(100, fun + 6) })) }, hint: 'Kliknij, żeby kot pobawił się włóczką' },
    mouse: { run: () => { setToyOut('🐭'); window.setTimeout(() => setToyOut(''), 2200); react('Cyk! Złapany! 🐭'); playMeow(); onChange(stamped({ fun: Math.min(100, fun + 8) })) }, hint: 'Kliknij, żeby kot zapolował na myszkę' },
    pumpkin: { run: lightPumpkin, hint: 'Kliknij, żeby zapalić świeczkę w dyni' },
    parasol: { run: openParasol, hint: 'Kliknij, żeby otworzyć parasolkę' },
    leafshake: { run: dropLeaves, hint: 'Kliknij, żeby strząsnąć liście' },
    rain: { run: () => react('Kap, kap po szybie… 🌧️'), hint: 'Deszcz pada za oknem' },
  }
  const isSurface = (kind?: string): kind is SurfaceKind => kind === 'wall' || kind === 'floor' || kind === 'rug'
  const activateItem = (id:string) => { const kind=petItems.find(item=>item.id===id)?.kind; if(isSurface(kind))return chooseSurface(id,kind); if(kind==='squishy')return squeeze(id); if(kind!=='room')return toggleWearable(id); const action=decorAction[id]; if(action)return action.run(); activateRoomItem(id) }
  /** Surfaces already in use say so, so the shop and the closet never disagree. */
  const surfaceInUse = (item: (typeof petItems)[number]) => isSurface(item.kind) && surfaceOf(item.kind) === item.id
  const inUseLabel = { wall: 'Na ścianie', floor: 'Na podłodze', rug: 'Rozłożony' } as const
  const shopLabel = (item: (typeof petItems)[number]) =>
    !owned.includes(item.id)
      ? `${item.cost} ⭐`
      : item.kind === 'wear' || item.kind === 'squishy'
        ? 'W szafie'
        : isSurface(item.kind)
          ? (surfaceInUse(item) ? inUseLabel[item.kind] : 'W szafie')
          : 'W pokoju'
  const shopAction = (item: (typeof petItems)[number]) =>
    !owned.includes(item.id) ? 'Kup' : item.kind === 'wear' ? 'Załóż' : item.kind === 'squishy' ? 'Ściśnij' : isSurface(item.kind) ? (surfaceInUse(item) ? 'Zdejmij' : 'Ustaw') : 'Użyj'
  /** Everything the child owns that repaints the room, in shop order. */
  const ownedSurfaces = petItems.filter(item => isSurface(item.kind) && owned.includes(item.id))
  const drop = (id:string) => { setDragging(''); if(id==='shake'){drinkShake();return} if(foodItems.some(item=>item.id===id))feed(id as 'milk'|'treats'|'iceCream'|'cake'|'pizza'|'hotDog'|'kibble'); else activateItem(id) }
  const dragIcon = (id: string) => (id === 'shake' ? '🥤' : foodItems.find(item => item.id === id)?.icon || petItems.find(item => item.id === id)?.icon || '🎁')
  const drag = useDragOntoPet(dragIcon, drop, setDragging)
  const equipped = petItems.filter(item=>equippedIds.includes(item.id)&&item.kind==='wear')
  const roomIsNight = activity==='sleep'||(lampOff??clockSaysNight)
  return <div className={`pet-world ${activity?`pet-world-${activity}`:''} ${progress.petSkin==='snow'?'pet-skin-snow':''} ${bathTool?`bath-tool-${bathTool}`:''} ${roomIsNight?'pet-time-night':'pet-time-day'}`}>
    <div className="pet-vitals" aria-label={`Stan: ${petName}`}><div className="care-meter hunger-meter"><span>🍽️ Sytość</span><i><b style={{width:`${fed}%`}}/></i><small>{Math.round(fed)}%</small></div><div className="care-meter energy-meter"><span>⚡ Energia</span><i><b style={{width:`${energy}%`}}/></i><small>{Math.round(energy)}%</small></div><div className="care-meter clean-meter"><span>🫧 Czystość</span><i><b style={{width:`${cleanliness}%`}}/></i><small>{Math.round(cleanliness)}%</small></div><div className="care-meter fun-meter"><span>🎾 Zabawa</span><i><b style={{width:`${fun}%`}}/></i><small>{Math.round(fun)}%</small></div></div>
    <div className="pet-care-stations">{owned.includes('bed')&&<button className="room-bed" onClick={()=>activateRoomItem('bed')}><span>🛏️</span><b>Łóżko</b><small>Połóż {petName} spać</small></button>}{owned.includes('bath')&&<button className="room-bath" onClick={()=>activateRoomItem('bath')}><span>🛁</span><b>Łazienka</b><small>Wykąp {petName}</small></button>}{owned.includes('ball')&&<button className="room-play" onClick={()=>activateRoomItem('ball')}><span>🎾</span><b>Piłka</b><small>Pobaw się z {petName}</small></button>}{owned.includes('mixer')&&<button className="room-mixer" data-testid="mixer-button" onClick={()=>activateRoomItem('mixer')}><span>🥤</span><b>Mikser</b><small>Zrób szejk dla {petName}</small></button>}{mixerOpen&&<div className="shake-bar" data-testid="mixer-panel">{readyShake
      ? <><b>Szejk gotowy — przeciągnij go na {petName}</b><div className="ready-shake" data-testid="ready-shake" title="Przeciągnij na Mruczka" {...drag('shake')} onClick={drinkShake}><ShakeCup fruits={readyShake.fruits} extras={readyShake.extras}/><small>przeciągnij albo kliknij</small></div></>
      : <><b>Wrzuć trzy składniki</b><div className="shake-choices">{shakeIngredients.map(item=><button key={item.id} data-testid={`shake-${item.id}`} className={chosenIngredients.includes(item.id)?'chosen':''} onClick={()=>toggleIngredient(item.id)}>{item.id==='raspberry'?<span className="drawn-raspberry"/>:<span>{item.icon}</span>}<small>{item.name}</small></button>)}</div><b className="extras-label">Ozdoby (do {EXTRAS_LIMIT})</b><div className="shake-choices shake-extras">{shakeExtras.map(item=><button key={item.id} data-testid={`extra-${item.id}`} className={chosenExtras.includes(item.id)?'chosen':''} onClick={()=>toggleExtra(item.id)}>{item.id==='straw'?<span className="drawn-straw"/>:<span>{item.icon}</span>}<small>{item.name}</small></button>)}</div><div className="mixer-jar" data-testid="mixer-jar">{chosenIngredients.map(id=>{const item=shakeIngredients.find(entry=>entry.id===id)!;return item.id==='raspberry'?<i key={id}><span className="drawn-raspberry"/></i>:<i key={id}>{item.icon}</i>})}</div><button className="blend-button" disabled={chosenIngredients.length!==SHAKE_SIZE||activity==='shake'} onClick={blendShake}>{activity==='shake'?'Miksuję…':`Miksuj za ${SHAKE_COST} ⭐ (${chosenIngredients.length}/${SHAKE_SIZE})`}</button></>}</div>}{activity==='bath'&&<div className="bath-tools"><button onClick={()=>applyBathTool('soap')}>🧴 Płyn</button><button onClick={()=>applyBathTool('sponge')}>🧽 Gąbka</button></div>}</div>
    <section data-testid="pet-room" className={`pet-room-v2 ${wallpaper} ${floor} ${rug} ${dragging?'accepting-drop':''}`}><div className="room-window"><svg className="room-view" viewBox="0 0 130 100" preserveAspectRatio="none" aria-hidden="true"><rect width="130" height="100" fill="#cfd9e2"/><path d="M-4 66q30-16 62-8t76-10v54H-4z" fill="#c9a24e"/><path d="M-4 78q34-10 68-2t70-6v34H-4z" fill="#a8703c"/><rect x="28" y="44" width="6" height="30" rx="2" fill="#7a5433"/><path d="M31 30c-13 0-22 8-22 16s9 12 22 12 22-4 22-12-9-16-22-16z" fill="#d1552c"/><path d="M31 24c-9 0-15 6-15 11s6 8 15 8 15-3 15-8-6-11-15-11z" fill="#e8843c"/><rect x="98" y="52" width="5" height="24" rx="2" fill="#7a5433"/><path d="M100.5 40c-10 0-17 6-17 12s7 9 17 9 17-3 17-9-7-12-17-12z" fill="#c9954f"/><g fill="#c96a2a"><ellipse cx="58" cy="88" rx="5" ry="2.4" transform="rotate(-18 58 88)"/><ellipse cx="76" cy="93" rx="4" ry="2" transform="rotate(22 76 93)"/><ellipse cx="44" cy="95" rx="4.4" ry="2.2" transform="rotate(-8 44 95)"/></g></svg>☀️{owned.includes('rain')&&shownDecor.includes('rain')&&<span className="room-rain" data-testid="room-rain"><i/><i/><i/><i/><i/><i/></span>}</div><aside className="room-cupboard"><div className="cupboard-tabs" role="tablist" aria-label="Szafa i lodówka"><button type="button" role="tab" data-testid="tab-closet" aria-selected={cupboard==='closet'} aria-controls="cupboard-closet" className={cupboard==='closet'?'active':''} onClick={()=>setCupboard('closet')}>SZAFA</button><button type="button" role="tab" data-testid="tab-fridge" aria-selected={cupboard==='fridge'} aria-controls="cupboard-fridge" className={cupboard==='fridge'?'active':''} onClick={()=>setCupboard('fridge')}>LODÓWKA</button></div><div id="cupboard-closet" role="tabpanel" data-testid="closet" className="cupboard-panel cupboard-closet" hidden={cupboard!=='closet'}>{ownedSurfaces.length>0&&<section className="closet-surfaces" data-testid="closet-surfaces"><b>WYSTRÓJ POKOJU</b>{surfaceGroups.map(group=>{const items=ownedSurfaces.filter(item=>item.kind===group.kind);return items.length===0?null:<div className="surface-group" key={group.kind}><i>{group.label}</i>{items.map(item=><button key={item.id} type="button" data-testid={`surface-${item.id}`} className={`swatch ${item.id} ${surfaceInUse(item)?'active':''}`} title={item.name} aria-label={item.name} onClick={()=>isSurface(item.kind)&&chooseSurface(item.id,item.kind)}/>)}</div>})}</section>}{petItems.filter(item=>[...CUPBOARD_PLACED,...CUPBOARD_SHOWS].includes(item.id)&&owned.includes(item.id)).length>0&&<section className="closet-decor" data-testid="closet-decor"><b>JESIENNE</b><div className="closet-rail">{petItems.filter(item=>[...CUPBOARD_PLACED,...CUPBOARD_SHOWS].includes(item.id)&&owned.includes(item.id)).map(item=>{const placed=CUPBOARD_PLACED.includes(item.id); const action=decorAction[item.id];return <button key={item.id} type="button" data-testid={`closet-${item.id}`} className={(placed?shownDecor.includes(item.id):activity===item.id)?"active":""} aria-label={item.name} title={placed?(shownDecor.includes(item.id)?`${item.name} — schowaj do szafy`:`${item.name} — postaw w pokoju`):(action?action.hint:item.name)} onClick={()=>placed?toggleDecor(item.id):action?.run()}>{item.icon}</button>})}</div></section>}{owned.includes(SNOW_CAT)&&<section className="closet-decor closet-skins" data-testid="closet-skins"><b>KOTY</b><div className="closet-rail"><button type="button" data-testid="skin-striped" className={progress.petSkin!=='snow'?'active':''} aria-label="Kot w paski" title="Kot w paski" onClick={()=>chooseSkin('')}><img src="/assets/cat.png" alt=""/></button><button type="button" data-testid="skin-snow" className={progress.petSkin==='snow'?'active':''} aria-label="Biały kot" title="Biały kot" onClick={()=>chooseSkin('snow')}><img src="/assets/cat-snow.png" alt=""/></button></div></section>}{petItems.some(item=>item.kind==='squishy'&&owned.includes(item.id))&&<section className="closet-decor" data-testid="closet-squishies"><b>GNIOTKI</b><div className="closet-rail">{petItems.filter(item=>item.kind==='squishy'&&owned.includes(item.id)).map(item=><button key={item.id} type="button" data-testid={`closet-${item.id}`} className={activity==='squish'&&squishy===item.icon?'active':''} aria-label={item.name} title={`${item.name} — kliknij, żeby ścisnąć`} onClick={()=>squeeze(item.id)}><SquishyPicture id={item.id} icon={item.icon}/></button>)}</div></section>}<div className="closet-rail">{petItems.filter(item=>owned.includes(item.id)&&item.kind==='wear').length===0?<small>Jeszcze pusta</small>:petItems.filter(item=>owned.includes(item.id)&&item.kind==='wear').map(item=><button data-testid={`closet-${item.id}`} className={equippedIds.includes(item.id)?'active':''} {...drag(item.id)} onClick={()=>toggleWearable(item.id)} title={item.name} key={item.id}><ItemPicture id={item.id}/></button>)}</div></div><div id="cupboard-fridge" role="tabpanel" data-testid="fridge" className="cupboard-panel cupboard-fridge" hidden={cupboard!=='fridge'}><div className="fridge-door">{foodItems.map(item=><div className="fridge-food" key={item.id}><button data-testid={`fridge-${item.id}`} {...drag(item.id)} disabled={!foodCount(item.key)} onClick={()=>feed(item.key)} aria-label={`Daj: ${item.name}`}><span>{item.icon}</span><b>{foodCount(item.key)}</b><small>{item.name}</small></button><button className="fridge-buy" disabled={coins<item.cost} onClick={()=>buyFood(item.key,item.cost)} aria-label={`Kup: ${item.name}`}>+ {item.cost} ⭐</button></div>)}</div></div></aside>{owned.includes('plant')&&<div className="room-plant">🪴</div>}{owned.includes('pumpkin')&&shownDecor.includes('pumpkin')&&<button type="button" className={`room-pumpkin${pumpkinLit?' pumpkin-lit':''}`} data-testid="decor-pumpkin" title={decorAction.pumpkin.hint} onClick={decorAction.pumpkin.run}>🎃</button>}{(owned.includes('rug')||!!rug)&&<div className="room-rug"/>}{!!progress.poopAt&&<><button type="button" className={`room-poop${sweeping?' room-poop-sweeping':''}`} data-testid="room-poop" title="Posprzątaj kupkę" aria-label="Posprzątaj kupkę" onClick={cleanUpPoop}>💩</button>{sweeping&&<span className="room-sweep" data-testid="room-sweep" aria-hidden="true">🧹</span>}</>}{owned.includes('scratcher')&&<button type="button" className="room-scratcher room-fixture-button" data-testid="decor-scratcher" title={decorAction.scratcher.hint} onClick={scratchPost}><i/><b/></button>}{owned.includes('lamp')&&<button type="button" className="room-lamp room-fixture-button" data-testid="decor-lamp" title={decorAction.lamp.hint} onClick={toggleLamp}><i/><b/></button>}{owned.includes('picture')&&<div className="room-picture"><i/></div>}{owned.includes('clock')&&<button type="button" className="room-clock" data-testid="decor-clock" title={decorAction.clock.hint} aria-label="Zegar — kliknij, żeby usłyszeć godzinę" onClick={readClock}><i style={{transform:`rotate(${clockHands.hour}deg)`}}/><b style={{transform:`rotate(${clockHands.minute}deg)`}}/></button>}{owned.some(id=>roomDecor.some(item=>item.id===id))&&<>{roomDecor.filter(item=>WALL_DECOR.includes(item.id)&&owned.includes(item.id)).map(item=>{const action=decorAction[item.id]; return action?<button key={item.id} type="button" className={`room-decor room-decor-wall decor-clickable decor-${item.id}`} data-testid={`decor-${item.id}`} title={action.hint} onClick={action.run}>{item.icon}</button>:<span key={item.id} className={`room-decor room-decor-wall decor-${item.id}`} data-testid={`decor-${item.id}`} title={item.name}>{item.icon}</span>})}<div className="room-decor-row" style={{'--decor-count':floorDecor.length} as CSSProperties}>{floorDecor.map(item=>{const action=decorAction[item.id]; return <button key={item.id} type="button" className={`room-decor decor-${item.id} ${action?'decor-clickable':''}`} data-testid={`decor-${item.id}`} title={action?action.hint:item.name} onClick={action?.run}>{item.id==='bowl'&&foodCount('kibble')>0?'🍲':item.icon}</button>})}</div></>}{activity==='parasol'&&<div className="parasol-show" data-testid="parasol-show"><svg viewBox="0 0 100 124" aria-hidden="true"><path d="M50 118V50" stroke="#8d5f34" strokeWidth="5" strokeLinecap="round"/><path d="M50 118q0 10-9 10t-8-7" stroke="#8d5f34" strokeWidth="5" fill="none" strokeLinecap="round"/><g className="parasol-canopy"><path d="M4 50Q8 8 50 8t46 42q-14-10-23 0-9-10-23 0-14-10-23 0-9-10-23 0z" fill="#7263d7" stroke="#5b4dc0" strokeWidth="3" strokeLinejoin="round"/><path d="M27 50q9-10 23 0V8Q31 12 27 50z" fill="#8a7ce4"/><path d="M73 50q-9-10-23 0V8q19 4 23 42z" fill="#8a7ce4"/></g><circle cx="50" cy="6" r="4.5" fill="#f7ce5b" stroke="#d29a20" strokeWidth="2"/><g fill="#6aa8dc"><rect className="hit-drop" x="26" y="16" width="4" height="10" rx="2"/><rect className="hit-drop hit-b" x="48" y="4" width="4" height="10" rx="2"/><rect className="hit-drop hit-c" x="70" y="16" width="4" height="10" rx="2"/><rect className="run-drop" x="3" y="50" width="4" height="9" rx="2" fill="#8ec4ea"/><rect className="run-drop run-b" x="93" y="50" width="4" height="9" rx="2" fill="#8ec4ea"/></g></svg></div>}{activity==='leaves'&&<div className="leaf-show" data-testid="leaf-show">{[0,1,2,3,4,5].map(index=><span className={`leaf-lane-${index+1}`} key={index}>{index%2?"🍂":"🍁"}</span>)}</div>}{activity==='balloon'&&<div className="balloon-show" data-testid="balloon-show">{[0,1,2,3,4].map(index=><span className={`balloon-lane-${index+1}`} key={index}/>)}</div>}{activity==='aquarium'&&<div className="fish-show" data-testid="fish-show">{['🐠','🐟','🐡','🐠'].map((fish,index)=><span className={`fish-lane-${index+1}`} key={index}>{fish}</span>)}</div>}<div className={`pet-stage pet-v2 ${reaction?'pet-happy':''} ${petting?'pet-petting':''}`} >{reaction&&<div className="pet-reaction">{reaction}</div>}{activity==='sleep'&&<div className="sleep-bed-back"/>}<div className="pet-visual" onClick={petCat} title="Pogłaszcz Mruczka"><img src={catPicture(progress)} alt="Mruczek"/>{progress.petSkin==='snow'&&activity!=='sleep'&&<div className="pet-costume pet-face"><SnowCatFace/></div>}{squishy&&<button type="button" key={squishyPress} className={`squishy-show${SQUISHY[squishyId]?.stretch?' squishy-stretch':''}${SQUISHY[squishyId]?.rainbow?' squishy-rainbow':''}`} data-testid="squishy-show" aria-label="Ściśnij gniotka" onClick={event=>{event.stopPropagation();pressSquishy(squishyId)}}><SquishyPicture id={squishyId} icon={squishy}/></button>}{snack&&<span className="pet-snack">{snack}</span>}{toyOut&&<span className="toy-out" data-testid="toy-out">{toyOut}</span>}{snackShake&&<span className="pet-snack pet-snack-shake" data-testid="snack-shake"><ShakeCup fruits={snackShake.fruits} extras={snackShake.extras}/></span>}{petting&&<span className="pet-paw"/>}{activity==='play'&&<span className="play-ball"/>}{activity==='sleep'&&<span className="sleep-eyes"><i/><i/></span>}{equipped.map(item=><div className="pet-costume" key={item.id}><FittedPetAccessory id={item.id}/></div>)}</div><div className={`pet-name${dragging?'':' pet-name-hidden'}`}>{dragging?'Upuść przedmiot tutaj':petName}</div></div>{bookWord&&<span className="book-word" data-testid="book-word">{bookWord}</span>}{clockText&&<span className="book-word clock-word" data-testid="clock-word">{clockText}</span>}<div className="pet-status"><span>Sytość</span><div><i style={{width:`${fed}%`}}/></div><b>{fed}%</b></div><div className="coin-purse">⭐ {coins}</div></section>
    <p className="drag-hint">Chwyć przedmiot za duży obrazek i przeciągnij go na {petName} — albo po prostu kliknij.</p>
    <section className="wood-shop"><div className="shop-sign">SKLEPIK Z DODATKAMI</div><div className="shop-season" data-testid="shop-season"><b>JESIENNE NOWOŚCI</b><div className="shelf-row">{petItems.filter(item=>SEASON_SHOP.includes(item.id)).map(item=><article data-testid={`shop-${item.id}`} key={item.id}><button className="product-picture" aria-label={item.name} onClick={()=>owned.includes(item.id)?activateItem(item.id):buyItem(item.id,item.cost)}>{isSurface(item.kind)?<span className={`swatch ${item.id}`}/>:<CardPicture emoji={item.icon}/>}</button><b>{item.name}</b><span>{shopLabel(item)}</span><button disabled={!owned.includes(item.id)&&coins<item.cost} onClick={()=>owned.includes(item.id)?activateItem(item.id):buyItem(item.id,item.cost)}>{shopAction(item)}</button></article>)}</div></div><div className="shop-season shop-squishies" data-testid="shop-squishies"><b>GNIOTKI</b><div className="shelf-row">{petItems.filter(item=>item.kind==='squishy').map(item=><article data-testid={`shop-${item.id}`} key={item.id}><button className="product-picture" aria-label={item.name} onClick={()=>owned.includes(item.id)?activateItem(item.id):buyItem(item.id,item.cost)}><SquishyPicture id={item.id} icon={item.icon}/></button><b>{item.name}</b><span>{shopLabel(item)}</span><button disabled={!owned.includes(item.id)&&coins<item.cost} onClick={()=>owned.includes(item.id)?activateItem(item.id):buyItem(item.id,item.cost)}>{shopAction(item)}</button></article>)}</div></div><div className="shelf-row">{petItems.filter(item=>!TRAIL_ITEMS.includes(item.id)&&!SEASON_SHOP.includes(item.id)&&item.kind!=='squishy').map(item=><article data-testid={`shop-${item.id}`} key={item.id}><button className="product-picture" aria-label={item.name} onClick={()=>owned.includes(item.id)?activateItem(item.id):buyItem(item.id,item.cost)}>{isSurface(item.kind)?<span className={`swatch ${item.id}`}/>:<CardPicture emoji={item.icon}/>}</button><b>{item.name}</b><span>{shopLabel(item)}</span><button disabled={!owned.includes(item.id)&&coins<item.cost} onClick={()=>owned.includes(item.id)?activateItem(item.id):buyItem(item.id,item.cost)}>{shopAction(item)}</button></article>)}</div></section>
    <div className="section-title"><h2>Album osiągnięć</h2></div><section className="sticker-album">{rewards.map(item=>{const unlocked=item.value(progress)>=item.need;return <article className={unlocked?'unlocked':'locked-sticker'} key={item.name}><div>{unlocked?item.sticker:'❔'}</div><h3>{item.name}</h3><p>{unlocked?'Zdobyta!':`${Math.min(item.value(progress),item.need)}/${item.need}`}</p></article>})}</section>
  </div>
}

function MruAssistant({ view, due, progress, onAction }: { view: View; due: number; progress: Progress; onAction: (view: View) => void }) {
  /*
   * Closed to start with. The cat sits fixed in the bottom corner, so on a tablet its bubble covered the
   * answer box in the typing game and the buttons of whatever dialog was open. It talks when asked.
   */
  const [open, setOpen] = useState(false)
  const messages: Record<View, { text: string; action?: string; target?: View }> = {
    home: due ? { text: `Hej! Czeka na nas ${due} słówek. Zrobimy krótką powtórkę?`, action: 'Zaczynamy', target: 'learn' } : { text: 'Wszystko powtórzone! Może zdobędziemy naklejkę w grze?', action: 'Zagrajmy', target: 'games' },
    cards: { text: 'Tutaj mieszkają wszystkie Twoje słówka. Kliknij głośnik, żeby je usłyszeć.' },
    learn: { text: 'Nie szkodzi, jeśli nie pamiętasz. Każda próba wzmacnia pamięć!' },
    games: { text: 'Próbuj do skutku — pomyłki też pomagają się uczyć.' },
    trail: { text: 'Ucz się paczki, jak lubisz — powtórką albo grami. Test poczeka, a podchodzić możesz ile chcesz.' },
    rewards: { text: `Masz już ${rewards.filter(item => item.value(progress) >= item.need).length} naklejek. Mrrau, dobra robota!` },
    settings: { text: 'Wybierz głos, który najlepiej rozumiesz, i odsłuchaj próbkę.' },
    german: { text: 'Viel Glück! Powodzenia na sprawdzianie!' },
  }
  const message = messages[view]
  return <aside className={`mru-assistant ${open ? 'open' : ''}`}>
    {open && <div className="mru-bubble"><button className="mru-close" onClick={() => setOpen(false)} aria-label="Zamknij">×</button><b>Mruczek</b><p>{message.text}</p>{message.target && <button className="mru-action" onClick={() => onAction(message.target!)}>{message.action} →</button>}</div>}
    <button className="mru-cat-image" onClick={() => setOpen(!open)} aria-label="Otwórz asystenta Mruczka"><span className="assistant-visual"><img src={catPicture(progress)} alt=""/>{progress.petSkin === 'snow' && <div className="pet-costume pet-face"><SnowCatFace/></div>}</span></button>
  </aside>
}

function OptimizedAddCard({ cards, editing, onClose, onAdd }: { cards: Card[]; editing?: Card | null; onClose: () => void; onAdd: (card: Card) => Promise<void> }) {
  const [polish, setPolish] = useState(editing?.polish ?? '')
  const [english, setEnglish] = useState(editing?.english ?? '')
  const [category, setCategory] = useState(editing?.category ?? 'Zwierzęta')
  const [emoji, setEmoji] = useState(editing?.emoji ?? '🐶')
  const [image, setImage] = useState(editing?.image ?? '')
  /*
   * Empty for a new card. It used to carry the last set forward, which made adding a whole set quick and
   * every single card after that a card quietly filed under a set it did not belong to. The list of sets
   * already used sits on the field, so putting one back is one tap.
   */
  const [studySet, setStudySet] = useState(() => editing?.studySet ?? '')
  /**
   * Every set the child has named so far, taken off the cards rather than kept in a list of its own:
   * a set exists exactly as long as a card belongs to it. The field stays a text box, so a brand new
   * set is still just typed in - the list only saves retyping one that already exists, and a typo
   * there used to silently start a second set with almost the same name.
   */
  const knownSets = useMemo(() => [...new Set(cards.map(card => card.studySet).filter((set): set is string => Boolean(set)))].sort((a, b) => a.localeCompare(b, 'pl')), [cards])
  const [processing, setProcessing] = useState(false)
  const [emojiChosenManually, setEmojiChosenManually] = useState(false)
  const changePolish = (value: string) => {
    setPolish(value)
    if (!emojiChosenManually && !image) setEmoji(emojiForPolishWord(value) || NO_PICTURE)
    const match = findWord(value)
    setEnglish(match?.english || '')
    if (match) setCategory(match.category)
    else setCategory('Inne')
  }
  const knownWord = findWord(polish)
  const suggestion = !knownWord ? closestPolishWord(polish) : undefined
  // The dictionary hint is only a suggestion — a custom translation ("marker" over "felt-tip pen") must still save.
  const translationDiffers = Boolean(knownWord) && english.trim().toLowerCase() !== knownWord!.english
  const normalizeWord = (value:string) => value.trim().toLocaleLowerCase('pl-PL')
  const duplicate = cards.find(card => card.id !== editing?.id && (normalizeWord(card.polish) === normalizeWord(polish) || (english.trim() && normalizeWord(card.english) === normalizeWord(english))))
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); if(duplicate)return; setProcessing(true)
    const now = new Date().toISOString()
    const cleanSet=studySet.trim()
    // Editing keeps the learning history: level, due date and answer counters stay as they were.
    await onAdd({ ...editing, id: editing?.id ?? newCardId(), polish: polish.trim(), english: english.trim().toLowerCase(), category: category.trim() || 'Inne', studySet:cleanSet||undefined, emoji, image: image || undefined, level: editing?.level ?? 0, dueAt: editing?.dueAt ?? now, correct: editing?.correct ?? 0, wrong: editing?.wrong ?? 0, createdAt: editing?.createdAt ?? now })
  }
  const chooseFile = async (file?: File) => {
    if (!file) return
    setProcessing(true)
    try { setImage(await optimizeImage(file)); setEmoji('') }
    finally { setProcessing(false) }
  }
  return <div className="modal-backdrop" onMouseDown={onClose}><form className="modal" onSubmit={submit} onMouseDown={e => e.stopPropagation()}>
    <button type="button" className="close" onClick={onClose}><X/></button>
    <span className="eyebrow">{editing ? 'EDYCJA FISZKI' : 'NOWA FISZKA'}</span><h2>{editing ? 'Popraw słówko' : 'Dodaj nowe słówko'}</h2><p>Zdjęcie zostanie automatycznie zmniejszone, żeby nie zajmowało dużo miejsca.</p>
    <div className="form-row"><label>Po polsku<input required autoFocus value={polish} onChange={e => changePolish(e.target.value)} placeholder="np. pies"/>{polish && (knownWord ? <span className="field-ok">✓ Słowo rozpoznane</span> : suggestion ? <button type="button" className="word-suggestion" onClick={() => changePolish(suggestion.polish)}>Czy chodziło Ci o „{suggestion.polish}”?</button> : <span className="field-note">Nie znam tego słowa — sprawdź pisownię.</span>)}</label><label>Po angielsku<input required value={english} onChange={e => setEnglish(e.target.value)} placeholder="np. dog"/>{knownWord && english && (translationDiffers ? <button type="button" className="word-suggestion" onClick={() => setEnglish(knownWord.english)}>Ja znam to jako „{knownWord.english}” — kliknij, aby wstawić. Swoje też zapiszę.</button> : <span className="field-ok">✓ Tłumaczenie poprawne</span>)}</label></div>
    {duplicate&&<div className="duplicate-warning" role="alert">⚠️ Ta fiszka już jest w bazie: <b>{duplicate.polish} — {duplicate.english}</b></div>}
    <label>Dział dobierany automatycznie<input required value={category} onChange={e => setCategory(e.target.value)} placeholder="np. Zwierzęta"/><span className="field-note">Możesz zmienić dział ręcznie. Nowa nazwa utworzy nowy dział.</span></label>
    <label>Zestaw do nauki (opcjonalnie)<input aria-label="Zestaw do nauki" list="known-study-sets" value={studySet} onChange={e=>setStudySet(e.target.value)} placeholder="np. Sprawdzian – dom"/><datalist id="known-study-sets">{knownSets.map(set=><option value={set} key={set}/>)}</datalist>{knownSets.length>0&&<div className="known-sets" data-testid="known-sets"><b>Twoje zestawy</b>{knownSets.map(set=><button type="button" key={set} className={studySet===set?'chosen':''} onClick={()=>setStudySet(studySet===set?'':set)}>{set}</button>)}</div>}<span className="field-note">{knownSets.length>0?'Kliknij zestaw, żeby go wybrać, albo wpisz nowy.':'Zestaw pozwala uczyć się jednej porcji materiału, np. przed sprawdzianem.'}</span></label>
    <label>Obrazek dopasowany automatycznie</label><div className="auto-emoji"><CardPicture emoji={emoji || NO_PICTURE}/><span>{emoji === NO_PICTURE ? 'Nie znalazłam ikony — możesz wybrać ją ręcznie.' : 'Ikona dopasowana do polskiego słowa.'}</span></div><div className="emoji-picker">{emojiSuggestions.map(item => <button type="button" className={emoji === item && !image ? 'chosen' : ''} onClick={() => { setEmoji(item); setImage(''); setEmojiChosenManually(true) }} key={item}>{item}</button>)}</div>
    <label className="upload">albo dodaj własne zdjęcie<input type="file" accept="image/*" onChange={e => chooseFile(e.target.files?.[0])}/></label>
    {image && <div className="image-ready"><img src={image}/><span>Gotowe: 512 px, format WebP</span></div>}
    <button className="save" disabled={processing || Boolean(duplicate)} type="submit">{processing ? 'Przetwarzam…' : duplicate ? 'Fiszka już istnieje' : editing ? 'Zapisz zmiany' : 'Dodaj fiszkę'} {!processing && !duplicate && <ArrowRight size={19}/>}</button>
  </form></div>
}
