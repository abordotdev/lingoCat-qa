/**
 * The autumn trail: eight stops, one pack of ten words each, one piece of clothing per stop.
 *
 * The packs hold Polish words and nothing else. Everything a card needs - the English, the category,
 * the picture - is looked up in the dictionary when the pack is handed out, so changing a word's icon
 * changes it on the trail too and there is one list, not two.
 *
 * The order is not alphabetical and not by category. Each pack mixes nature, food, weather, clothes
 * and animals so no pack is ten words about leaves, and the packs run from plain autumn to Halloween,
 * which waits until the last one.
 */

export const TRAIL_PACKS: readonly (readonly string[])[] = [
  ['jesień', 'kasztan', 'deszcz', 'liść', 'wiewiórka', 'żołądź', 'jabłko', 'wrzesień', 'sweter', 'liście'],
  ['drzewo', 'wiatr', 'gruszka', 'jeż', 'płaszcz', 'szyszka', 'las', 'chmura', 'śliwka', 'kurtka'],
  ['sowa', 'gałąź', 'orzech', 'mgła', 'szalik', 'lis', 'grzyb', 'winogrona', 'burza', 'czapka'],
  ['ptak', 'dynia', 'miód', 'kałuża', 'rękawiczki', 'ślimak', 'kukurydza', 'herbata', 'błoto', 'kalosze'],
  ['czekolada', 'mróz', 'skarpetki', 'sok', 'zimno', 'kapcie', 'zupa', 'parasol', 'guzik', 'ciasto'],
  ['buty', 'październik', 'szkoła', 'świeczka', 'kolorowy', 'listopad', 'plecak', 'klucz', 'suchy', 'kalendarz'],
  ['zeszyt', 'poduszka', 'mokry', 'noc', 'ołówek', 'koc', 'książka', 'kominek', 'ognisko', 'traktor'],
  ['duch', 'czarownica', 'miotła', 'nietoperz', 'pająk', 'pajęczyna', 'cukierek', 'przyjęcie', 'kostium', 'strach na wróble'],
]

/** One piece of clothing per stop, in the order they are won. */
export const STOP_REWARDS: readonly string[] = ['a_wreath', 'a_bobble', 'a_collar', 'a_earmuffs', 'a_jumper', 'a_band', 'a_dots', 'a_witch']

/** Handed over together for finishing the whole trail - the four the eight stops had no room for. */
export const FINISH_REWARDS: readonly string[] = ['a_crown', 'a_rowan', 'a_tailbow', 'a_mittens']

export const STOP_COUNT = TRAIL_PACKS.length

/** The study set a pack arrives under, and the label the child sees on the card. */
export const packName = (stop: number): string => `Jesień ${stop + 1}`

/** The study scope the trail hands to a game or a review when the child sets off from a stop. */
export const trailScope = (stop: number): string => `set:${packName(stop)}`

/**
 * True only of a scope the trail set itself. The sidebar clears the scope on the way into the games
 * and the review, because a pack picked up on the trail used to follow the child around the whole app
 * - but a set the child chose by hand in the scope box is theirs and has to survive the trip.
 */
export const isTrailScope = (scope: string): boolean => TRAIL_PACKS.some((_, stop) => scope === trailScope(stop))

export type StopState = 'passed' | 'open' | 'locked'

/**
 * A stop is open when every earlier one is passed. Nothing else unlocks it - not coins, not time -
 * so the trail can only be walked in order and a child cannot land on pack eight first.
 */
export function stopState(passed: number, stop: number): StopState {
  if (stop < passed) return 'passed'
  if (stop === passed) return 'open'
  return 'locked'
}

export const trailFinished = (passed: number): boolean => passed >= STOP_COUNT

/**
 * The queue a pack's test runs through. A wrong answer does not end the test and does not take the
 * word away: it goes to the back, so the child meets it again in the same sitting. The test is over
 * when the queue empties, which can only happen by getting all ten right.
 */
export function nextQueue(queue: readonly string[], correct: boolean): string[] {
  if (queue.length === 0) return []
  const [head, ...rest] = queue
  return correct ? rest : [...rest, head]
}

/** Words still to get right, for the "x z 10" line above the test. */
export const testDone = (queue: readonly string[], total: number): number => total - queue.length
