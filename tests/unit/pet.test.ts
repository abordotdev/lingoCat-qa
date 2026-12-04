import { describe, expect, it } from 'vitest'
import { accessorySlot, applyPetDecay, cleanPoop, trackPoop } from '../../src/domain/pet'
import type { Progress } from '../../src/types'

const progress: Progress = {
  lessons: 0,
  games: 0,
  correctAnswers: 0,
  streak: 0,
  lastActiveDate: '',
  fed: 80,
  energy: 80,
  cleanliness: 80,
  equippedItem: 'crown',
  petUpdatedAt: 1_000,
}

describe('pet state', () => {
  it('lowers the needs as time passes', () => {
    const result = applyPetDecay(progress, 1_000 + 60 * 60_000)
    expect(result).toMatchObject({ fed: 74, energy: 76, cleanliness: 77 })
  })

  it('migrates a single accessory into the accessory list', () => {
    expect(applyPetDecay(progress, 1_000).equippedItems).toEqual(['crown'])
  })

  it('groups the items that must never be worn two at a time', () => {
    expect(accessorySlot('hair-pink')).toBe('hair')
    expect(accessorySlot('color-rainbow')).toBe('fur')
    expect(accessorySlot('glasses')).toBe('eyes')
  })
})

describe('the mess on the floor', () => {
  it('appears after half an hour of play', () => {
    expect(trackPoop(progress, { minutes: 29 }, 5_000).poopAt).toBeFalsy()
    expect(trackPoop({ ...progress, poopMinutes: 29 }, { minutes: 1 }, 5_000).poopAt).toBe(5_000)
  })

  it('appears on the third meal, without waiting out the half hour', () => {
    const twoMeals = trackPoop(trackPoop(progress, { meals: 1 }), { meals: 1 })
    expect(twoMeals.poopAt).toBeFalsy()
    expect(trackPoop(twoMeals, { meals: 1 }, 5_000).poopAt).toBe(5_000)
  })

  it('costs ten points of cleanliness when it appears', () => {
    expect(trackPoop(progress, { meals: 3 }).cleanliness).toBe(70)
  })

  it('stays a single mess, and freezes the counters while it lies there', () => {
    const dirty = trackPoop(progress, { meals: 3 }, 5_000)
    const later = trackPoop(dirty, { minutes: 30, meals: 3 }, 9_000)
    expect(later.poopAt).toBe(5_000)
    expect(later.cleanliness).toBe(70)
    expect(later.poopMinutes).toBe(0)
  })

  it('starts counting again from zero once it is cleaned up', () => {
    const clean = cleanPoop(trackPoop(progress, { meals: 3 }, 5_000))
    expect(clean.poopAt).toBe(0)
    expect(clean.poopMeals).toBe(0)
    expect(trackPoop(clean, { meals: 1 }).poopAt).toBeFalsy()
  })

  it('leaves the cleanliness where the mess left it - only the bath brings it back', () => {
    expect(cleanPoop(trackPoop(progress, { meals: 3 })).cleanliness).toBe(70)
  })
})
