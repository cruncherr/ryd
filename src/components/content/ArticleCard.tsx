import Link from 'next/link'

import { ProductImage } from '@/components/ui/ProductImage'
import { articlePath, asMedia, imageAlt } from '@/lib/catalog'
import { noOrphans } from '@/lib/typography'
import type { Article } from '@/payload-types'

export const articleDate = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Warsaw' })

/** Wpis na liście poradnika. Bez zdjęcia zostaje sam tekst, bez pustej ramki. */
export function ArticleCard({ article, headingLevel: Heading = 'h2', eager = false }: { article: Article; headingLevel?: 'h2' | 'h3'; eager?: boolean }) {
  const image = asMedia(article.image)
  return (
    <article className="group relative flex h-full flex-col">
      {image?.url && (
        <div className="relative mb-4 aspect-[3/2] overflow-hidden rounded-[var(--radius-panel)] bg-stage">
          <ProductImage alt={imageAlt(image, article.title)} className="p-4" eager={eager} media={image} sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 92vw" />
        </div>
      )}
      <Heading className="text-xl leading-snug font-medium text-balance">
        <Link className="underline-offset-4 group-hover:underline after:absolute after:inset-0" href={articlePath(article)}>
          {noOrphans(article.title)}
        </Link>
      </Heading>
      <p className="mt-2 text-ink-soft">{noOrphans(article.lead)}</p>
    </article>
  )
}
