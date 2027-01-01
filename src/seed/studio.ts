/**
 * Zdjęcia studyjne: wizualizacje modeli odtworzone według zdjęć właściciela (tools/meble3d), wszystkie w tym samym
 * świetle i z tej samej perspektywy. Otwierają galerię, a prawdziwe zdjęcia mebla zostają zaraz za nimi.
 * Pliki: seed/media/<model>-studio-<ujęcie>.jpg, przy dodatkowym kolorze <model>-studio-<kolor>-<ujęcie>.jpg.
 */
import type { Furniture } from './furniture'

/**
 * Czy zdjęcia studyjne wchodzą do sklepu. Na razie nie: właściciel chce modele na prawdziwych zdjęciach.
 * Włączenie wymaga plików w seed/media i nowej aktualizacji danych, która dołoży je do galerii.
 */
export const STUDIO_LIVE: boolean = false

const SHOTS = {
  skos: 'widok pod kątem',
  skosl: 'widok pod kątem',
  przod: 'widok z przodu',
  tyl: 'widok z tyłu',
  detal: 'zbliżenie',
  spanie: 'po rozłożeniu do spania',
  pojemnik: 'z otwartym pojemnikiem na pościel',
  zaglowki: 'z podniesionymi zagłówkami',
  opuszczone: 'z opuszczonymi zagłówkami',
  relaks: 'z wysuniętym podnóżkiem',
} as const
type Shot = keyof typeof SHOTS
type Studio = {
  shots: Shot[]
  /** Pokaz funkcji: ta sama kamera, zmienia się tylko ustawienie mebla. */
  views?: Array<[shot: Shot, label: string, caption: string]>
  /** Dodatkowe kolory: nazwa koloru w sklepie → początek nazwy pliku i ujęcia. */
  colors?: Record<string, [file: string, shots: Shot[]]>
}

const ANGLED: Shot[] = ['skos', 'przod', 'detal']
const CORNER: Shot[] = ['skosl', 'przod', 'detal']
const CHAIR: Shot[] = ['skos', 'przod', 'tyl', 'detal']

export const STUDIO: Record<string, Studio> = {
  // --- Sofy ---
  retro: { shots: ANGLED, colors: { Petrol: ['petrol', ['skos', 'przod']] } },
  bianca: {
    shots: ['skos', 'przod', 'spanie', 'tyl'],
    views: [['skos', 'Sofa', 'Dwie duże poduchy i siedzisko wysunięte przed boki.'], ['spanie', 'Spanie', 'Siedzisko wyjeżdża do przodu i powstaje szerokie łóżko.'], ['tyl', 'Tył', 'Plecy są obite tą samą tkaniną.']],
  },
  verde: {
    shots: ['skos', 'przod', 'spanie', 'pojemnik', 'detal'],
    views: [['skos', 'Sofa', 'Dwie poduchy i pikowane siedzisko.'], ['spanie', 'Spanie', 'Siedzisko wysuwa się do przodu i tworzy równą powierzchnię.'], ['pojemnik', 'Pojemnik', 'Pościel chowasz pod oparciem.']],
  },
  perla: {
    shots: ['skos', 'przod', 'spanie', 'pojemnik', 'detal'],
    views: [['skos', 'Sofa', 'Dwie pikowane poduchy oparcia.'], ['spanie', 'Spanie', 'Po zdjęciu poduch siedzisko wysuwa się do przodu.'], ['pojemnik', 'Pojemnik', 'Miejsce na pościel jest pod oparciem.']],
  },
  solara: {
    shots: ['skos', 'przod', 'spanie', 'pojemnik'],
    views: [['skos', 'Sofa', 'Trzy miejsca i trzy osobne poduchy.'], ['spanie', 'Spanie', 'Siedzisko wysuwa się do przodu na całą szerokość.'], ['pojemnik', 'Pojemnik', 'Duży schowek pod siedziskiem.']],
  },
  marina: {
    shots: ['skos', 'przod', 'opuszczone', 'detal'],
    views: [['skos', 'Wysokie oparcie', 'Zagłówki podniesione, głowa ma podparcie.'], ['opuszczone', 'Niskie oparcie', 'Zagłówki opuszczone, sofa wygląda lżej.']],
  },
  smeralda: { shots: ANGLED },
  cubo: { shots: ANGLED },
  azzurra: {
    shots: ['skos', 'przod', 'spanie', 'detal'],
    views: [['skos', 'Sofa', 'Wysokie, pikowane oparcie.'], ['spanie', 'Spanie', 'Oparcie opada i łączy się z siedziskiem.']],
  },
  rosalia: { shots: ANGLED },
  // --- Narożniki ---
  marco: { shots: ANGLED },
  luxor: {
    shots: ['skosl', 'przod', 'spanie', 'opuszczone', 'detal'],
    views: [['przod', 'Zagłówki wyżej', 'Podniesione dają oparcie dla głowy.'], ['opuszczone', 'Zagłówki niżej', 'Opuszczone, a oparcie wygląda lżej.'], ['spanie', 'Spanie', 'Dolna część wyjeżdża do przodu i zrównuje się z siedziskiem.']],
  },
  plasa: {
    shots: ['skosl', 'przod', 'spanie', 'detal'],
    views: [['skosl', 'Narożnik', 'Pikowane siedzisko i otwarty bok po prawej.'], ['spanie', 'Spanie', 'Dolna część wyjeżdża do przodu i zrównuje się z siedziskiem.']],
    colors: { Kobaltowy: ['kobalt', ['skosl', 'spanie']], Szarobrązowy: ['szary', ['skosl']] },
  },
  oceano: { shots: CORNER },
  'altezza-2': {
    shots: ['skosl', 'przod', 'zaglowki', 'detal'],
    views: [['skosl', 'Zagłówki niżej', 'Zagłówki opuszczone, linia oparcia jest równa.'], ['zaglowki', 'Zagłówki wyżej', 'Podniesione dają oparcie dla głowy.']],
  },
  fiorella: {
    shots: ['skosl', 'przod', 'spanie', 'opuszczone', 'detal'],
    views: [['przod', 'Zagłówki wyżej', 'Podnosisz je tam, gdzie siedzisz.'], ['opuszczone', 'Zagłówki niżej', 'Dwa miejsca do leżenia i siedzisko pośrodku.'], ['spanie', 'Spanie', 'Środek wysuwa się i wypełnia przestrzeń między bokami.']],
  },
  'monza-xl': {
    shots: ['skos', 'przod', 'opuszczone', 'detal'],
    views: [['przod', 'Zagłówki wyżej', 'Każdy podnosisz osobno.'], ['opuszczone', 'Zagłówki niżej', 'Niska, spokojna linia na co dzień.']],
  },
  crema: { shots: ['skosl', 'przod', 'tyl', 'detal'], views: [['skosl', 'Skos', 'Zaokrąglone, lekko odchylone podłokietniki.'], ['przod', 'Przód', 'Szezlong po lewej, trzy poduchy oparcia.'], ['tyl', 'Tył', 'Obity tą samą tkaniną.']] },
  corallo: { shots: ANGLED },
  basalto: { shots: ANGLED },
  notte: {
    shots: ['skosl', 'przod', 'zaglowki', 'detal'],
    views: [['przod', 'Niskie oparcie', 'Zagłówki opuszczone.'], ['zaglowki', 'Wysokie oparcie', 'Zagłówki podniesione, głowa ma podparcie.']],
  },
  modulo: { shots: CORNER },
  'auris-max': {
    shots: ['skos', 'przod', 'spanie', 'pojemnik', 'zaglowki', 'detal'],
    views: [['przod', 'Narożnik', 'Zagłówki opuszczone, szezlong po prawej.'], ['zaglowki', 'Zagłówki', 'Każdy podnosisz osobno, zależnie od tego, jak siedzisz.'], ['spanie', 'Spanie', 'Dolna część wyjeżdża i unosi się do poziomu siedziska: 200 × 130 cm.'], ['pojemnik', 'Pojemnik', 'Siedzisko szezlonga unosi się na podnośnikach.']],
  },
  'velaro-grand': {
    shots: ['skosl', 'przod', 'spanie', 'opuszczone', 'detal'],
    views: [['przod', 'Zagłówki wyżej', 'Dwa podniesione, każdy ustawiasz osobno.'], ['opuszczone', 'Zagłówki niżej', 'Spokojna, równa linia oparcia.'], ['spanie', 'Spanie', 'Miejsce do spania 200 × 130 cm.']],
  },
  'torino-max': {
    shots: ['skosl', 'przod', 'spanie', 'opuszczone', 'detal'],
    views: [['skosl', 'Narożnik', 'Szezlong po lewej, zagłówki podniesione tam, gdzie siedzisz.'], ['opuszczone', 'Zagłówki niżej', 'Równa linia oparcia na co dzień.'], ['spanie', 'Spanie', 'Dolna część wyjeżdża i unosi się do poziomu siedziska: 200 × 130 cm.']],
  },
  'modena-lux': {
    shots: ['skosl', 'przod', 'opuszczone', 'detal'],
    views: [['przod', 'Zagłówki wyżej', 'Szezlong po lewej, prosty bok po prawej.'], ['opuszczone', 'Zagłówki niżej', 'Wszystkie opuszczone, oparcie jest równe.']],
  },
  'bergamo-xl': {
    shots: ['skosl', 'przod', 'spanie', 'opuszczone', 'detal'],
    views: [['przod', 'Narożnik', 'Zagłówki ustawiasz tak, jak lubisz.'], ['opuszczone', 'Zagłówki niżej', 'Wszystkie opuszczone.'], ['spanie', 'Spanie', 'Siedzisko wysuwasz za pętlę i unosisz do góry.']],
  },
  lunaro: { shots: CORNER },
  // --- Łóżka ---
  savona: {
    shots: ['skos', 'przod', 'pojemnik', 'detal'],
    views: [['skos', 'Łóżko', 'Zagłówek w ramie i pionowe panele.'], ['pojemnik', 'Pojemnik', 'Stelaż unosi się na podnośnikach i zostaje w górze.']],
  },
  ravenna: { shots: ANGLED },
  quadro: { shots: ANGLED },
  cremona: { shots: ANGLED },
  luna: { shots: ANGLED },
  // --- Fotele i krzesła ---
  varsovia: { shots: CHAIR, views: [['skos', 'Przód', 'Odchylone oparcie i drewniane podłokietniki.'], ['tyl', 'Tył', 'Plecy są obite tą samą tkaniną.']] },
  contessa: { shots: ANGLED },
  comodo: { shots: ['skos', 'przod', 'relaks', 'detal'], views: [['skos', 'Fotel', 'Podnóżek schowany pod siedziskiem.'], ['relaks', 'Relaks', 'Podnóżek wysunięty, nogi odpoczywają wyżej.']] },
  trapani: { shots: CHAIR, colors: { Różowy: ['rozowy', ['skos', 'przod', 'detal']] } },
  conca: { shots: CHAIR },
  regina: { shots: CHAIR },
  mezza: { shots: CHAIR },
}

const file = (stem: string, shot: Shot, color?: string) => `${stem}-studio-${color ? `${color}-` : ''}${shot}`

/** Zdjęcia studyjne jednego koloru, gotowe do ustawienia na początku galerii. */
export function studioPhotos(stem: string, title: string, color: string, first: boolean): Array<{ file: string; alt: string }> {
  if (!STUDIO_LIVE) return []
  const studio = STUDIO[stem]
  const [name, shots] = studio?.colors?.[color] ?? [undefined, first ? (studio?.shots ?? []) : []]
  return shots.map((shot) => ({ file: file(stem, shot, name), alt: `${title}, ${color.toLowerCase()}: wizualizacja, ${SHOTS[shot]}` }))
}

/** Które prawdziwe zdjęcie pokazuje to samo co ujęcie studyjne; szukamy po opisie zdjęcia. */
const ON_PHOTO: Partial<Record<Shot, RegExp>> = {
  przod: /widok z przodu/,
  tyl: /widok z tyłu/,
  spanie: /rozłożon[ya] do spania/,
  pojemnik: /otwartym pojemnikiem/,
  zaglowki: /podniesionymi zagłówkami/,
  opuszczone: /opuszczonymi zagłówkami/,
  relaks: /wysuniętym podnóżkiem/,
}

/** Pokaz funkcji na prawdziwych zdjęciach. Funkcji, której nie ma na żadnym zdjęciu, nie pokazujemy. */
export function photoViews(stem: string, photos: Array<{ file: string; alt: string }>): Furniture['views'] {
  const views = (STUDIO[stem]?.views ?? []).flatMap(([shot, label, caption], index) => {
    const pattern = ON_PHOTO[shot]
    const photo = photos.find(({ alt }) => pattern?.test(alt)) ?? (index === 0 ? photos[0] : undefined)
    return photo ? [{ file: photo.file, label, caption }] : []
  })
  return views.length > 1 ? views : undefined
}

export function studioViews(stem: string): Furniture['views'] {
  return STUDIO[stem]?.views?.map(([shot, label, caption]) => ({ file: file(stem, shot), label, caption }))
}

/** Meble, które były w sklepie przed ankietą: slug → początek nazwy plików. */
export const STUDIO_EARLIER: Record<string, string> = {
  'naroznik-auris-max': 'auris-max',
  'naroznik-velaro-grand': 'velaro-grand',
  'naroznik-torino-max': 'torino-max',
  'naroznik-monza-xl': 'monza-xl',
  'naroznik-bergamo-xl': 'bergamo-xl',
  'naroznik-modena-lux': 'modena-lux',
  'naroznik-lunaro': 'lunaro',
}

/** Zdjęcie główne strony startowej: ten sam narożnik co wcześniej, już w jednym stylu z resztą sklepu. */
export const STUDIO_HERO = { from: 'auris-max-11', to: 'auris-max-studio-skos' }
