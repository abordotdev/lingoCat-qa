import { describe, expect, it } from 'vitest'
import dictionary from '../../src/data/dictionary.json'
import {
  FINISH_REWARDS,
  STOP_COUNT,
  STOP_REWARDS,
  TRAIL_PACKS,
  isTrailScope,
  nextQueue,
  packName,
  trailScope,
  stopState,
  testDone,
  trailFinished,
} from '../../src/domain/trail'

describe('the autumn trail', () => {
  it('holds eighty words in eight packs of ten', () => {
    expect(STOP_COUNT).toBe(8)
    expect(TRAIL_PACKS.flat()).toHaveLength(80)
    expect(TRAIL_PACKS.every(pack => pack.length === 10)).toBe(true)
  })

  it('never asks for the same word twice', () => {
    const words = TRAIL_PACKS.flat()
    expect([...new Set(words)]).toHaveLength(words.length)
  })

  /*
   * The packs carry Polish words only and the card is built from the dictionary when the pack is
   * handed out. A word the dictionary has never heard of would reach the child as a card with no
   * translation and no picture, and nothing else would notice.
   */
  it('names only words the dictionary knows', () => {
    const known = new Set(dictionary.map(word => word.pl))
    const missing = TRAIL_PACKS.flat().filter(word => !known.has(word))
    expect(missing.join(', ')).toBe('')
  })

  it('gives every stop its own piece of clothing', () => {
    expect(STOP_REWARDS).toHaveLength(STOP_COUNT)
    const all = [...STOP_REWARDS, ...FINISH_REWARDS]
    expect([...new Set(all)]).toHaveLength(all.length)
  })
})

describe('walking the trail', () => {
  it('opens one stop at a time and only in order', () => {
    expect(stopState(0, 0)).toBe('open')
    expect(stopState(0, 1)).toBe('locked')
    expect(stopState(3, 2)).toBe('passed')
    expect(stopState(3, 3)).toBe('open')
    expect(stopState(3, 4)).toBe('locked')
  })

  it('is finished only after the last stop', () => {
    expect(trailFinished(7)).toBe(false)
    expect(trailFinished(8)).toBe(true)
  })

  it('labels the packs from one, not from zero', () => {
    expect(packName(0)).toBe('Jesień 1')
    expect(packName(7)).toBe('Jesień 8')
  })
})

describe('the test at a stop', () => {
  /*
   * The rule the whole test rests on: a mistake costs nothing but a place in the queue. Being told
   * "wrong, start again" is not practice for a child who has just met the word, and the test would
   * stop being something worth attempting.
   */
  it('sends a missed word to the back instead of ending the test', () => {
    expect(nextQueue(['liść', 'dynia', 'sowa'], false)).toEqual(['dynia', 'sowa', 'liść'])
  })

  it('drops a word that was written correctly', () => {
    expect(nextQueue(['liść', 'dynia'], true)).toEqual(['dynia'])
  })

  it('empties only when every word has been written correctly', () => {
    let queue = ['a', 'b']
    queue = nextQueue(queue, false)
    queue = nextQueue(queue, true)
    queue = nextQueue(queue, false)
    expect(queue).toEqual(['a'])
    expect(nextQueue(queue, true)).toEqual([])
  })

  it('survives being asked about an empty queue', () => {
    expect(nextQueue([], true)).toEqual([])
  })

  it('counts what is done, and misses do not move it', () => {
    expect(testDone(['a', 'b', 'c'], 10)).toBe(7)
    expect(testDone([], 10)).toBe(10)
  })
})

describe('which scope the sidebar is allowed to clear', () => {
  it('recognises a scope the trail set', () => {
    expect(isTrailScope(trailScope(0))).toBe(true)
    expect(isTrailScope(trailScope(STOP_COUNT - 1))).toBe(true)
  })

  it('leaves a set the child typed alone, even one whose name looks like a pack', () => {
    expect(isTrailScope('set:Sprawdzian - dom')).toBe(false)
    expect(isTrailScope('all')).toBe(false)
    expect(isTrailScope(`set:Jesien ${STOP_COUNT + 1}`)).toBe(false)
  })
})
