import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { ProductListing } from '@/components/product/ProductListing'
import { JsonLd } from '@/components/seo/JsonLd'
import { categoryPath } from '@/lib/catalog'
import { applyListing, facetViews, filterCounts, parseListing, parsePage, sortProducts } from '@/lib/listing'
import { pageMetadata } from '@/lib/metadata'
import { getCategories, getCategoryBySlug, getProducts, getSwatches, parseSort, type ProductSort } from '@/lib/queries'
import { getRatingSummaries } from '@/lib/reviewData'
import { breadcrumbJsonLd, productListJsonLd } from '@/lib/seo'
import { findTopic, isSizeTopic, NO_FABRICS, topicLinks, topicPath, topicProducts } from '@/lib/topics'

const load = cache(async (kategoria: string, temat: string, sort?: ProductSort) => {
  const topic = findTopic(kategoria, temat)
  const category = topic ? await getCategoryBySlug(kategoria) : null
  if (!topic || !category) return null
  const everything = await getProducts({ categoryId: category.id, sort })
  const products = topicProducts(topic, everything)
  return products ? { topic, category, everything, products } : null
})

export async function generateMetadata({ params }: PageProps<'/sklep/[kategoria]/[temat]'>): Promise<Metadata> {
  const { kategoria, temat } = await params
  const found = await load(kategoria, temat)
  if (!found) return { title: 'Nie znaleziono strony' }
  return pageMetadata({ title: found.topic.title, description: found.topic.description, path: topicPath(found.topic) })
}

/** Część kategorii pod konkretne wyszukiwanie, np. „materace 160×200” (patrz lib/topics.ts). */
export default async function TopicPage({ params, searchParams }: PageProps<'/sklep/[kategoria]/[temat]'>) {
  const [{ kategoria, temat }, query] = await Promise.all([params, searchParams])
  const sort = parseSort(query.sortuj)
  const found = await load(kategoria, temat, sort)
  if (!found) notFound()

  const { topic, category, everything, products: all } = found
  const state = parseListing(query)
  const [categories, swatches, ratings] = await Promise.all([getCategories(), getSwatches(), getRatingSummaries()])
  const products = sortProducts(applyListing(all, state), sort, ratings)
  const path = topicPath(topic)

  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: 'Sklep', path: '/sklep' },
            { name: category.title, path: categoryPath(category) },
            { name: topic.title, path },
          ]),
          productListJsonLd(products, topic.title),
        ]}
      />
      <ProductListing
        activeCategorySlug={category.slug}
        categories={categories}
        counts={filterCounts(all, state)}
        description={topic.description}
        facets={facetViews(all, state).filter((facet) => !(facet.param === 'materac' && isSizeTopic(topic)))}
        mattress={isSizeTopic(topic) ? topic.slug : undefined}
        page={parsePage(query.strona)}
        path={path}
        products={products}
        ratings={ratings}
        sort={sort}
        state={state}
        swatches={NO_FABRICS.has(category.slug) ? [] : swatches}
        title={topic.title}
        topics={topicLinks(category.slug, everything).filter((link) => link.href !== path)}
      />
    </>
  )
}
