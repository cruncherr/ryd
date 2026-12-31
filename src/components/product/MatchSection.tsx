'use client'

import { Check, Plus } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { Photo } from '@/components/ui/Photo'
import { AnimatedPrice } from '@/components/ui/AnimatedPrice'
import { buttonClass } from '@/components/ui/Button'
import { trackAddToCart } from '@/lib/analytics'
import { computeDiscount } from '@/lib/cart/discounts'
import { cartSubtotal, useCart, type CartLine } from '@/lib/cart/store'
import type { PriceView } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import {
  configForMatch,
  configLine,
  configuredPrice,
  hasConfigurator,
  isCustomMade,
  lineKey,
  matchingVariantIndex,
  resolveConfig,
  sizeFor,
  versionName,
  toLineConfig,
  type ConfigOptions,
  type SleepSize,
} from '@/lib/configurator'
import { CUSTOM_MADE_NOTE, type DeliverySize } from '@/lib/constants'
import { formatPLN, sum } from '@/lib/money'
import { noOrphans } from '@/lib/typography'

export type MatchProduct = {
  id: number
  slug: string
  title: string
  price: PriceView
  options: ConfigOptions
  variants: Array<{ id: string; name: string; fabricLinkId: number | null; thumbUrl: string | null }>
  /** Miejsce na materac w łóżku (albo stały rozmiar materaca). */
  sleep?: SleepSize | null
  deliverySize: DeliverySize
}

type Main = {
  line: Omit<CartLine, 'key' | 'quantity'>
  quantity: number
  fabric?: number
  color?: string
  fabricName: string | null
  sleep: SleepSize | null
  /** Główny produkt to materac w wybranym rozmiarze. */
  mattress: boolean
}

const withKey = (line: Omit<CartLine, 'key' | 'quantity'>, quantity: number): CartLine => ({
  ...line,
  quantity,
  key: lineKey(line.productId, line.variantId, line.config),
})

/** Pozycja koszyka dla pasującego produktu — w tkaninie wybranego mebla albo w kolorze ze zdjęć. */
function matchLine(match: MatchProduct, main: Main, follow: boolean | null): CartLine | null {
  // Materac i łóżko tworzą komplet tylko w tym samym rozmiarze.
  if (match.options.sizes?.length && main.sleep && !sizeFor(match.options, main.sleep)) return null
  if (main.mattress && match.sleep && (match.sleep.width !== main.sleep?.width || match.sleep.length !== main.sleep.length)) return null
  const source = { fabric: main.fabric, color: main.color, customMade: main.line.customMade, sleep: main.sleep }
  const resolved = resolveConfig(match.options, configForMatch(match.options, match.variants, source, follow))
  if (!resolved) return null
  const index = matchingVariantIndex(match.variants, resolved.fabric?.id, resolved.color?.name)
  const variant = match.variants[index >= 0 ? index : 0]
  if (!variant) return null
  return withKey(
    {
      productId: match.id,
      variantId: variant.id,
      config: hasConfigurator(match.options) ? toLineConfig(resolved) : undefined,
      title: match.title,
      variantName: configLine(resolved, versionName(resolved, match.variants, variant.name)),
      slug: match.slug,
      unitPrice: configuredPrice(match.price.current, resolved),
      imageUrl: variant.thumbUrl,
      customMade: isCustomMade(resolved, match.variants) || undefined,
      onSale: match.price.regular !== null || undefined,
      deliverySize: match.deliverySize,
    },
    1,
  )
}

/**
 * „Dobierz do kompletu”: klient zaznacza pasujące produkty i dodaje wszystko naraz.
 * Nic nie jest zaznaczone z góry — dodatkowe zakupy zawsze wymagają kliknięcia klienta.
 */
export function MatchSection({ main, matches, extraItemPercent }: { main: Main; matches: MatchProduct[]; extraItemPercent: number }) {
  const [selected, setSelected] = useState<number[]>([])
  const [follow, setFollow] = useState<boolean | null>(null)
  const add = useCart((state) => state.add)
  const openCart = useCart((state) => state.open)

  const mainLine = withKey(main.line, main.quantity)
  const items = matches.flatMap((match) => {
    const line = matchLine(match, main, follow)
    return line ? [{ match, line }] : []
  })
  if (items.length === 0) return null

  // Przełącznik tkaniny ma sens tylko wtedy, gdy cokolwiek zmienia.
  const sameFabric = items.filter(({ match }) => matchLine(match, main, true)?.key !== matchLine(match, main, false)?.key)
  const following = sameFabric.length > 0 && sameFabric.every(({ match, line }) => line.key === matchLine(match, main, true)?.key)

  const chosen = items.filter(({ match }) => selected.includes(match.id)).map(({ line }) => line)
  const lines = [mainLine, ...chosen]
  const discount = computeDiscount(lines, { extraItemPercent }).discount
  const total = sum([cartSubtotal(lines), -(discount?.amount ?? 0)])

  const addAll = () => {
    for (const { key: _key, quantity, ...line } of lines) {
      add(line, quantity)
      trackAddToCart({ id: line.productId, name: line.title, variant: line.variantName, price: line.unitPrice, quantity })
    }
    setSelected([])
    openCart()
  }

  return (
    <section aria-labelledby="komplet" className="shell mt-16 md:mt-24">
      <div className="rounded-[var(--radius-panel)] border border-line p-5 md:p-8">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <div>
            <h2 className="display-3" id="komplet">
              Dobierz do kompletu
            </h2>
            {extraItemPercent > 0 && (
              <p className="mt-2 text-[0.9375rem] text-ink-soft">
                {noOrphans(`Każdy kolejny produkt w cenie regularnej kupisz ${extraItemPercent}% taniej — rabat naliczy się sam.`)}
              </p>
            )}
          </div>
          {sameFabric.length > 0 && main.fabricName && (
            <label className="flex cursor-pointer items-center gap-3 text-[0.9375rem]">
              <input checked={following} className="peer sr-only" onChange={(event) => setFollow(event.target.checked)} type="checkbox" />
              <span
                aria-hidden="true"
                className="relative h-6 w-10 shrink-0 rounded-full bg-line-strong transition-colors duration-200 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:transition-transform after:duration-200 after:ease-out peer-checked:bg-brand peer-checked:after:translate-x-4 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink"
              />
              Wszystko w tkaninie {main.fabricName}
            </label>
          )}
        </div>

        <ul className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {items.map(({ match, line }) => {
            const checked = selected.includes(match.id)
            const saving = computeDiscount([mainLine, line], { extraItemPercent }).discount?.amount ?? 0
            return (
              <li
                className={cn(
                  'relative flex gap-4 rounded-2xl border p-3 transition-colors duration-150 has-focus-visible:border-ink sm:flex-col sm:gap-3',
                  checked ? 'border-ink bg-stage/50' : 'border-line hover:border-line-strong',
                )}
                key={match.id}
              >
                <span className="relative block aspect-[4/3] w-28 shrink-0 self-start overflow-hidden rounded-xl bg-stage sm:w-full">
                  {line.imageUrl && <Photo alt="" className="packshot" fill sizes="(min-width: 1280px) 280px, (min-width: 640px) 44vw, 112px" src={line.imageUrl} />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <Link className="relative z-10 line-clamp-2 w-fit pr-9 leading-snug font-medium hover:underline sm:pr-0" href={`/produkt/${match.slug}`}>
                    {match.title}
                  </Link>
                  <span className="mt-1 line-clamp-2 text-sm text-ink-soft">{line.variantName}</span>
                  {line.customMade && <span className="text-sm text-ink-soft">{CUSTOM_MADE_NOTE}</span>}
                  <span className="tabular mt-auto pt-2">
                    <span className={cn('font-medium', line.onSale && 'text-accent')}>{formatPLN(line.unitPrice)}</span>
                    {saving > 0 && <span className="block text-sm text-success">w komplecie taniej o {formatPLN(saving)}</span>}
                  </span>
                </span>
                {/* Pole wyboru rozciągnięte na całą kartę; odnośnik w nazwie leży nad nim. */}
                <label className="absolute inset-0 cursor-pointer rounded-2xl">
                  <input
                    checked={checked}
                    className="sr-only"
                    onChange={() => setSelected((current) => (checked ? current.filter((id) => id !== match.id) : [...current, match.id]))}
                    type="checkbox"
                  />
                  <span className="sr-only">Dodaj do kompletu: {match.title}</span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute top-3 right-3 grid size-8 place-items-center rounded-full transition-colors duration-150 sm:top-5 sm:right-5',
                      checked ? 'bg-ink text-paper' : 'bg-paper text-ink shadow-[0_1px_4px_rgb(28_26_24/0.2)]',
                    )}
                  >
                    {checked ? <Check size={16} strokeWidth={2.25} /> : <Plus size={16} strokeWidth={2} />}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>

        {chosen.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-t border-line pt-6">
            <p aria-live="polite">
              <span className="block text-sm text-ink-soft">
                {main.line.title} + {chosen.length} {chosen.length === 1 ? 'produkt' : chosen.length < 5 ? 'produkty' : 'produktów'}
              </span>
              <AnimatedPrice className="text-[1.625rem] leading-tight font-medium" value={total} />
              {discount && <span className="tabular ml-3 text-[0.9375rem] text-success">oszczędzasz {formatPLN(discount.amount)}</span>}
            </p>
            <button className={buttonClass({ size: 'lg', className: 'max-sm:w-full' })} onClick={addAll} type="button">
              Dodaj komplet do koszyka
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
