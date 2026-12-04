import { describe, expect, it } from 'vitest'
import { englishNumber, englishTime } from '../../src/domain/clock'

const at = (hour: number, minute: number) => new Date(2026, 7, 17, hour, minute)

describe('englishNumber', () => {
  it('names the numbers a clock face needs', () => {
    expect(englishNumber(1)).toBe('one')
    expect(englishNumber(12)).toBe('twelve')
    expect(englishNumber(15)).toBe('fifteen')
    expect(englishNumber(20)).toBe('twenty')
    expect(englishNumber(25)).toBe('twenty-five')
    expect(englishNumber(29)).toBe('twenty-nine')
  })
})

describe('englishTime', () => {
  it('reads full hours', () => {
    expect(englishTime(at(10, 0)).spoken).toBe("It's ten o'clock")
    expect(englishTime(at(12, 0)).spoken).toBe("It's twelve o'clock")
  })

  it('uses the school phrases for quarters and the half hour', () => {
    expect(englishTime(at(10, 15)).spoken).toBe("It's quarter past ten")
    expect(englishTime(at(10, 30)).spoken).toBe("It's half past ten")
    expect(englishTime(at(10, 45)).spoken).toBe("It's quarter to eleven")
  })

  it('says "past" before the half hour and "to" after it', () => {
    expect(englishTime(at(10, 5)).spoken).toBe("It's five past ten")
    expect(englishTime(at(10, 25)).spoken).toBe("It's twenty-five past ten")
    expect(englishTime(at(10, 35)).spoken).toBe("It's twenty-five to eleven")
    expect(englishTime(at(10, 55)).spoken).toBe("It's five to eleven")
  })

  it('adds "minutes" outside the five-minute marks, as English requires', () => {
    expect(englishTime(at(10, 3)).spoken).toBe("It's three minutes past ten")
    expect(englishTime(at(11, 57)).spoken).toBe("It's three minutes to twelve")
    expect(englishTime(at(10, 22)).spoken).toBe("It's twenty-two minutes past ten")
    expect(englishTime(at(10, 41)).spoken).toBe("It's nineteen minutes to eleven")
    // The five-minute marks stay without it.
    expect(englishTime(at(10, 20)).spoken).toBe("It's twenty past ten")
    expect(englishTime(at(10, 50)).spoken).toBe("It's ten to eleven")
  })

  it('uses the singular for a single minute', () => {
    expect(englishTime(at(10, 1)).spoken).toBe("It's one minute past ten")
    expect(englishTime(at(11, 59)).spoken).toBe("It's one minute to twelve")
  })

  it('wraps around at twelve and in the afternoon', () => {
    expect(englishTime(at(0, 30)).spoken).toBe("It's half past twelve")
    expect(englishTime(at(11, 45)).spoken).toBe("It's quarter to twelve")
    expect(englishTime(at(12, 45)).spoken).toBe("It's quarter to one")
    expect(englishTime(at(23, 50)).spoken).toBe("It's ten to twelve")
    expect(englishTime(at(20, 45)).spoken).toBe("It's quarter to nine")
  })

  it('also gives the digital form on a twelve-hour clock', () => {
    expect(englishTime(at(10, 5)).digital).toBe('10:05')
    expect(englishTime(at(20, 45)).digital).toBe('8:45')
    expect(englishTime(at(0, 0)).digital).toBe('12:00')
  })
})
