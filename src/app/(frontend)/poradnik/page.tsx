import type { Metadata } from 'next'

import { ArticleCard } from '@/components/content/ArticleCard'
import { JsonLd } from '@/components/seo/JsonLd'
import { Breadcrumbs } from '@/components/ui/Breadcrumbs'
import { pageMetadata } from '@/lib/metadata'
import { getArticles } from '@/lib/queries'
import { breadcrumbJsonLd } from '@/lib/seo'

const LEAD = 'Jak zmierzyć pokój, wybrać tkaninę i dobrać materac. Krótko i konkretnie, zanim wydasz pieniądze.'

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({ title: 'Poradnik: jak wybrać meble i materac', description: LEAD, path: '/poradnik' })
}

export default async function GuidePage() {
  const articles = await getArticles()
  return (
    <div className="shell pt-8 pb-20 md:pt-12 md:pb-28">
      <JsonLd data={breadcrumbJsonLd([{ name: 'Poradnik', path: '/poradnik' }])} />
      <Breadcrumbs items={[{ label: 'Strona główna', href: '/' }, { label: 'Poradnik' }]} />
      <header className="mt-8 max-w-3xl md:mt-10">
        <h1 className="display-1 text-[clamp(2.5rem,1.5rem+3.6vw,4.5rem)]">Poradnik</h1>
        <p className="lead mt-5">{LEAD}</p>
      </header>
      {articles.length === 0 ? (
        <p className="mt-12 text-ink-soft">Pierwsze porady pojawią się wkrótce.</p>
      ) : (
        <ul className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 md:mt-14 lg:grid-cols-3">
          {articles.map((article, index) => (
            <li key={article.id}>
              <ArticleCard article={article} eager={index < 3} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
