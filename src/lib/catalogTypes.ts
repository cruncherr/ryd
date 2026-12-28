/** Skrócony opis produktu dla przeglądarki: podpowiedzi wyszukiwarki i ulubione. */
export type CatalogItem = {
  id: number
  title: string
  category: string
  href: string
  price: number
  /** Cena zależy od tkaniny — pokazujemy „od”. */
  from: boolean
  regular: number | null
  lowest30: number | null
  imageUrl: string | null
  imageAlt: string
  colorCount: number
  unavailable: boolean
  keywords: string
}

export type CatalogIndex = {
  items: CatalogItem[]
  categories: Array<{ title: string; href: string; count: number }>
}

/** Adres skróconego katalogu (patrz app/(frontend)/szukaj/katalog/route.ts). */
export const CATALOG_URL = '/szukaj/katalog'
