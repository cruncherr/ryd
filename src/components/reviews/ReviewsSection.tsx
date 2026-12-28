import type { PublicReview } from '@/lib/reviewData'
import { formatAverage, reviewsLabel, type RatingSummary } from '@/lib/reviews'
import { REVIEW_RULES_URL } from '@/lib/review/rules'
import { noOrphans } from '@/lib/typography'

import { ReviewList } from './ReviewList'
import { Stars } from './Stars'

type Props = {
  summary: RatingSummary
  reviews: PublicReview[]
  storeName: string
}

const VERIFICATION =
  'Opinie wystawiają wyłącznie osoby, które kupiły ten produkt w naszym sklepie — formularz jest dostępny na stronie ich zamówienia po wysyłce. Publikujemy wszystkie opinie zgodne z regulaminem, pozytywne i krytyczne.'

/** Opinie na stronie produktu: średnia z rozkładem ocen i lista opinii od najnowszej. */
export function ReviewsSection({ summary, reviews, storeName }: Props) {
  return (
    <section aria-labelledby="opinie-naglowek" className="shell scroll-mt-24 pb-8" id="opinie">
      <div className="grid gap-10 border-t border-line pt-14 md:pt-20 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-4">
          <h2 className="display-2" id="opinie-naglowek">
            Opinie klientów
          </h2>
          {summary.count > 0 ? (
            <div className="mt-6">
              <p className="flex items-end gap-3">
                <span className="font-display tabular text-[3.5rem] leading-none font-[340]">{formatAverage(summary.average)}</span>
                <span className="pb-1.5 text-ink-soft">na 5</span>
              </p>
              <Stars className="mt-3" size={20} value={summary.average} />
              <p className="mt-2 text-sm text-ink-soft">{reviewsLabel(summary.count)}</p>
              <dl className="mt-6 grid gap-1.5">
                {[5, 4, 3, 2, 1].map((stars) => {
                  const count = summary.distribution[stars - 1] ?? 0
                  return (
                    <div className="tabular grid grid-cols-[2.5rem_1fr_2rem] items-center gap-3 text-sm" key={stars}>
                      <dt className="text-ink-soft">{stars} ★</dt>
                      <dd aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-stage">
                        <span className="block h-full origin-left rounded-full bg-star" style={{ transform: `scaleX(${count / summary.count})` }} />
                      </dd>
                      <dd className="text-right text-ink-soft">
                        <span className="sr-only">{stars} gwiazdek: </span>
                        {count}
                      </dd>
                    </div>
                  )
                })}
              </dl>
            </div>
          ) : (
            <p className="lead mt-5 max-w-[40ch]">{noOrphans('Ten produkt nie ma jeszcze opinii.')}</p>
          )}
          <p className="mt-6 max-w-[42ch] text-[0.8125rem] text-ink-faint">
            {noOrphans(VERIFICATION)}{' '}
            <a className="underline underline-offset-2" href={REVIEW_RULES_URL}>
              Zasady opinii
            </a>
          </p>
        </div>
        <div className="min-w-0 lg:col-span-8">
          {reviews.length > 0 ? (
            <ReviewList reviews={reviews} storeName={storeName} />
          ) : (
            <div className="rounded-[var(--radius-panel)] bg-stage px-6 py-10 text-center md:py-14">
              <p className="display-4">Masz ten model u siebie?</p>
              <p className="mx-auto mt-2 max-w-[44ch] text-ink-soft">
                {noOrphans('Opinię wystawisz z odnośnika w e-mailu po dostawie albo na stronie swojego zamówienia.')}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
