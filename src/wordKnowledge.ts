import dictionary from './data/dictionary.json'

export type WordMatch = { polish: string; english: string; category: string }

const entries: WordMatch[] = [
  { polish: 'pies', english: 'dog', category: 'Zwierzęta' },
  { polish: 'kot', english: 'cat', category: 'Zwierzęta' },
  { polish: 'mysz', english: 'mouse', category: 'Zwierzęta' },
  { polish: 'królik', english: 'rabbit', category: 'Zwierzęta' },
  { polish: 'lis', english: 'fox', category: 'Zwierzęta' },
  { polish: 'niedźwiedź', english: 'bear', category: 'Zwierzęta' },
  { polish: 'lew', english: 'lion', category: 'Zwierzęta' },
  { polish: 'tygrys', english: 'tiger', category: 'Zwierzęta' },
  { polish: 'koń', english: 'horse', category: 'Zwierzęta' },
  { polish: 'krowa', english: 'cow', category: 'Zwierzęta' },
  { polish: 'świnia', english: 'pig', category: 'Zwierzęta' },
  { polish: 'słoń', english: 'elephant', category: 'Zwierzęta' },
  { polish: 'żyrafa', english: 'giraffe', category: 'Zwierzęta' },
  { polish: 'małpa', english: 'monkey', category: 'Zwierzęta' },
  { polish: 'ptak', english: 'bird', category: 'Zwierzęta' },
  { polish: 'ryba', english: 'fish', category: 'Zwierzęta' },
  { polish: 'jabłko', english: 'apple', category: 'Jedzenie' },
  { polish: 'gruszka', english: 'pear', category: 'Jedzenie' },
  { polish: 'banan', english: 'banana', category: 'Jedzenie' },
  { polish: 'pomarańcza', english: 'orange', category: 'Jedzenie' },
  { polish: 'truskawka', english: 'strawberry', category: 'Jedzenie' },
  { polish: 'arbuz', english: 'watermelon', category: 'Jedzenie' },
  { polish: 'chleb', english: 'bread', category: 'Jedzenie' },
  { polish: 'ser', english: 'cheese', category: 'Jedzenie' },
  { polish: 'mleko', english: 'milk', category: 'Jedzenie' },
  { polish: 'jajko', english: 'egg', category: 'Jedzenie' },
  { polish: 'ciasto', english: 'cake', category: 'Jedzenie' },
  { polish: 'ciastko', english: 'cookie', category: 'Jedzenie' },
  { polish: 'czekolada', english: 'chocolate', category: 'Jedzenie' },
  { polish: 'lody', english: 'ice cream', category: 'Jedzenie' },
  { polish: 'woda', english: 'water', category: 'Jedzenie' },
  { polish: 'marchewka', english: 'carrot', category: 'Jedzenie' },
  { polish: 'dom', english: 'house', category: 'Dom' },
  { polish: 'pokój', english: 'room', category: 'Dom' },
  { polish: 'okno', english: 'window', category: 'Dom' },
  { polish: 'drzwi', english: 'door', category: 'Dom' },
  { polish: 'krzesło', english: 'chair', category: 'Dom' },
  { polish: 'stół', english: 'table', category: 'Dom' },
  { polish: 'łóżko', english: 'bed', category: 'Dom' },
  { polish: 'kuchnia', english: 'kitchen', category: 'Dom' },
  { polish: 'szkoła', english: 'school', category: 'Szkoła' },
  { polish: 'książka', english: 'book', category: 'Szkoła' },
  { polish: 'zeszyt', english: 'notebook', category: 'Szkoła' },
  { polish: 'ołówek', english: 'pencil', category: 'Szkoła' },
  { polish: 'długopis', english: 'pen', category: 'Szkoła' },
  { polish: 'plecak', english: 'backpack', category: 'Szkoła' },
  { polish: 'komputer', english: 'computer', category: 'Technologia' },
  { polish: 'telefon', english: 'phone', category: 'Technologia' },
  { polish: 'samochód', english: 'car', category: 'Pojazdy' },
  { polish: 'rower', english: 'bicycle', category: 'Pojazdy' },
  { polish: 'autobus', english: 'bus', category: 'Pojazdy' },
  { polish: 'pociąg', english: 'train', category: 'Pojazdy' },
  { polish: 'samolot', english: 'plane', category: 'Pojazdy' },
  { polish: 'statek', english: 'ship', category: 'Pojazdy' },
  { polish: 'mama', english: 'mother', category: 'Rodzina' },
  { polish: 'tata', english: 'father', category: 'Rodzina' },
  { polish: 'siostra', english: 'sister', category: 'Rodzina' },
  { polish: 'brat', english: 'brother', category: 'Rodzina' },
  { polish: 'babcia', english: 'grandmother', category: 'Rodzina' },
  { polish: 'dziadek', english: 'grandfather', category: 'Rodzina' },
  { polish: 'słońce', english: 'sun', category: 'Natura' },
  { polish: 'księżyc', english: 'moon', category: 'Natura' },
  { polish: 'drzewo', english: 'tree', category: 'Natura' },
  { polish: 'kwiat', english: 'flower', category: 'Natura' },
  { polish: 'deszcz', english: 'rain', category: 'Natura' },
  { polish: 'śnieg', english: 'snow', category: 'Natura' },
  { polish: 'czerwony', english: 'red', category: 'Kolory' },
  { polish: 'niebieski', english: 'blue', category: 'Kolory' },
  { polish: 'zielony', english: 'green', category: 'Kolory' },
  { polish: 'żółty', english: 'yellow', category: 'Kolory' },
  { polish: 'biały', english: 'white', category: 'Kolory' },
  { polish: 'czarny', english: 'black', category: 'Kolory' },
  { polish: 'biegać', english: 'run', category: 'Czynności' },
  { polish: 'czytać', english: 'read', category: 'Czynności' },
  { polish: 'pisać', english: 'write', category: 'Czynności' },
  { polish: 'jeść', english: 'eat', category: 'Czynności' },
  { polish: 'pić', english: 'drink', category: 'Czynności' },
  { polish: 'spać', english: 'sleep', category: 'Czynności' },
]

const schoolVocabulary: Record<string, Array<[string, string]>> = {
  Kolory: [
    ['różowy', 'pink'],
    ['fioletowy', 'purple'],
    ['pomarańczowy', 'orange'],
    ['brązowy', 'brown'],
    ['szary', 'grey'],
  ],
  Zwierzęta: [
    ['żaba', 'frog'],
    ['kaczka', 'duck'],
    ['kura', 'hen'],
    ['kurczak', 'chicken'],
    ['owca', 'sheep'],
    ['koza', 'goat'],
    ['chomik', 'hamster'],
    ['żółw', 'turtle'],
    ['rekin', 'shark'],
    ['delfin', 'dolphin'],
    ['motyl', 'butterfly'],
    ['pszczoła', 'bee'],
  ],
  Jedzenie: [
    ['pomidor', 'tomato'],
    ['ziemniak', 'potato'],
    ['ogórek', 'cucumber'],
    ['sałata', 'lettuce'],
    ['zupa', 'soup'],
    ['ryż', 'rice'],
    ['makaron', 'pasta'],
    ['kanapka', 'sandwich'],
    ['sok', 'juice'],
    ['herbata', 'tea'],
    ['śniadanie', 'breakfast'],
    ['obiad', 'lunch'],
  ],
  Czynności: [
    ['chodzić', 'walk'],
    ['skakać', 'jump'],
    ['pływać', 'swim'],
    ['śpiewać', 'sing'],
    ['tańczyć', 'dance'],
    ['rysować', 'draw'],
    ['malować', 'paint'],
    ['słuchać', 'listen'],
    ['mówić', 'speak'],
    ['bawić się', 'play'],
    ['otwierać', 'open'],
    ['zamykać', 'close'],
    ['siedzieć', 'sit'],
    ['stać', 'stand'],
    ['myć', 'wash'],
    ['gotować', 'cook'],
  ],
  Szkoła: [
    ['gumka', 'rubber'],
    ['linijka', 'ruler'],
    ['nożyczki', 'scissors'],
    ['klej', 'glue'],
    ['piórnik', 'pencil case'],
    ['tablica', 'board'],
    ['nauczyciel', 'teacher'],
    ['uczeń', 'pupil'],
    ['lekcja', 'lesson'],
  ],
  Dom: [
    ['łazienka', 'bathroom'],
    ['sypialnia', 'bedroom'],
    ['salon', 'living room'],
    ['kanapa', 'sofa'],
    ['szafa', 'wardrobe'],
    ['lampa', 'lamp'],
    ['lodówka', 'fridge'],
    ['telewizor', 'television'],
    ['ogród', 'garden'],
  ],
  Ubrania: [
    ['koszulka', 'T-shirt'],
    ['spodnie', 'trousers'],
    ['sukienka', 'dress'],
    ['spódnica', 'skirt'],
    ['sweter', 'jumper'],
    ['kurtka', 'jacket'],
    ['buty', 'shoes'],
    ['skarpetki', 'socks'],
    ['czapka', 'hat'],
    ['szalik', 'scarf'],
  ],
  Ciało: [
    ['głowa', 'head'],
    ['włosy', 'hair'],
    ['twarz', 'face'],
    ['oko', 'eye'],
    ['ucho', 'ear'],
    ['nos', 'nose'],
    ['usta', 'mouth'],
    ['ząb', 'tooth'],
    ['ręka', 'hand'],
    ['noga', 'leg'],
    ['stopa', 'foot'],
  ],
  Pogoda: [
    ['chmura', 'cloud'],
    ['wiatr', 'wind'],
    ['burza', 'storm'],
    ['tęcza', 'rainbow'],
    ['gorąco', 'hot'],
    ['zimno', 'cold'],
  ],
  Rodzina: [
    ['rodzina', 'family'],
    ['ciocia', 'aunt'],
    ['wujek', 'uncle'],
    ['kuzyn', 'cousin'],
    ['kuzynka', 'cousin'],
  ],
}

const everydayVocabulary: Record<string, Array<[string, string]>> = {
  Jedzenie: [
    ['spaghetti', 'spaghetti'],
    ['spaghettini', 'spaghettini'],
    ['pączek', 'doughnut'],
    ['bułka', 'roll'],
    ['masło', 'butter'],
    ['szynka', 'ham'],
    ['kiełbasa', 'sausage'],
    ['kurczak', 'chicken'],
    ['mięso', 'meat'],
    ['frytki', 'chips'],
    ['naleśnik', 'pancake'],
    ['gofr', 'waffle'],
    ['cukierek', 'sweet'],
    ['lizak', 'lollipop'],
    ['miód', 'honey'],
    ['dżem', 'jam'],
    ['cebula', 'onion'],
    ['czosnek', 'garlic'],
    ['kukurydza', 'corn'],
    ['fasola', 'beans'],
    ['brzoskwinia', 'peach'],
    ['ananas', 'pineapple'],
    ['malina', 'raspberry'],
    ['winogrona', 'grapes'],
  ],
  Zwierzęta: [
    ['papuga', 'parrot'],
    ['paw', 'peacock'],
    ['indyk', 'turkey'],
    ['gęś', 'goose'],
    ['wiewiórka', 'squirrel'],
    ['jeż', 'hedgehog'],
    ['wilk', 'wolf'],
    ['jeleń', 'deer'],
    ['mrówka', 'ant'],
    ['pająk', 'spider'],
    ['ślimak', 'snail'],
    ['biedronka', 'ladybird'],
  ],
  Czynności: [
    ['sprzątać', 'clean'],
    ['pomagać', 'help'],
    ['uczyć się', 'learn'],
    ['liczyć', 'count'],
    ['pytać', 'ask'],
    ['odpowiadać', 'answer'],
    ['kupować', 'buy'],
    ['jeździć', 'ride'],
    ['latać', 'fly'],
    ['budzić się', 'wake up'],
    ['śmiać się', 'laugh'],
    ['płakać', 'cry'],
    ['patrzeć', 'look'],
    ['widzieć', 'see'],
    ['słyszeć', 'hear'],
    ['lubić', 'like'],
    ['chcieć', 'want'],
    ['mieć', 'have'],
  ],
  Przymiotniki: [
    ['duży', 'big'],
    ['mały', 'small'],
    ['długi', 'long'],
    ['krótki', 'short'],
    ['wysoki', 'tall'],
    ['niski', 'short'],
    ['szybki', 'fast'],
    ['wolny', 'slow'],
    ['ładny', 'pretty'],
    ['nowy', 'new'],
    ['stary', 'old'],
    ['dobry', 'good'],
    ['zły', 'bad'],
    ['wesoły', 'happy'],
    ['smutny', 'sad'],
    ['zmęczony', 'tired'],
    ['głodny', 'hungry'],
    ['spragniony', 'thirsty'],
  ],
}

const dictionaries = Object.entries(everydayVocabulary).reduce(
  (result, [category, words]) => ({ ...result, [category]: [...(result[category] || []), ...words] }),
  { ...schoolVocabulary },
)
// The main dictionary lives in src/data/dictionary.json — easier to extend than the lists kept in code.
const fromFile: WordMatch[] = dictionary.map(item => ({ polish: item.pl, english: item.en, category: item.category }))
const allEntries = [
  ...entries,
  ...Object.entries(dictionaries).flatMap(([category, words]) => words.map(([polish, english]) => ({ polish, english, category }))),
  ...fromFile,
]

const normalize = (value: string) => value.trim().toLocaleLowerCase('pl-PL')

export function findWord(value: string): WordMatch | undefined {
  return allEntries.find(item => normalize(item.polish) === normalize(value))
}

export function closestPolishWord(value: string): WordMatch | undefined {
  const input = normalize(value)
  if (input.length < 3) return undefined
  const distance = (a: string, b: string) => {
    const row = Array.from({ length: b.length + 1 }, (_, i) => i)
    for (let i = 1; i <= a.length; i++) {
      let previous = row[0]
      row[0] = i
      for (let j = 1; j <= b.length; j++) {
        const saved = row[j]
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1))
        previous = saved
      }
    }
    return row[b.length]
  }
  return allEntries
    .map(item => ({ item, score: distance(input, normalize(item.polish)) }))
    .sort((a, b) => a.score - b.score)
    .find(result => result.score <= 2)?.item
}

/** Every Polish word the app can suggest — used by tests to guarantee each one has an icon. */
export function allPolishWords(): string[] {
  return [...new Set(allEntries.map(entry => entry.polish))]
}
