/**
 * Reading the time out loud in English, the way it is taught at school: "half past ten" rather than
 * "ten thirty". The digital form goes next to it, so the child can pair the words with the numbers.
 */

const WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
]

/** Only the range a clock face needs: 1-29 for minutes, 1-12 for hours. */
export function englishNumber(value: number): string {
  if (value < 20) return WORDS[value]
  return value === 20 ? 'twenty' : `twenty-${WORDS[value - 20]}`
}

/** 0 and 12 both read as twelve; 13 reads as one. */
const twelveHour = (hour: number) => hour % 12 || 12

/**
 * "twenty past ten" is fine, but an odd number of minutes needs the noun: "three minutes to twelve".
 * English only drops "minutes" on the five-minute marks a clock face is divided into.
 */
const minutePhrase = (count: number) =>
  count % 5 === 0 ? englishNumber(count) : `${englishNumber(count)} ${count === 1 ? 'minute' : 'minutes'}`

export function englishTime(date: Date): { spoken: string; digital: string } {
  const minutes = date.getMinutes()
  const hour = twelveHour(date.getHours())
  const nextHour = twelveHour(date.getHours() + 1)
  const spoken =
    minutes === 0
      ? `It's ${englishNumber(hour)} o'clock`
      : minutes === 15
        ? `It's quarter past ${englishNumber(hour)}`
        : minutes === 30
          ? `It's half past ${englishNumber(hour)}`
          : minutes === 45
            ? `It's quarter to ${englishNumber(nextHour)}`
            : minutes < 30
              ? `It's ${minutePhrase(minutes)} past ${englishNumber(hour)}`
              : `It's ${minutePhrase(60 - minutes)} to ${englishNumber(nextHour)}`
  return { spoken, digital: `${hour}:${String(minutes).padStart(2, '0')}` }
}
