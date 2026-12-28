/**
 * Wyszukiwarka sklepu. Działa na małej liście całej oferty, więc odpowiada od razu po każdej literze.
 * Rozumie brak polskich znaków („lozko”), odmianę („fotele”, „zielona”) i potoczne nazwy („kanapa”, „rogówka”).
 */

export type SearchDoc = {
  title: string
  category: string
  /** Kolory, tkaniny, pomieszczenia i cechy — trafienia liczą się mniej niż w nazwie. */
  keywords: string
}

export function normalizeText(value: string): string {
  return value
    .toLocaleLowerCase('pl')
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9.]+/g, ' ')
    .trim()
}

/** Potoczne nazwy → słowa używane w sklepie. */
const SYNONYMS: Record<string, string[]> = {
  kanapa: ['sofa'],
  wersalka: ['sofa'],
  tapczan: ['lozko', 'sofa'],
  rogowka: ['naroznik'],
  rogowy: ['naroznik'],
  szezlong: ['naroznik'],
  loze: ['lozko'],
  taboret: ['pufa', 'hoker'],
  podnozek: ['podnozek', 'pufa'],
  puf: ['pufa'],
  puff: ['pufa'],
  siedzisko: ['lawka'],
  jasiek: ['poduszka'],
  jaski: ['poduszka'],
  stol: ['stol', 'stolik'],
  lawa: ['stolik'],
  barowy: ['hoker'],
  barowe: ['hoker'],
  uszak: ['uszak', 'fotel'],
  aksamit: ['welur'],
  velvet: ['welur'],
  bukla: ['boucle'],
  buble: ['boucle'],
  tapicerka: ['panele'],
  zaglowek: ['panele', 'lozko'],
  korytarz: ['przedpokoj'],
  pokoj: ['salon'],
}

/** Rdzeń słowa: bez końcówki, która zmienia się w odmianie. */
function stem(word: string): string {
  if (/\d/.test(word) || word.length <= 3) return word
  return word.slice(0, word.length <= 5 ? word.length - 1 : word.length - 2)
}

function wordScore(word: string, doc: { title: string[]; category: string[]; keywords: string[] }): number {
  const root = stem(word)
  const hit = (words: string[]) => words.some((item) => item.startsWith(root))
  if (doc.title.some((item) => item.startsWith(word))) return 12
  if (hit(doc.title)) return 9
  if (hit(doc.category)) return 7
  if (hit(doc.keywords)) return 3
  return 0
}

/** Zwraca pasujące pozycje od najtrafniejszej. Każde słowo zapytania musi pasować. */
export function searchDocs<T extends SearchDoc>(docs: T[], query: string): T[] {
  const words = normalizeText(query).split(' ').filter((word) => word.length > 0 && !['do', 'na', 'i', 'z', 'w', 'dla', 'x'].includes(word))
  if (words.length === 0) return []

  const scored = docs.flatMap((doc, index) => {
    const parts = {
      title: normalizeText(doc.title).split(' '),
      category: normalizeText(doc.category).split(' '),
      keywords: normalizeText(doc.keywords).split(' '),
    }
    let total = 0
    for (const word of words) {
      const alternatives = [word, ...(SYNONYMS[word] ?? [])]
      const best = Math.max(...alternatives.map((item) => wordScore(item, parts)))
      if (best === 0) return []
      total += best
    }
    return [{ doc, total, index }]
  })

  return scored.sort((a, b) => b.total - a.total || a.index - b.index).map((item) => item.doc)
}

/** Nazwa rodziny koloru dla próbki — żeby „zielony fotel” znalazł fotel w butelkowej zieleni. */
export function colorFamily(hex: string): string | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!match?.[1]) return null
  const value = parseInt(match[1], 16)
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => channel / 255) as [number, number, number]
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const light = (max + min) / 2
  const chroma = max - min
  if (chroma < 0.06) return light > 0.85 ? 'biały' : light < 0.2 ? 'czarny' : 'szary'
  const hue = ((max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4) * 60) % 360
  const saturation = chroma / (1 - Math.abs(2 * light - 1))
  if (hue >= 15 && hue < 65 && light > 0.62 && saturation < 0.5) return light > 0.8 ? 'kremowy' : 'beżowy'
  if (hue < 15 || hue >= 330) return light > 0.45 ? 'różowy' : 'czerwony bordowy'
  if (hue < 45) return light < 0.35 ? 'brązowy' : 'karmelowy brązowy'
  if (hue < 70) return light < 0.4 ? 'oliwkowy zielony' : 'żółty miodowy'
  if (hue < 170) return 'zielony'
  if (hue < 260) return light < 0.25 ? 'granatowy niebieski' : 'niebieski'
  return 'fioletowy'
}
