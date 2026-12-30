import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ProductListing } from '@/components/product/ProductListing'
import { JsonLd } from '@/components/seo/JsonLd'
import { asCategory } from '@/lib/catalog'
import { applyListing, facetViews, filterCounts, parseListing, parsePage, sortProducts } from '@/lib/listing'
import { pageMetadata } from '@/lib/metadata'
import { getCategories, getProducts, getSwatches, parseSort } from '@/lib/queries'
import { getRatingSummaries } from '@/lib/reviewData'
import { findRoom, roomPath } from '@/lib/rooms'
import { breadcrumbJsonLd, productListJsonLd } from '@/lib/seo'

export async function generateMetadata({ params }: PageProps<'/pomieszczenie/[pokoj]'>): Promise<Metadata> {
  const room = findRoom((await params).pokoj)
  if (!room) return { title: 'Nie znaleziono strony' }
  return pageMetadata({ title: `${room.label} — meble`, description: room.lead, path: roomPath(room.value) })
}

/** Wszystko do jednego pomieszczenia: produkty z kategorii, które mają je zaznaczone w panelu. */
export default async function RoomPage({ params, searchParams }: PageProps<'/pomieszczenie/[pokoj]'>) {
  const room = findRoom((await params).pokoj)
  if (!room) notFound()

  const query = await searchParams
  const sort = parseSort(query.sortuj)
  const state = parseListing(query)
  const [everything, allCategories, swatches, ratings] = await Promise.all([getProducts({ sort }), getCategories(), getSwatches(), getRatingSummaries()])
  const categories = allCategories.filter((category) => category.rooms?.includes(room.value))
  if (categories.length === 0) notFound()

  const ids = new Set(categories.map((category) => category.id))
  const all = everything.filter((product) => ids.has(asCategory(product.category)?.id ?? -1))
  const products = sortProducts(applyListing(all, state), sort, ratings)
  const path = roomPath(room.value)

  return (
    <>
      <JsonLd data={[breadcrumbJsonLd([{ name: 'Sklep', path: '/sklep' }, { name: room.label, path }]), productListJsonLd(products, room.label)]} />
      <ProductListing
        all={{ label: 'Wszystko', href: path }}
        categories={categories}
        counts={filterCounts(all, state)}
        description={room.lead}
        facets={facetViews(all, state)}
        page={parsePage(query.strona)}
        path={path}
        products={products}
        ratings={ratings}
        sort={sort}
        state={state}
        swatches={swatches}
        title={room.label}
      />
    </>
  )
}
