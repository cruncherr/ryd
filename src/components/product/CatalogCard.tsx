'use client'

import Link from 'next/link'

import { Photo } from '@/components/ui/Photo'
import { FavoriteButton } from '@/components/favorites/FavoriteButton'
import { LowestPrice, Price } from '@/components/ui/Price'
import type { CatalogItem } from '@/lib/catalogTypes'
import { discountPercent } from '@/lib/money'
import { noOrphans, plural } from '@/lib/typography'

/** Karta produktu ze skróconego katalogu — tam, gdzie listę zna dopiero przeglądarka (ulubione). */
export function CatalogCard({ item, sizes }: { item: CatalogItem; sizes: string }) {
  const badge = item.unavailable ? 'Chwilowo niedostępny' : item.regular !== null ? `−${discountPercent(item.regular, item.price)}%` : null
  return (
    <article className="group relative">
      <div className="stage aspect-[4/3]">
        {item.imageUrl && <Photo alt={item.imageAlt} className="packshot" fill quality={85} sizes={sizes} src={item.imageUrl} />}
        {badge && (
          <span
            className={`absolute top-2.5 left-2.5 rounded-full px-2 py-1 text-xs md:top-4 md:left-4 md:px-3 md:py-1.5 leading-none font-semibold ${item.unavailable ? 'bg-paper text-ink' : 'bg-accent text-white'}`}
          >
            {badge}
          </span>
        )}
      </div>
      <FavoriteButton className="absolute top-0.5 right-0.5 z-10 md:top-2 md:right-2" id={item.id} title={item.title} />
      <div className="mt-3 flex flex-wrap items-start justify-between gap-x-5 gap-y-1.5 md:mt-5 md:gap-y-2">
        <div className="min-w-0 flex-1 basis-48">
          <h2 className="display-4 line-clamp-3 max-md:text-[1.0625rem]">
            <Link
              className="outline-none after:absolute after:inset-0 after:rounded-[var(--radius-panel)] focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ink"
              href={item.href}
            >
              {noOrphans(item.title)}
            </Link>
          </h2>
          {item.colorCount > 0 && (
            <p className="mt-2 text-sm text-ink-soft">
              {item.colorCount} {plural(item.colorCount, 'kolor', 'kolory', 'kolorów')}
            </p>
          )}
        </div>
        <Price
          className="shrink-0 pt-0.5 text-[1.0625rem]"
          prefix={item.from ? 'od' : undefined}
          price={{ current: item.price, regular: item.regular, lowest30: item.lowest30, saleEndsAt: null }}
        />
      </div>
      {item.regular !== null && item.lowest30 !== null && <LowestPrice className="mt-1.5" value={item.lowest30} />}
    </article>
  )
}
