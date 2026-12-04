import { test as base, expect } from '@playwright/test'

type Speech = { words: () => Promise<string[]>; last: () => Promise<string | undefined> }
type Profile = { id: string; name: string }

/**
 * Every test gets its own child profile created through the API, so tests never share data and the
 * app skips the "who is playing?" screen. `speech` replaces the Web Speech API with a recording stub.
 */
export const test = base.extend<{ speech: Speech; profile: Profile }>({
  profile: [
    async ({ page, request }, use) => {
      const name = `Testerka-${Math.random().toString(36).slice(2, 8)}`
      const profile: Profile = await (await request.post('/api/profiles', { data: { name } })).json()
      await page.addInitScript(id => {
        localStorage.setItem('lingocat-profile', id)
        localStorage.setItem('lingocat-user-name', 'Testerka')
        // The app asks who is playing at every start of a window; the flag says this window already asked.
        sessionStorage.setItem('lingocat-session-profile', id)
      }, profile.id)
      await use(profile)
    },
    { auto: true },
  ],
  speech: async ({ page }, use) => {
    await page.addInitScript(() => {
      const spoken: string[] = []
      Object.defineProperty(window, '__spoken', { configurable: true, value: spoken })
      Object.defineProperty(window, 'SpeechSynthesisUtterance', {
        configurable: true,
        value: class {
          text: string
          lang = ''
          rate = 1
          voice = null
          constructor(text: string) {
            this.text = text
          }
        },
      })
      Object.defineProperty(window, 'speechSynthesis', {
        configurable: true,
        value: {
          cancel() {},
          speak(utterance: { text: string }) {
            spoken.push(utterance.text)
          },
          getVoices() {
            return []
          },
        },
      })
    })
    const words = () => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)
    await use({ words, last: async () => (await words()).at(-1) })
  },
})

export { expect }
