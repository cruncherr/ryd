import type { Product } from '@/payload-types'

import data from './mattresses.json'

/**
 * Materace i nakładki producenta FDM. Rodzaj, warstwy, rozmiary i ceny pochodzą z jego oferty (grudzień 2026),
 * a opisy i zdjęcia są własne. Dane leżą w `mattresses.json`; rozmiar to [szerokość, długość, wysokość lub 0, dopłata].
 */
export type Mattress = {
  slug: string
  topper?: boolean
  title: string
  short: string
  description: string
  availability: Product['availability']
  lead: string
  heights: number[]
  price: number
  sizes: number[][]
  variants: Array<{ name: string; swatch: string; images: string[]; alt: string[] }>
  fillings: Array<{ part: string; material: string; density?: number }>
  specs: string[][]
  features: Array<{ title: string; text: string }>
  materials: string
  group: string
  order: number
}

export const MATTRESSES = data as Mattress[]

export const MATTRESS_MAKER = {
  name: 'FDM sp. z o.o. sp.k.',
  address: 'Aleje Jerozolimskie 56C, 00-803 Warszawa',
  email: 'sklep@fdm.pl',
}

const FIRE = 'Nie zbliżaj do otwartego ognia ani żarzących się papierosów.'
const FOIL = 'Folię z opakowania od razu wyrzuć albo schowaj przed dziećmi — grozi uduszeniem.'

const TEXTS = {
  mattress: {
    care: 'Pokrowiec zdejmij, rozpinając zamek, i pierz w 30 °C. Nie susz go w suszarce.\nUżywaj ochraniacza — łatwiej utrzymać materac w czystości.\nCo około trzy miesiące obróć materac.',
    usage: 'Rozpakuj materac w ciągu 30 dni od dostawy i daj mu dobę, żeby wrócił do pełnej grubości.\nPołóż go na stelażu z listwami. Przerwy między nimi nie powinny być większe niż 5–6 cm.\nNie kładź go na podłodze ani na pełnej płycie, bo od spodu nie odparuje.\nWietrz go przy każdej zmianie pościeli.',
    safety: `${FIRE}\n${FOIL}`,
  },
  kids: {
    care: 'Pokrowiec zdejmij, rozpinając zamek, i pierz w 30 °C. Nie susz go w suszarce.\nPod prześcieradło załóż nieprzemakalny ochraniacz.\nCo około trzy miesiące obróć materac.',
    usage: 'Rozpakuj materac w ciągu 30 dni od dostawy i daj mu dobę, żeby wrócił do pełnej grubości.\nPołóż go na stelażu z listwami. Przerwy między nimi nie powinny być większe niż 5–6 cm.\nNie kładź go na podłodze ani na pełnej płycie, bo od spodu nie odparuje.',
    safety: `Materac musi ściśle pasować do łóżeczka: szczelina przy bokach i szczytach nie może być większa niż 3 cm.\nPo włożeniu materaca sprawdź, czy barierka nadal jest dość wysoka.\n${FOIL}\n${FIRE}`,
  },
  folding: {
    care: 'Pokrowiec zdejmij, rozpinając zamek, i wypierz zgodnie z wszywką.\nKurz zbieraj miękką końcówką odkurzacza.',
    usage: 'Rozkładaj materac na czystej i suchej podłodze.\nPo nocy daj mu odparować, zanim go złożysz.\nTo miejsce do spania dla gości. Na co dzień wybierz materac na stelaż.',
    safety: `${FIRE}\n${FOIL}`,
  },
  topper: {
    care: 'Pokrowiec zdejmij, rozpinając zamek, i pierz w 30 °C. Nie susz go w suszarce.\nCo kilka tygodni obróć nakładkę, żeby zużywała się równo.',
    usage: 'Połóż nakładkę na materacu albo na rozłożonej sofie i przykryj prześcieradłem z gumką.\nWybierz rozmiar taki sam jak materac.\nWietrz ją przy każdej zmianie pościeli.',
    safety: `${FIRE}\n${FOIL}`,
  },
  pad: {
    care: 'Pierz zgodnie z wszywką i dobrze wysusz przed założeniem.\nPo praniu strzepnij, żeby włókno równo się ułożyło.',
    usage: 'Załóż nakładkę na materac i zaczep gumki na czterech rogach.\nNa wierzch daj prześcieradło.\nWybierz rozmiar taki sam jak materac.',
    safety: FIRE,
  },
} as const

const GROUP_TEXTS: Record<string, keyof typeof TEXTS> = { dzieciece: 'kids', skladane: 'folding', nakladki: 'topper', ochronne: 'pad' }

/** Czyszczenie, użytkowanie i bezpieczeństwo zależą od rodzaju, a nie od modelu. */
export const mattressTexts = (item: Mattress) => {
  const forKids = item.specs.some(([label, value]) => label === 'Przeznaczenie' && value?.includes('dziec'))
  const kind = GROUP_TEXTS[item.group] ?? 'mattress'
  return TEXTS[kind === 'kids' && !forKids ? 'mattress' : kind]
}

export const mattressSizes = (item: Mattress): NonNullable<Product['sizes']> =>
  item.sizes.map(([width = 0, length = 0, height = 0, priceDelta = 0]) => ({ width, length, ...(height ? { height } : {}), priceDelta, available: true }))

const VISUALS = 'Zdjęcia to wizualizacje. Odcień pianek i wzór pokrowca mogą się nieco różnić.'

export const mattressMaterials = (item: Mattress): string => [item.materials, VISUALS].filter(Boolean).join('\n')

/** Do materaca proponujemy ochronną nakładkę i łóżka; sklep sam pokazuje tylko te w wybranym rozmiarze. */
export const MATTRESS_MATCHES = ['nakladka-na-materac-kama', 'lozko-tapicerowane-molde-160x200', 'lozko-tapicerowane-ribe-140x200', 'lozko-tapicerowane-odense-180x200']

/** Przykładowe materace z wersji 6 i model, który zastępuje je w „Dobierz do kompletu” przy łóżkach. */
export const SAMPLE_MATTRESSES = ['materac-fjord-140x200', 'materac-fjord-160x200', 'materac-fjord-180x200']
export const BED_MATTRESS = 'materac-kieszeniowy-family'

export const TOPPER_CATEGORY = {
  title: 'Nakładki na materac',
  slug: 'nakladki-na-materac',
  description: 'Nakładka zmiękcza zbyt twardy materac, usztywnia zbyt miękki albo wyrównuje rozłożoną sofę. Od cienkich ochronnych po 9 cm pianki.',
  sortOrder: 36,
  rooms: ['sypialnia' as const],
}

export const MATTRESS_CATEGORY_TEXT =
  'Materace kieszeniowe, piankowe i lateksowe od łóżeczka 60 × 120 cm po łóżko 200 × 220 cm. Przy każdym widać wszystkie warstwy, twardość i cenę w Twoim rozmiarze.'

/** Tytuły w Google: tak, jak szukają klienci. Wpisujemy je tylko tam, gdzie pole jest puste. */
export const CATEGORY_META_TITLES: Record<string, string> = {
  sofy: 'Sofy rozkładane z funkcją spania i pojemnikiem',
  narozniki: 'Narożniki rozkładane z funkcją spania',
  fotele: 'Fotele tapicerowane i uszaki do salonu',
  lozka: 'Łóżka tapicerowane 140×200, 160×200 i 180×200',
  materace: 'Materace kieszeniowe, piankowe i lateksowe',
  'nakladki-na-materac': 'Nakładki na materac i na sofę',
  krzesla: 'Krzesła tapicerowane do jadalni i hokery',
  'stoliki-i-stoly': 'Stoliki kawowe i stoły dębowe',
  pufy: 'Pufy tapicerowane i podnóżki',
  lawki: 'Ławki tapicerowane do przedpokoju i sypialni',
  'panele-scienne': 'Panele tapicerowane na ścianę',
  poduszki: 'Poduszki dekoracyjne na sofę i łóżko',
}
