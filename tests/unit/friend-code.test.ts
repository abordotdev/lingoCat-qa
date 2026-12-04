import { describe, expect, it } from 'vitest'
import { WEARABLE_CODES, cleanNick, decodeFriend, encodeFriend } from '../../src/domain/friendCode'

const decoded = (text: string) => {
  const result = decodeFriend(text)
  if (!result.ok) throw new Error(`spodziewany poprawny kod, a wyszło: ${result.error}`)
  return result.state
}

describe('the friend code', () => {
  it('comes back as it went in', () => {
    const code = encodeFriend({ stops: 5, items: ['a_jumper', 'a_bobble'], nick: 'Mia' })
    expect(decoded(code)).toEqual({ stops: 5, items: ['a_jumper', 'a_bobble'], nick: 'Mia' })
  })

  it('is six characters, plus the nick', () => {
    expect(encodeFriend({ stops: 0, items: [] })).toHaveLength(6)
    expect(encodeFriend({ stops: 8, items: ['a_witch'], nick: 'Zosia' })).toMatch(/^[A-Za-z0-9_-]{6}~Zosia$/)
  })

  it('carries a cat wearing nothing, and one wearing three things', () => {
    expect(decoded(encodeFriend({ stops: 0, items: [] })).items).toEqual([])
    const three = ['crown', 'a_collar', 'a_mittens']
    expect(decoded(encodeFriend({ stops: 2, items: three })).items).toEqual(three)
  })

  /* Position in the table is the number written into the code, so the first and last must survive. */
  it('survives the ends of the wearables table', () => {
    const ends = [WEARABLE_CODES[0], WEARABLE_CODES[WEARABLE_CODES.length - 1]]
    expect(decoded(encodeFriend({ stops: 1, items: ends })).items).toEqual(ends)
  })

  it('drops anything past the third thing worn', () => {
    const code = encodeFriend({ stops: 1, items: ['crown', 'bow', 'hat', 'cape'] })
    expect(decoded(code).items).toEqual(['crown', 'bow', 'hat'])
  })

  it('ignores something the table has never heard of', () => {
    expect(decoded(encodeFriend({ stops: 1, items: ['jednorozec', 'crown'] })).items).toEqual(['crown'])
  })

  it('finds the code inside a pasted message', () => {
    const code = encodeFriend({ stops: 4, items: ['a_band'], nick: 'Ala' })
    expect(decoded(`czesc! moj kod to ${code} pokaz mi swoj`).stops).toBe(4)
  })

  /*
   * The trap this test exists for. An unanchored search finds six code-shaped characters inside an
   * ordinary word, and with only a six-bit checksum one message in sixty-four would decode to a
   * wrong position and a wrong outfit - and look completely healthy.
   */
  it('takes no ordinary six-letter word for a code', () => {
    const words = ['jesien', 'sweter', 'orzech', 'grzyby', 'listek', 'kasztan'.slice(0, 6), 'parasol'.slice(0, 6), 'chmura']
    const passed = words.filter(word => decodeFriend(word).ok)
    expect(passed.join(', ')).toBe('')
  })

  it('refuses a code with a character knocked out of it', () => {
    const code = encodeFriend({ stops: 6, items: ['a_dots'], nick: 'Ola' })
    const broken = `${code[0] === 'A' ? 'B' : 'A'}${code.slice(1)}`
    expect(decodeFriend(broken).ok).toBe(false)
  })

  it('refuses something that is not a code at all', () => {
    expect(decodeFriend('').ok).toBe(false)
    expect(decodeFriend('nie mam kodu').ok).toBe(false)
  })

  it('keeps a Polish nick whole', () => {
    expect(decoded(encodeFriend({ stops: 3, items: [], nick: 'Zuzia Ż' })).nick).toBe('Zuzia Ż')
  })
})

describe('the nick', () => {
  it('loses the tilde, because the tilde is what separates it from the code', () => {
    expect(cleanNick('Mi~a')).toBe('Mia')
  })

  it('is cut to sixteen letters and trimmed', () => {
    expect(cleanNick('   Ala   ')).toBe('Ala')
    expect(cleanNick('a'.repeat(40))).toHaveLength(16)
  })

  it('copes with no nick at all', () => {
    expect(cleanNick(undefined)).toBe('')
  })
})
