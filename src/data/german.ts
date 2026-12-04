/**
 * German course material, taken from the answer key of one school test. Everything here is shown to the
 * child, so the German and Polish strings stay exactly as the key has them; only identifiers are English.
 *
 * It is kept apart from the English deck on purpose: these are not cards in IndexedDB and never appear
 * in "Moje słówka", the English games or the review queue. Progress through it lives in `Progress.german`.
 */

export type Article = 'der' | 'die' | 'das'

export type Noun = { article: Article; word: string; pl: string; emoji: string }

/** Section 1 of the test: its nouns with their articles, minus the brand names and discs a third-year class does not need. */
export const NOUNS: Noun[] = [
  { article: 'der', word: 'Ball', pl: 'piłka', emoji: '🏐' },
  { article: 'das', word: 'Auto', pl: 'samochód', emoji: '🚗' },
  { article: 'der', word: 'Computer', pl: 'komputer', emoji: '💻' },
  { article: 'die', word: 'Schokolade', pl: 'czekolada', emoji: '🍫' },
  { article: 'die', word: 'Brille', pl: 'okulary', emoji: '👓' },
  { article: 'das', word: 'Buch', pl: 'książka', emoji: '📕' },
  { article: 'der', word: 'Schuh', pl: 'but', emoji: '👟' },
  { article: 'die', word: 'Marmelade', pl: 'marmolada / dżem', emoji: '🍓' },
  { article: 'das', word: 'Foto', pl: 'zdjęcie', emoji: '📷' },
  { article: 'der', word: 'Name', pl: 'imię / nazwa', emoji: '📛' },
  { article: 'das', word: 'Spiel', pl: 'gra', emoji: '🎲' },
  { article: 'der', word: 'Bus', pl: 'autobus', emoji: '🚌' },
  { article: 'der', word: 'Film', pl: 'film', emoji: '🎬' },
  { article: 'die', word: 'Musik', pl: 'muzyka', emoji: '🎵' },
  { article: 'das', word: 'Kino', pl: 'kino', emoji: '🎦' },
  { article: 'der', word: 'Fußball', pl: 'piłka nożna', emoji: '⚽' },
]

/** Section 5: the numbers ten to twenty. */
export const NUMBERS: { value: number; de: string; pl: string }[] = [
  { value: 10, de: 'zehn', pl: 'dziesięć' },
  { value: 11, de: 'elf', pl: 'jedenaście' },
  { value: 12, de: 'zwölf', pl: 'dwanaście' },
  { value: 13, de: 'dreizehn', pl: 'trzynaście' },
  { value: 14, de: 'vierzehn', pl: 'czternaście' },
  { value: 15, de: 'fünfzehn', pl: 'piętnaście' },
  { value: 16, de: 'sechzehn', pl: 'szesnaście' },
  { value: 17, de: 'siebzehn', pl: 'siedemnaście' },
  { value: 18, de: 'achtzehn', pl: 'osiemnaście' },
  { value: 19, de: 'neunzehn', pl: 'dziewiętnaście' },
  { value: 20, de: 'zwanzig', pl: 'dwadzieścia' },
]

/** Section 3: opposites. `alt` has two, as in the key. */
export const OPPOSITES: { de: string; pl: string; opposite: string; oppositePl: string }[] = [
  { de: 'teuer', pl: 'drogi', opposite: 'billig', oppositePl: 'tani' },
  { de: 'groß', pl: 'duży', opposite: 'klein', oppositePl: 'mały' },
  { de: 'schön', pl: 'ładny', opposite: 'hässlich', oppositePl: 'brzydki' },
  { de: 'interessant', pl: 'interesujący', opposite: 'langweilig', oppositePl: 'nudny' },
  { de: 'alt', pl: 'stary', opposite: 'neu / jung', oppositePl: 'nowy / młody' },
  { de: 'gut', pl: 'dobry', opposite: 'schlecht', oppositePl: 'zły' },
  { de: 'cool', pl: 'fajny', opposite: 'blöd', oppositePl: 'głupi / beznadziejny' },
  { de: 'lustig', pl: 'zabawny', opposite: 'langweilig', oppositePl: 'nudny' },
]

/** Words for describing things. */
export const ADJECTIVES: { de: string; pl: string; emoji: string }[] = [
  { de: 'teuer', pl: 'drogi', emoji: '💰' },
  { de: 'billig', pl: 'tani', emoji: '🪙' },
  { de: 'groß', pl: 'duży', emoji: '🐘' },
  { de: 'klein', pl: 'mały', emoji: '🐭' },
  { de: 'schön', pl: 'ładny', emoji: '🌸' },
  { de: 'hässlich', pl: 'brzydki', emoji: '👹' },
  { de: 'interessant', pl: 'interesujący', emoji: '🤩' },
  { de: 'langweilig', pl: 'nudny', emoji: '🥱' },
  { de: 'alt', pl: 'stary', emoji: '👴' },
  { de: 'neu', pl: 'nowy', emoji: '✨' },
  { de: 'jung', pl: 'młody', emoji: '👶' },
  { de: 'gut', pl: 'dobry', emoji: '👍' },
  { de: 'schlecht', pl: 'zły', emoji: '👎' },
  { de: 'cool', pl: 'fajny', emoji: '😎' },
  { de: 'blöd', pl: 'głupi / beznadziejny', emoji: '🙄' },
  { de: 'lustig', pl: 'zabawny', emoji: '😂' },
  { de: 'super', pl: 'świetny', emoji: '🌟' },
  { de: 'toll', pl: 'świetny', emoji: '🎉' },
  { de: 'süß', pl: 'słodki', emoji: '🍬' },
]

/** Section 4: one opinion per thing. */
export const OPINIONS: { de: string; pl: string }[] = [
  { de: 'Der Film ist super.', pl: 'Film jest świetny.' },
  { de: 'Das Buch ist interessant.', pl: 'Książka jest interesująca.' },
  { de: 'Die Musik ist gut.', pl: 'Muzyka jest dobra.' },
  { de: 'Das Auto ist toll.', pl: 'Samochód jest świetny.' },
  { de: 'Das Foto ist cool.', pl: 'Zdjęcie jest fajne.' },
  { de: 'Die Schokolade ist süß.', pl: 'Czekolada jest słodka.' },
  { de: 'Das Spiel ist blöd.', pl: 'Gra jest beznadziejna.' },
]

export type Person = 'ich' | 'du' | 'er/sie'

/** Section 6, plus the two third-person forms the key adds underneath it. */
export const VERBS: { infinitive: string; pl: string; forms: Partial<Record<Person, string>> }[] = [
  { infinitive: 'heißen', pl: 'nazywać się', forms: { ich: 'heiße', du: 'heißt', 'er/sie': 'heißt' } },
  { infinitive: 'kommen', pl: 'pochodzić / przychodzić', forms: { ich: 'komme', du: 'kommst', 'er/sie': 'kommt' } },
  { infinitive: 'sein', pl: 'być', forms: { ich: 'bin', du: 'bist', 'er/sie': 'ist' } },
  { infinitive: 'sammeln', pl: 'zbierać', forms: { ich: 'sammle', 'er/sie': 'sammelt' } },
  { infinitive: 'spielen', pl: 'grać', forms: { ich: 'spiele', 'er/sie': 'spielt' } },
]

export const PERSON_PL: Record<Person, string> = { ich: 'ja', du: 'ty', 'er/sie': 'on / ona' }

/** Section 7: questions and sentences about a person. */
export const SENTENCES: { de: string; pl: string }[] = [
  { de: 'Wie heißt du?', pl: 'Jak masz na imię?' },
  { de: 'Wie alt bist du?', pl: 'Ile masz lat?' },
  { de: 'Woher kommst du?', pl: 'Skąd pochodzisz?' },
  { de: 'Ich komme aus Polen.', pl: 'Pochodzę z Polski.' },
  { de: 'Er heißt Niklas.', pl: 'On ma na imię Niklas.' },
  { de: 'Sie kommt aus der Schweiz.', pl: 'Ona pochodzi ze Szwajcarii.' },
  { de: 'Er sammelt Modellautos.', pl: 'On zbiera modele samochodów.' },
  { de: 'Sie spielt Basketball.', pl: 'Ona gra w koszykówkę.' },
]

/**
 * Section 8: gap-fill sentences. The gap is always the verb - countries and cities appear only as part
 * of a sentence, never as words to learn on their own. `choices` are the tiles offered for the gap, and
 * the full sentence is `before + gap + after`.
 */
export const GAPS: { before: string; gap: string; after: string; choices: string[]; pl: string }[] = [
  { before: 'Ich ', gap: 'komme', after: ' aus Deutschland.', choices: ['komme', 'kommst', 'kommt'], pl: 'Pochodzę z Niemiec.' },
  { before: 'Du ', gap: 'kommst', after: ' aus Österreich.', choices: ['komme', 'kommst', 'kommt'], pl: 'Pochodzisz z Austrii.' },
  { before: 'Er ', gap: 'kommt', after: ' aus der Schweiz.', choices: ['komme', 'kommst', 'kommt'], pl: 'On pochodzi ze Szwajcarii.' },
  { before: 'Sie ', gap: 'kommt', after: ' aus Berlin.', choices: ['komme', 'kommst', 'kommt'], pl: 'Ona pochodzi z Berlina.' },
  { before: 'Woher ', gap: 'kommst', after: ' du?', choices: ['komme', 'kommst', 'kommt'], pl: 'Skąd pochodzisz?' },
  { before: 'Luca ', gap: 'kommt', after: ' aus Zürich.', choices: ['komme', 'kommst', 'kommt'], pl: 'Luca pochodzi z Zurychu.' },
  { before: 'Wie ', gap: 'heißt', after: ' du?', choices: ['heiße', 'heißt', 'heißen'], pl: 'Jak masz na imię?' },
  { before: 'Ich ', gap: 'heiße', after: ' Anna.', choices: ['heiße', 'heißt', 'heißen'], pl: 'Mam na imię Anna.' },
  { before: 'Wie alt ', gap: 'bist', after: ' du?', choices: ['bin', 'bist', 'ist'], pl: 'Ile masz lat?' },
  { before: 'Ich ', gap: 'bin', after: ' 10 Jahre alt.', choices: ['bin', 'bist', 'ist'], pl: 'Mam 10 lat.' },
  { before: 'Er ', gap: 'sammelt', after: ' Modellautos.', choices: ['sammle', 'sammelt', 'sammeln'], pl: 'On zbiera modele samochodów.' },
  { before: 'Ich ', gap: 'sammle', after: ' CDs.', choices: ['sammle', 'sammelt', 'sammeln'], pl: 'Zbieram płyty CD.' },
  { before: 'Sie ', gap: 'spielt', after: ' Basketball.', choices: ['spiele', 'spielt', 'spielen'], pl: 'Ona gra w koszykówkę.' },
]

/** Section 10: a sample of talking about yourself. */
export const ABOUT_ME: { de: string; pl: string }[] = [
  { de: 'Ich heiße Anna.', pl: 'Mam na imię Anna.' },
  { de: 'Ich bin 10 Jahre alt.', pl: 'Mam 10 lat.' },
  { de: 'Ich komme aus Polen, aus Szczecin.', pl: 'Pochodzę z Polski, ze Szczecina.' },
  { de: 'Ich spiele Basketball.', pl: 'Gram w koszykówkę.' },
  { de: 'Ich sammle CDs.', pl: 'Zbieram płyty CD.' },
  { de: 'Das Buch ist interessant.', pl: 'Książka jest interesująca.' },
]
