'use client'

import { BadgeCheck } from 'lucide-react'
import { useState } from 'react'

import type { PublicReview } from '@/lib/reviewData'

import { Stars } from './Stars'

const dateFormat = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Warsaw' })
const PAGE = 5

/** Lista opinii od najnowszej; kolejne wczytują się przyciskiem, bez przeładowania strony. */
export function ReviewList({ reviews, storeName }: { reviews: PublicReview[]; storeName: string }) {
  const [shown, setShown] = useState(PAGE)
  const visible = reviews.slice(0, shown)

  return (
    <div>
      <ol className="divide-y divide-line border-y border-line">
        {visible.map((review) => (
          <li className="py-7" key={review.id}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Stars value={review.rating} />
              <span className="sr-only">Ocena {review.rating} na 5</span>
              {review.title && <p className="font-medium">{review.title}</p>}
            </div>
            <p className="mt-3 max-w-[68ch] whitespace-pre-line text-[0.9375rem] leading-relaxed text-ink">{review.body}</p>
            <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
              <span className="font-medium text-ink">{review.authorName}</span>
              <span className="inline-flex items-center gap-1 text-success">
                <BadgeCheck aria-hidden="true" size={15} strokeWidth={1.75} />
                Zweryfikowany zakup
              </span>
              <time dateTime={review.createdAt}>{dateFormat.format(new Date(review.createdAt))}</time>
            </p>
            {review.reply && (
              <div className="mt-4 max-w-[68ch] rounded-[var(--radius-field)] bg-stage px-4 py-3 text-[0.9375rem]">
                <p className="text-sm font-medium">Odpowiedź {storeName}</p>
                <p className="mt-1 whitespace-pre-line text-ink-soft">{review.reply}</p>
              </div>
            )}
          </li>
        ))}
      </ol>
      {reviews.length > shown && (
        <button
          className="btn mt-6 h-11 border border-line-strong px-5 text-[0.9375rem] hover:border-ink"
          onClick={() => setShown((count) => count + PAGE)}
          type="button"
        >
          Pokaż kolejne opinie ({reviews.length - shown})
        </button>
      )}
    </div>
  )
}
