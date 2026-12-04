export type Card = {
  id: string
  /** Which child the card belongs to; missing on cards saved before profiles existed. */
  profileId?: string
  polish: string
  english: string
  category: string
  studySet?: string
  emoji: string
  image?: string
  level: number
  dueAt: string
  correct: number
  wrong: number
  createdAt: string
}

export type View = 'home' | 'cards' | 'learn' | 'games' | 'rewards' | 'settings' | 'trail' | 'german'

/** Which language the app is teaching right now. German has its own lessons and never touches the English deck. */
export type Language = 'en' | 'de'

/** How far the child got with the German course. */
export type GermanProgress = {
  /** Best first-try score per game id, as a share of the questions (0-1). */
  best?: Record<string, number>
  /** How many times "Powtórka przed sprawdzianem" was finished. The first time unlocks the white cat. */
  reviews?: number
  /** First-try share of the most recent review. */
  lastReview?: number
}

/** A friend read out of a code she sent. Frozen at the moment she copied it; nothing refreshes. */
export type Friend = {
  nick: string
  /** Stops of the trail she had passed, 0-8. */
  stops: number
  /** What her cat was wearing, as item ids. */
  items: string[]
  /** When the code was pasted in, so the newest three can be kept. */
  at: string
}

export type Progress = {
  lessons: number
  games: number
  correctAnswers: number
  streak: number
  lastActiveDate: string
  coins?: number
  milk?: number
  treats?: number
  iceCream?: number
  cake?: number
  pizza?: number
  hotDog?: number
  /** Dry food poured into the bowl. */
  kibble?: number
  /** Warm tea. Bought in the fridge like the rest, but it gives energy rather than fullness. */
  tea?: number
  fed?: number
  ownedItems?: string[]
  equippedItem?: string
  equippedItems?: string[]
  energy?: number
  cleanliness?: number
  fun?: number
  /** The cat's name, chosen by the child; empty means the default Mruczek. */
  petName?: string
  /** Wallpaper bought in the shop and hung on the wall; empty means the plain wall. */
  wallpaper?: string
  /** Floor colour bought in the shop; empty means the default wooden floor. */
  floor?: string
  /** Rug colour bought in the shop; empty means the default sandy rug. */
  rug?: string
  /**
   * Seasonal decorations the child has put out. Buying one only puts it in the cupboard; tapping it
   * there stands it in the room at the place set in features.css, and tapping again takes it back.
   * Absent - every profile saved before this - means none are out.
   */
  shownDecor?: string[]
  /**
   * Stops of the autumn trail passed. Only the test at a stop moves this - not games, not reviews -
   * so it cannot be walked by clicking. Absent means the child has not started.
   */
  trailPassed?: number
  /**
   * Stops whose pack of ten words has been handed to the deck. Separate from `trailPassed` because a
   * child can start a pack and not pass it for a week, and the cards must not arrive twice.
   */
  trailPacks?: number[]
  /** The newest three friends pasted in by code, newest first. */
  friends?: Friend[]
  /** When the mess on the floor appeared. Zero or absent means the floor is clean; there is never more than one. */
  poopAt?: number
  /** Minutes of play since the last mess. Stands still while one is on the floor. */
  poopMinutes?: number
  /** Meals eaten since the last mess. Stands still while one is on the floor. */
  poopMeals?: number
  petUpdatedAt?: number
  german?: GermanProgress
  /** Which cat picture the room shows: absent means the striped one, 'snow' the white one won in German. */
  petSkin?: 'snow' | 'striped'
}
