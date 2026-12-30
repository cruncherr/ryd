import type { Metadata } from 'next'

import { ProductListing } from '@/components/product/ProductListing'
import { JsonLd } from '@/components/seo/JsonLd'
import { applyListing, facetViews, filterCounts, parseListing, parsePage, sortProducts } from '@/lib/listing'
import { pageMetadata } from '@/lib/metadata'
import { getRatingSummaries } from '@/lib/reviewData'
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
  const state = parseListing(query)
  const [all, categories, settings, swatches] = await Promise.all([getProducts({ sort }), getCategories(), getSettings(), getSwatches()])
  const ratings = await getRatingSummaries()
  const products = sortProducts(applyListing(all, state), sort, ratings)

  return (
    <>
      <JsonLd data={[breadcrumbJsonLd([{ name: 'Sklep', path: '/sklep' }]), productListJsonLd(products, 'Sklep')]} />
      <ProductListing
        categories={categories}
        counts={filterCounts(all, state)}
        description={settings.seo?.description || DEFAULT_DESCRIPTION}
        facets={facetViews(all, state)}
        ratings={ratings}
        page={parsePage(query.strona)}
        path="/sklep"
        products={products}
        sort={sort}
        state={state}
        swatches={swatches}
        title={state.filter === 'promocje' ? 'Promocje' : 'Sklep'}
      />
    </>
  )
}
