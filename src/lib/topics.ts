import { bedSize, specSays } from '@/lib/listing'
import type { Product } from '@/payload-types'

/**
 * Strony pod konkretne wyszukiwania, np. „materac kieszeniowy” albo „łóżko 160x200”. Każda ma własny adres,
 * tytuł i opis. Strona istnieje tylko wtedy, gdy naprawdę zawęża ofertę: ma co najmniej dwa produkty i mniej niż
 * cała kategoria — powtórzona lista nie pomaga ani klientowi, ani w wyszukiwarce.
 */

type Topic = { category: string; slug: string; title: string; label: string; description: string; test: (product: Product) => boolean }

export type TopicLink = { href: string; label: string }

const beds = (size: number): Topic => ({
  category: 'lozka',
  slug: `${size}x200`,
  title: `Łóżka tapicerowane ${size}×200`,
  label: `Łóżka ${size} × 200 cm`,
  description: `Łóżka z miękkim zagłówkiem na materac ${size} × 200 cm. Tkaninę wybierasz z próbnika, a pasujący materac dodasz na stronie łóżka.`,
  test: (product) => bedSize(product, size),
})

const mattressSize = (size: number, who: string): Topic => ({
  category: 'materace',
  slug: `${size}x200`,
  title: `Materace ${size}×200`,
  label: `Materace ${size} × 200 cm`,
  description: `Materace w rozmiarze ${size} × 200 cm ${who}. Przy każdym sprawdzisz twardość, wysokość i wypełnienie warstwa po warstwie.`,
  test: (product) => bedSize(product, size),
})

/** Rodzaj materaca czytamy z danych technicznych („Rodzaj”) i z tabeli wypełnienia. */
const madeOf = (product: Product, pattern: RegExp) =>
  (product.specs ?? []).some((spec) => /^rodzaj/i.test(spec.label) && pattern.test(spec.value)) || (product.fillings ?? []).some((row) => pattern.test(row.material ?? ''))

const mattressKind = (slug: string, name: string, pattern: RegExp, description: string): Topic => ({
  category: 'materace',
  slug,
  title: `Materace ${name}`,
  label: `Materace ${name}`,
  description,
  test: (product) => madeOf(product, pattern),
})

const SLEEPER = /funkcja spania/i
const STORAGE = /pojemnik/i

export const TOPICS: Topic[] = [
  { category: 'sofy', slug: 'z-funkcja-spania', title: 'Sofy z funkcją spania', label: 'Sofy z funkcją spania', description: 'Sofy, które rozkładasz do spania. Przy każdej podajemy dokładny wymiar miejsca do spania.', test: (product) => specSays(product, SLEEPER) },
  { category: 'sofy', slug: 'z-pojemnikiem', title: 'Sofy z pojemnikiem na pościel', label: 'Sofy z pojemnikiem', description: 'Sofy ze schowkiem na kołdrę i poduszki, żeby pościel nie zajmowała szafy.', test: (product) => specSays(product, STORAGE) },
  { category: 'narozniki', slug: 'z-funkcja-spania', title: 'Narożniki z funkcją spania', label: 'Narożniki z funkcją spania', description: 'Narożniki rozkładane do spania. Stronę szezlonga i tkaninę wybierasz przy zamówieniu.', test: (product) => specSays(product, SLEEPER) },
  { category: 'lozka', slug: 'z-pojemnikiem', title: 'Łóżka tapicerowane z pojemnikiem', label: 'Łóżka z pojemnikiem', description: 'Łóżka tapicerowane, które pod materacem mają miejsce na pościel i koce.', test: (product) => specSays(product, STORAGE) },
  ...[140, 160, 180].map(beds),
  mattressSize(80, 'do wąskich łóżek'),
  mattressSize(90, 'dla jednej osoby'),
  mattressSize(120, 'dla jednej osoby, która lubi dużo miejsca'),
  mattressSize(140, 'dla jednej osoby lub pary'),
  mattressSize(160, 'dla dwóch osób'),
  mattressSize(180, 'dla dwóch osób'),
  mattressSize(200, 'dla dwóch osób'),
  mattressKind('kieszeniowe', 'kieszeniowe', /kieszeniow/i, 'Każda sprężyna pracuje osobno, więc materac dopasowuje się do sylwetki i słabiej przenosi ruchy drugiej osoby.'),
  mattressKind('piankowe', 'piankowe', /piankow/i, 'Materace z samych pianek, bez sprężyn. Są ciche i lżejsze od sprężynowych.'),
  mattressKind('lateksowe', 'z lateksem', /lateks/i, 'Materace z warstwą lateksu, który sprężynuje i szybko wraca do kształtu.'),
  mattressKind('z-kokosem', 'z matą kokosową', /kokos/i, 'Mata kokosowa usztywnia materac, dlatego wybierają go osoby, które lubią twardsze podłoże.'),
  mattressKind('termoelastyczne', 'z pianką termoelastyczną', /termoelast|visco/i, 'Pianka termoelastyczna mięknie pod wpływem ciepła i powoli dopasowuje się do ciała.'),
]

/** Strona jednego rozmiaru, np. „materace 160 × 200 cm”. */
export const isSizeTopic = (topic: Pick<Topic, 'slug'>): boolean => /^\d+x\d+$/.test(topic.slug)

export const topicPath = (topic: Pick<Topic, 'category' | 'slug'>): string => `/sklep/${topic.category}/${topic.slug}`

/** Produkty tematu albo `null`, gdy strona byłaby pusta lub powtarzała całą kategorię. */
export function topicProducts(topic: Topic, products: Product[]): Product[] | null {
  const found = products.filter(topic.test)
  return found.length >= 2 && found.length < products.length ? found : null
}

export function findTopic(category: string, slug: string): Topic | null {
  return TOPICS.find((topic) => topic.category === category && topic.slug === slug) ?? null
}

/** Odnośniki do stron tematycznych, które mają teraz co pokazać. */
export function topicLinks(category: string, products: Product[]): TopicLink[] {
  return TOPICS.filter((topic) => topic.category === category && topicProducts(topic, products)).map((topic) => ({ href: topicPath(topic), label: topic.label }))
}
