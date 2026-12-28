import type { PriceView } from '@/lib/catalog'
import { cn } from '@/lib/cn'
import { discountPercent, formatPLN } from '@/lib/money'

import { SaleCountdown } from './SaleCountdown'

type Props = {
  price: PriceView
  /** `card` — zwięźle na liście produktów; `full` — na stronie produktu, z informacją o najniższej cenie. */
  mode?: 'card' | 'full'
  note?: string | null
  /** Np. „od” — gdy cena zależy od wybranej tkaniny. */
  prefix?: string
  className?: string
}

export function Price({ price, mode = 'card', note, prefix, className }: Props) {
  const onSale = price.regular !== null

  if (mode === 'card') {
    return (
      <p className={cn('tabular flex flex-wrap items-baseline justify-end gap-x-2', className)}>
        {onSale && (
          <s className="text-sm text-ink-faint">
            <span className="sr-only">Cena regularna: </span>
            {formatPLN(price.regular ?? 0)}
          </s>
        )}
        <span className={cn('font-medium whitespace-nowrap', onSale && 'text-accent')}>
          {onSale && <span className="sr-only">Cena promocyjna: </span>}
          {prefix && <span className="mr-1 text-[0.8125rem] font-normal text-ink-soft">{prefix}</span>}
          {formatPLN(price.current)}
        </span>
      </p>
    )
  }

  return (
    <div className={cn('tabular', className)}>
      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={cn('text-[1.75rem] leading-none font-medium tracking-tight', onSale && 'text-accent')}>
          {onSale && <span className="sr-only">Cena promocyjna: </span>}
          {formatPLN(price.current)}
        </span>
        {onSale && (
          <>
            <s className="text-lg text-ink-faint">
              <span className="sr-only">Cena regularna: </span>
              {formatPLN(price.regular ?? 0)}
            </s>
            <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-white">
              −{discountPercent(price.regular ?? 0, price.current)}%
            </span>
          </>
        )}
      </p>
      <SaleDetails price={price} />
      {note && <p className="mt-1.5 text-sm text-ink-soft">{note}</p>}
    </div>
  )
}

export function LowestPrice({ value, className }: { value: number; className?: string }) {
  return <p className={cn('tabular text-xs text-ink-soft', className)}>Najniższa cena z 30 dni przed obniżką: {formatPLN(value)}</p>
}

/** Pod ceną promocyjną: oszczędność, najniższa cena z 30 dni (wymóg prawny) i termin promocji. */
export function SaleDetails({ price }: { price: PriceView }) {
  if (price.regular === null) return null
  const saving = price.regular - price.current
  return (
    <>
      {saving > 0 && (
        <p className="mt-2.5 text-[0.9375rem] font-medium text-accent">Oszczędzasz {formatPLN(saving)}</p>
      )}
      {price.lowest30 !== null && (
        <p className="mt-1 text-sm text-ink-soft">Najniższa cena z 30 dni przed obniżką: {formatPLN(price.lowest30)}</p>
      )}
      {price.saleEndsAt && <SaleCountdown className="mt-2" endsAt={price.saleEndsAt} />}
    </>
  )
}
