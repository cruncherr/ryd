import type { Metadata } from 'next'
import Link from 'next/link'

import { ProductCard } from '@/components/product/ProductCard'
import { SearchForm } from '@/components/search/SearchForm'
import { categoryPath } from '@/lib/catalog'
import { catalogItem } from '@/lib/catalogIndex'
import { getCategories, getProducts } from '@/lib/queries'
import { getRatingSummaries } from '@/lib/reviewData'
import { searchDocs } from '@/lib/search'
import { noOrphans, plural } from '@/lib/typography'

export const metadata: Metadata = {
  title: 'Szukaj',
  robots: { index: false, follow: true },
}

export default async function SearchPage({ searchParams }: PageProps<'/szukaj'>) {
  const { q } = await searchParams
  const query = ((Array.isArray(q) ? q[0] : q) ?? '').trim().slice(0, 80)
  const [all, categories, ratings] = await Promise.all([getProducts(), getCategories(), getRatingSummaries()])
  const byId = new Map(all.map((product) => [product.id, product]))
  const products = query ? searchDocs(all.map(catalogItem), query).flatMap((item) => byId.get(item.id) ?? []) : []

  return (
    <div className="shell pt-8 pb-20 md:pt-12 md:pb-28">
      <h1 className="display-1 text-[clamp(2.25rem,1.4rem+3.4vw,4rem)]">{query ? `Wyniki dla „${query}”` : 'Czego szukasz?'}</h1>
      <SearchForm className="mt-8 max-w-xl" defaultValue={query} />
      {query && (
        <p className="mt-5 text-ink-soft" role="status">
          {products.length > 0
            ? `${products.length} ${plural(products.length, 'produkt', 'produkty', 'produktów')}`
            : noOrphans('Nic nie znaleźliśmy. Spróbuj krótszego słowa, np. „fotel” albo „ławka”, lub zajrzyj do kategorii.')}
        </p>
      )}
      {products.length > 0 ? (
        <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-9 md:gap-x-6 md:gap-y-14 md:mt-10 lg:grid-cols-3">
          {products.map((product, index) => (
            <ProductCard
              dense
              eager={index < 3}
              headingLevel="h2"
              key={product.id}
              product={product}
              rating={ratings.get(product.id)}
              sizes="(min-width: 1024px) 31vw, 46vw"
            />
          ))}
        </div>
      ) : (
        <ul className="mt-8 flex flex-wrap gap-2">
          {categories.map((category) => (
            <li key={category.id}>
              <Link className="btn h-10 border border-line-strong px-4 text-sm hover:border-ink" href={categoryPath(category)}>
                {category.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
