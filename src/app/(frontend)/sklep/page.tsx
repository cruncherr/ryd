import type { Metadata } from 'next'

import { ProductListing } from '@/components/product/ProductListing'
import { JsonLd } from '@/components/seo/JsonLd'
import { applyFilter, filterCounts, parseFilter, sortByPrice } from '@/lib/listing'
import { pageMetadata } from '@/lib/metadata'
import { getCategories, getProducts, getSettings, getSwatches, parseSort } from '@/lib/queries'
import { breadcrumbJsonLd, productListJsonLd } from '@/lib/seo'

/** Wstęp na stronie sklepu: „Opis sklepu” z ustawień (Wyszukiwarki i analityka), a gdy go nie ma — tekst ogólny. */
const DEFAULT_DESCRIPTION = 'Meble tapicerowane wykonane starannie i wygodne na co dzień.'

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings()
  return pageMetadata({
    title: 'Sklep',
    description: settings.seo?.description || DEFAULT_DESCRIPTION,
    path: '/sklep',
  })
}

export default async function ShopPage({ searchParams }: PageProps<'/sklep'>) {
  const query = await searchParams
  const sort = parseSort(query.sortuj)
  const filter = parseFilter(query.filtr)
  const [all, categories, settings, swatches] = await Promise.all([getProducts({ sort }), getCategories(), getSettings(), getSwatches()])
  const products = sortByPrice(applyFilter(all, filter), sort)

  return (
    <>
      <JsonLd data={[breadcrumbJsonLd([{ name: 'Sklep', path: '/sklep' }]), productListJsonLd(products, 'Sklep')]} />
      <ProductListing
        categories={categories}
        counts={filterCounts(all)}
        description={settings.seo?.description || DEFAULT_DESCRIPTION}
        filter={filter}
        path="/sklep"
        products={products}
        sort={sort}
        swatches={swatches}
        title={filter === 'promocje' ? 'Promocje' : 'Sklep'}
      />
    </>
  )
}
