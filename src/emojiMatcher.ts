import dictionary from './data/dictionary.json'

const groups: Array<[string, string[]]> = [
  ['🐶', ['pies', 'piesek']],
  ['🐱', ['kot']],
  ['🐭', ['mysz']],
  ['🐰', ['królik', 'zając']],
  ['🦊', ['lis']],
  ['🐻', ['niedźwiedź']],
  ['🐼', ['panda']],
  ['🐨', ['koala']],
  ['🐯', ['tygrys']],

  ['🐮', ['krowa']],
  ['🐷', ['świnia', 'prosiak']],
  ['🐸', ['żaba']],
  ['🐵', ['małpa']],
  ['🐔', ['kura']],
  ['🐧', ['pingwin']],

  ['🦅', ['orzeł']],
  ['🦉', ['sowa']],

  ['🦄', ['jednorożec']],
  ['🐝', ['pszczoła']],
  ['🦋', ['motyl']],
  ['🐌', ['ślimak']],
  ['🐞', ['biedronka']],
  ['🐟', ['ryba']],
  ['🐬', ['delfin']],
  ['🐳', ['wieloryb']],
  ['🦈', ['rekin']],
  ['🐘', ['słoń']],

  ['🦓', ['zebra']],
  ['🐊', ['krokodyl']],
  ['🍎', ['jabłko']],

  ['🍊', ['mandarynka']],
  ['🍋', ['cytryna']],
  ['🍌', ['banan']],
  ['🍉', ['arbuz']],
  ['🍇', ['winogrono']],

  ['🫐', ['borówka', 'jagoda']],
  ['🍒', ['wiśnia', 'czereśnia']],
  ['🥕', ['marchew']],

  ['🥦', ['brokuł']],

  ['🥛', ['mleko']],

  ['🍰', ['ciasto']],
  ['🍕', ['pizza']],
  ['🍔', ['hamburger', 'burger']],

  ['🏠', ['dom']],

  ['🛁', ['łazienka']],

  ['🏢', ['biuro']],
  ['🏫', ['szkoła']],
  ['🏥', ['szpital']],
  ['🏰', ['zamek']],
  ['🚗', ['samochód', 'auto']],

  ['🚲', ['rower']],
  ['✈️', ['samolot']],
  ['🚂', ['pociąg']],
  ['🚢', ['statek']],

  ['📘', ['książka']],
  ['✏️', ['ołówek']],
  ['🖊️', ['długopis']],
  ['🎒', ['plecak']],
  ['✂️', ['nożyczki']],
  ['📏', ['linijka']],
  ['💻', ['komputer']],
  ['📱', ['telefon']],
  ['⌨️', ['klawiatura']],
  ['🖱️', ['mysz komputerowa']],
  ['⚽', ['piłka', 'piłka nożna']],
  ['🏀', ['koszykówka']],
  ['🎾', ['tenis']],

  ['🚴', ['jeździć na rowerze']],
  ['🏃', ['bieg']],
  ['☀️', ['słońce']],
  ['🌙', ['księżyc']],
  ['⭐', ['gwiazda']],

  ['🌧️', ['deszcz']],
  ['❄️', ['śnieg']],
  ['🌈', ['tęcza']],
  ['🌳', ['drzewo']],
  ['🌷', ['tulipan']],
  ['🔥', ['ogień']],
  ['💧', ['woda', 'kropla']],
  ['😀', ['szczęśliwy', 'wesoły', 'radość']],
  ['😢', ['smutek']],
  ['😠', ['zły', 'złość']],
  ['😴', ['spać', 'senny']],
  ['❤️', ['miłość', 'kochać']],
  ['👩', ['kobieta', 'mama']],
  ['👨', ['mężczyzna', 'tata']],
  ['👧', ['dziewczynka', 'córka']],
  ['👦', ['chłopiec', 'syn']],
  ['👶', ['dziecko', 'niemowlę']],
  ['👪', ['rodzina']],

  ['👂', ['ucho']],
  ['👃', ['nos']],
  ['👄', ['usta']],

  ['✋', ['ręka', 'dłoń']],
  ['🦶', ['stopa']],

  ['🧠', ['mózg']],
  ['👕', ['koszulka']],

  ['👗', ['sukienka']],
  ['👟', ['but']],
  ['🧢', ['czapka']],
  ['🧥', ['kurtka']],
  ['🔴', ['czerwony']],

  ['🟢', ['zielony']],
  ['🟡', ['żółty']],
  ['🟠', ['pomarańczowy']],

  ['⚫', ['czarny']],
  ['⚪', ['biały']],
  ['🩷', ['różowy']],
  ['🟤', ['brązowy']],
  ['🩶', ['szary']],
  ['🛏️', ['łóżko']],
  ['🪑', ['krzesło']],
  ['🛋️', ['kanapa', 'sofa']],
  ['🪞', ['lustro']],
  ['🚪', ['drzwi']],

  ['⏰', ['zegar', 'budzik']],

  ['🎁', ['prezent']],
  ['🎈', ['balon']],
  ['🐑', ['owca']],
  ['🐐', ['koza']],
  ['🐹', ['chomik']],
  ['🐢', ['żółw']],

  ['🍲', ['zupa']],
  ['🍚', ['ryż']],
  ['🍝', ['makaron']],
  ['🥪', ['kanapka']],
  ['🧃', ['sok']],

  ['💃', ['tańczyć']],
  ['🎨', ['malować']],

  ['🗣️', ['mówić']],

  ['👩‍🏫', ['nauczyciel']],
  ['🧑‍🎓', ['uczeń']],
  ['🛋️', ['kanapa']],

  ['💡', ['lampa']],

  ['🧦', ['skarpetki']],
  ['🧣', ['szalik']],

  ['🙂', ['głowa']],

  ['⛈️', ['burza']],
  ['🥵', ['gorąco']],

  ['🍩', ['pączek']],

  ['🧈', ['masło']],
  ['🥓', ['szynka']],

  ['🍗', ['mięso']],
  ['🍟', ['frytki']],
  ['🥞', ['naleśnik']],

  ['🍭', ['lizak']],
  ['🍯', ['miód']],
  ['🧅', ['cebula']],
  ['🧄', ['czosnek']],
  ['🌽', ['kukurydza']],
  ['🫘', ['fasola']],
  ['🍍', ['ananas']],

  ['🦚', ['paw']],
  ['🦃', ['indyk']],
  ['🪿', ['gęś']],
  ['🐿️', ['wiewiórka']],
  ['🦔', ['jeż']],
  ['🐺', ['wilk']],
  ['🦌', ['jeleń']],

  ['🕷️', ['pająk']],
  ['🧹', ['sprzątać']],
  ['🤝', ['pomagać']],

  ['🔢', ['liczyć']],
  ['❓', ['pytać']],
  ['🙋', ['odpowiadać']],
  ['🛒', ['kupować']],
  ['😂', ['śmiać się']],
  ['😭', ['płakać']],
  ['👀', ['patrzeć']],

  ['⚡', ['szybki']],

  ['🥱', ['zmęczony']],

  ['🥤', ['spragniony']],
]

function normalize(value: string) {
  return value
    .trim()
    .toLocaleLowerCase('pl-PL')
    .replace(/[.!?,;:]/g, '')
}

// Emoji for words from the JSON dictionary; the lists below stay as a fallback for inflected forms and synonyms.
const fromFile = new Map(dictionary.map(item => [normalize(item.pl), item.emoji]))

export function emojiForPolishWord(value: string): string | undefined {
  const word = normalize(value)
  if (!word) return undefined
  /*
   * The dictionary file has the last word, including when it says a word gets no icon at all. Every icon
   * belongs to exactly one word now, so the words that lost the icon they used to share are stored with
   * an empty one — and without this check they would simply fall through to the groups below and get it
   * back. The groups stay as a fallback for anything the child types that is not in the dictionary.
   */
  if (fromFile.has(word)) return fromFile.get(word) || undefined
  const exact = groups.find(([, words]) => words.includes(word))
  if (exact) return exact[0]
  const partial = groups.find(([, words]) => words.some(item => word.startsWith(`${item} `) || word.endsWith(` ${item}`)))
  return partial?.[0]
}
