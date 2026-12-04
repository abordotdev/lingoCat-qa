import type { Progress } from '../types'

export const accessorySlot = (id: string) =>
  id.startsWith('color-')
    ? 'fur'
    : id.startsWith('hair-')
      ? 'hair'
      : id === 'glasses'
        ? 'eyes'
        : id === 'scarf'
          ? 'neck'
          : id === 'bow'
            ? 'bow'
            : id === 'wings'
              ? 'back'
              : id === 'headphones'
                ? 'ears'
                : 'head'

/**
 * The cat leaves a mess on the floor, and only ever one: a second is not more game, only more
 * tapping. Half an hour of play brings it, or a third meal, whichever comes first - counting only
 * the minutes would let a child who opens the room just to feed the cat never meet it, and counting
 * only the meals would spare a child who never opens the fridge. While one is on the floor both
 * counters stand still, so cleaning it up does not uncover the next one straight away.
 */
export const POOP_AFTER_MINUTES = 30
export const POOP_AFTER_MEALS = 3
/** Finding it costs cleanliness. The bath is the way back, which is what makes the bath worth having. */
export const POOP_CLEANLINESS_COST = 10

/**
 * Minutes here are minutes of play - they come from the timer that only ticks while the app is open,
 * not from the clock - so a week away leaves the room exactly as clean as it was left.
 */
export function trackPoop(progress: Progress, added: { minutes?: number; meals?: number }, now = Date.now()): Progress {
  if (progress.poopAt) return progress
  const minutes = (progress.poopMinutes ?? 0) + (added.minutes ?? 0)
  const meals = (progress.poopMeals ?? 0) + (added.meals ?? 0)
  if (minutes < POOP_AFTER_MINUTES && meals < POOP_AFTER_MEALS) return { ...progress, poopMinutes: minutes, poopMeals: meals }
  return {
    ...progress,
    poopAt: now,
    poopMinutes: 0,
    poopMeals: 0,
    cleanliness: Math.max(0, Math.round(((progress.cleanliness ?? 70) - POOP_CLEANLINESS_COST) * 10) / 10),
  }
}

/** Tapping it is the whole of cleaning up. */
export function cleanPoop(progress: Progress): Progress {
  return { ...progress, poopAt: 0, poopMinutes: 0, poopMeals: 0 }
}

export function applyPetDecay(progress: Progress, now = Date.now()): Progress {
  const last = progress.petUpdatedAt || now
  const elapsedMinutes = Math.max(0, Math.min(7 * 24 * 60, (now - last) / 60000))
  const equippedItems = progress.equippedItems ?? (progress.equippedItem ? [progress.equippedItem] : [])
  if (elapsedMinutes < 1) return { ...progress, equippedItems, petUpdatedAt: last }
  return {
    ...progress,
    equippedItems,
    equippedItem: equippedItems[0] || '',
    fed: Math.max(0, Math.round(((progress.fed ?? 65) - elapsedMinutes / 10) * 10) / 10),
    energy: Math.max(0, Math.round(((progress.energy ?? 70) - elapsedMinutes / 15) * 10) / 10),
    cleanliness: Math.max(0, Math.round(((progress.cleanliness ?? 70) - elapsedMinutes / 20) * 10) / 10),
    fun: Math.max(0, Math.round(((progress.fun ?? 70) - elapsedMinutes / 12) * 10) / 10),
    petUpdatedAt: now,
  }
}
