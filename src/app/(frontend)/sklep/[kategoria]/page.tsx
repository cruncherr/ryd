import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ProductListing } from '@/components/product/ProductListing'
import { JsonLd } from '@/components/seo/JsonLd'
import { categoryPath } from '@/lib/catalog'
import { applyListing, facetViews, filterCounts, parseListing, parsePage, sortProducts } from '@/lib/listing'
import { pageMetadata } from '@/lib/metadata'
import { getRatingSummaries } from '@/lib/reviewData'
import { getCategories, getCategoryBySlug, getProducts, getSwatches, parseSort } from '@/lib/queries'
import { breadcrumbJsonLd, productListJsonLd } from '@/lib/seo'
import { NO_FABRICS, topicLinks } from '@/lib/topics'

export async function generateMetadata({ params }: PageProps<'/sklep/[kategoria]'>): Promise<Metadata> {
  const { kategoria } = await params
  const category = await getCategoryBySlug(kategoria)
  if (!category) return { title: 'Nie znaleziono kategorii' }

  return pageMetadata({ title: category.metaTitle?.trim() || category.title, description: category.description, path: categoryPath(category) })
}

export default async function CategoryPage({ params, searchParams }: PageProps<'/sklep/[kategoria]'>) {
  const { kategoria } = await params
  const category = await getCategoryBySlug(kategoria)
  if (!category) notFound()

  const query = await searchParams
  const sort = parseSort(query.sortuj)
  const state = parseListing(query)
  const [all, categories, swatches] = await Promise.all([getProducts({ categoryId: category.id, sort }), getCategories(), getSwatches()])
  const ratings = await getRatingSummaries()
  const products = sortProducts(applyListing(all, state), sort, ratings)

  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: 'Sklep', path: '/sklep' },
            { name: category.title, path: categoryPath(category) },
          ]),
          productListJsonLd(products, category.title),
        ]}
      />
      <ProductListing
        activeCategorySlug={category.slug}
        categories={categories}
        counts={filterCounts(all, state)}
        description={category.description}
        facets={facetViews(all, state)}
        ratings={ratings}
        page={parsePage(query.strona)}
        path={categoryPath(category)}
        products={products}
        sort={sort}
        state={state}
        swatches={NO_FABRICS.has(category.slug) ? [] : swatches}
        title={category.title}
        topics={topicLinks(category.slug, all)}
      />
    </>
  )
}
