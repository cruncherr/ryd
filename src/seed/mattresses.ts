import type { Product } from '@/payload-types'

import data from './mattresses.json'

/**
 * Materace pod własnymi nazwami sklepu, wyłącznie w rozmiarach od 1200 zł. Opisy, ceny i zdjęcia są własne;
 * układ warstw to wzór wypełnień dla dostawcy właściciela, dlatego przed uruchomieniem sklepu trzeba go z nim
 * potwierdzić i wpisać producenta (pilnuje tego lista przed startem). Dane leżą w `mattresses.json`;
 * rozmiar to [szerokość, długość, wysokość lub 0, dopłata], a `was` — adres produktu z poprzedniej wersji.
 */
export type Mattress = {
  slug: string
  was: string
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

/** Czyszczenie, użytkowanie i bezpieczeństwo — takie same dla każdego materaca. */
export const MATTRESS_TEXTS = {
  care: 'Pokrowiec zdejmij, rozpinając zamek, i pierz w 30 °C. Nie susz go w suszarce.\nUżywaj ochraniacza — łatwiej utrzymać materac w czystości.\nCo około trzy miesiące obróć materac.',
  usage: 'Rozpakuj materac w ciągu 30 dni od dostawy i daj mu dobę, żeby wrócił do pełnej grubości.\nPołóż go na stelażu z listwami. Przerwy między nimi nie powinny być większe niż 5–6 cm.\nNie kładź go na podłodze ani na pełnej płycie, bo od spodu nie odparuje.\nWietrz go przy każdej zmianie pościeli.',
  safety: 'Nie zbliżaj do otwartego ognia ani żarzących się papierosów.\nFolię z opakowania od razu wyrzuć albo schowaj przed dziećmi — grozi uduszeniem.',
}

export const mattressSizes = (item: Mattress): NonNullable<Product['sizes']> =>
  item.sizes.map(([width = 0, length = 0, height = 0, priceDelta = 0]) => ({ width, length, ...(height ? { height } : {}), priceDelta, available: true }))

const VISUALS = 'Zdjęcia to wizualizacje. Odcień pianek i wzór pokrowca mogą się nieco różnić.'

export const mattressMaterials = (item: Mattress): string => [item.materials, VISUALS].filter(Boolean).join('\n')

/** Do materaca proponujemy łóżka; sklep sam pokazuje tylko te w wybranym rozmiarze. */
export const MATTRESS_MATCHES = ['lozko-tapicerowane-molde-160x200', 'lozko-tapicerowane-ribe-140x200', 'lozko-tapicerowane-odense-180x200']

/** Przykładowe materace z wersji 6 i model, który zastępuje je w „Dobierz do kompletu” przy łóżkach. */
export const SAMPLE_MATTRESSES = ['materac-fjord-140x200', 'materac-fjord-160x200', 'materac-fjord-180x200']
export const BED_MATTRESS = 'materac-kieszeniowy-horsens'

/** Kategoria z wersji 9; nakładki kosztują mniej niż 1200 zł, więc zeszły ze sklepu. */
export const TOPPER_CATEGORY = 'nakladki-na-materac'

export const MATTRESS_CATEGORY_TEXT =
  'Materace kieszeniowe, piankowe i lateksowe do łóżek od 80 × 200 do 200 × 220 cm. Przy każdym widać wszystkie warstwy, twardość i cenę w Twoim rozmiarze.'

/** Opis kategorii z wersji 9 — podmieniamy tylko taki, którego nikt nie zmienił. */
export const MATTRESS_CATEGORY_TEXT_V9 =
  'Materace kieszeniowe, piankowe i lateksowe od łóżeczka 60 × 120 cm po łóżko 200 × 220 cm. Przy każdym widać wszystkie warstwy, twardość i cenę w Twoim rozmiarze.'

/** Tytuły w Google: tak, jak szukają klienci. Wpisujemy je tylko tam, gdzie pole jest puste. */
export const CATEGORY_META_TITLES: Record<string, string> = {
  sofy: 'Sofy rozkładane z funkcją spania i pojemnikiem',
  narozniki: 'Narożniki rozkładane z funkcją spania',
  fotele: 'Fotele tapicerowane i uszaki do salonu',
  lozka: 'Łóżka tapicerowane 140×200, 160×200 i 180×200',
  materace: 'Materace kieszeniowe, piankowe i lateksowe',
  krzesla: 'Krzesła tapicerowane do jadalni i hokery',
  'stoliki-i-stoly': 'Stoliki kawowe i stoły dębowe',
  pufy: 'Pufy tapicerowane i podnóżki',
  lawki: 'Ławki tapicerowane do przedpokoju i sypialni',
  'panele-scienne': 'Panele tapicerowane na ścianę',
  poduszki: 'Poduszki dekoracyjne na sofę i łóżko',
}
