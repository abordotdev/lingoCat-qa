/** The German voice, shared by the course and the settings screen. */

export const GERMAN_VOICE_KEY = 'lingocat-voice-de'

/**
 * Reads German out loud. A German voice is used when the system has one; otherwise the browser falls
 * back to its default voice with the language set to German, which still beats an English reading.
 */
export function speakGerman(text: string) {
  if (!('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'de-DE'
  utterance.rate = 0.8
  const voices = speechSynthesis.getVoices()
  const chosen = localStorage.getItem(GERMAN_VOICE_KEY) || ''
  const voice = voices.find(item => item.name === chosen) ?? voices.find(item => item.lang.toLowerCase().startsWith('de'))
  if (voice) {
    utterance.voice = voice
    utterance.lang = voice.lang
  }
  speechSynthesis.speak(utterance)
}
