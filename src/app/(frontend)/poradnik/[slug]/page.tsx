import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ArticleCard, articleDate } from '@/components/content/ArticleCard'
import { ProductCard } from '@/components/product/ProductCard'
import { JsonLd } from '@/components/seo/JsonLd'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { ButtonLink } from '@/components/ui/Button'
import { RichText } from '@/components/ui/RichText'
import { articlePath, asCategory, asMedia, categoryPath } from '@/lib/catalog'
import { mediaShareImage, pageMetadata } from '@/lib/metadata'
import { getArticleBySlug, getArticles, getProductsByIds, getSettings } from '@/lib/queries'
import { getRatingSummaries } from '@/lib/reviewData'
import { articleJsonLd, breadcrumbJsonLd } from '@/lib/seo'
import { noOrphans } from '@/lib/typography'

export async function generateMetadata({ params }: PageProps<'/poradnik/[slug]'>): Promise<Metadata> {
  const { slug } = await params
  const article = await getArticleBySlug(slug)
  if (!article) return { title: 'Nie znaleziono wpisu' }
  return pageMetadata({
    title: article.metaTitle || article.title,
    description: article.metaDescription || article.lead,
    path: articlePath(article),
    image: mediaShareImage(asMedia(article.image), article.title),
    type: 'article',
  })
}

export default async function ArticlePage({ params }: PageProps<'/poradnik/[slug]'>) {
  const { slug } = await params
  const article = await getArticleBySlug(slug)
  if (!article) notFound()

  const productIds = (article.products ?? []).map((product) => (typeof product === 'object' ? product.id : product))
  const [settings, products, ratings, articles] = await Promise.all([getSettings(), productIds.length > 0 ? getProductsByIds(productIds) : [], getRatingSummaries(), getArticles()])
  const category = asCategory(article.category)
  const others = articles.filter((item) => item.id !== article.id).slice(0, 3)

  return (
    <div className="shell pt-8 pb-20 md:pt-12 md:pb-28">
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: 'Poradnik', path: '/poradnik' },
            { name: article.title, path: articlePath(article) },
          ]),
          articleJsonLd(article, settings),
        ]}
      />
      <Breadcrumbs items={[{ label: 'Strona główna', href: '/' }, { label: 'Poradnik', href: '/poradnik' }, { label: article.title }]} />

      <article>
        <header className="mt-8 max-w-3xl md:mt-10">
          <h1 className="display-2">{noOrphans(article.title)}</h1>
          <p className="lead mt-5">{noOrphans(article.lead)}</p>
          <p className="mt-4 text-sm text-ink-soft">
            <time dateTime={article.publishAt}>{articleDate.format(new Date(article.publishAt))}</time>
          </p>
        </header>
        <div className="mt-10 max-w-3xl md:mt-12">
          <RichText data={article.content} />
        </div>
        {category && (
          <p className="mt-10">
            <ButtonLink href={categoryPath(category)} size="lg" variant="brand">
              Zobacz: {category.title}
            </ButtonLink>
          </p>
        )}
      </article>

      {products.length > 0 && (
        <section aria-labelledby="produkty" className="mt-16 md:mt-20">
          <h2 className="display-3" id="produkty">
            Z tego wpisu
          </h2>
          <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:gap-x-6 lg:grid-cols-3">
            {products.slice(0, 6).map((product) => (
              <li key={product.id}>
                <ProductCard dense product={product} rating={ratings.get(product.id)} sizes="(min-width: 1024px) 30vw, 46vw" />
              </li>
            ))}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <section aria-labelledby="inne" className="mt-16 md:mt-20">
          <h2 className="display-3" id="inne">
            Inne porady
          </h2>
          <ul className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((item) => (
              <li key={item.id}>
                <ArticleCard article={item} headingLevel="h3" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
