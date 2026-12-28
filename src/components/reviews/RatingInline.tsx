import { cn } from '@/lib/cn'
import { formatAverage, reviewsLabel, type RatingSummary } from '@/lib/reviews'

import { Stars } from './Stars'

type Props = {
  summary: RatingSummary
  /** Odnośnik do sekcji opinii (np. „#opinie”) — na stronie produktu. */
  href?: string
  size?: number
  className?: string
}

/** Gwiazdki, średnia i liczba opinii w jednej linii — pod nazwą produktu i na kartach. */
export function RatingInline({ summary, href, size = 15, className }: Props) {
  if (summary.count === 0) return null
  const label = `Ocena ${formatAverage(summary.average)} na 5 — ${reviewsLabel(summary.count)}`
  const content = (
    <>
      <Stars size={size} value={summary.average} />
      <span aria-hidden="true" className="tabular font-medium text-ink">
        {formatAverage(summary.average)}
      </span>
      {!href && (
        <span aria-hidden="true" className="tabular text-ink-soft">
          ({summary.count})
        </span>
      )}
      <span className="sr-only">{label}</span>
    </>
  )
  const classes = cn('inline-flex items-center gap-1.5 text-sm', className)
  return href ? (
    <a className={cn(classes, 'group')} href={href}>
      {content}
      <span aria-hidden="true" className="link-line text-ink-soft group-hover:text-ink">
        {reviewsLabel(summary.count)}
      </span>
    </a>
  ) : (
    <span className={classes}>{content}</span>
  )
}
