'use client'

import { AnimatedPrice } from '@/components/ui/AnimatedPrice'
import { computeDiscount } from '@/lib/cart/discounts'
import { cartSubtotal, type CartLine } from '@/lib/cart/store'
import { cn } from '@/lib/cn'
import { formatPLN, sum } from '@/lib/money'

type Props = {
  lines: CartLine[]
  extraItemPercent: number
  /** Próg darmowej dostawy (null — bez progu). */
  freeFrom: number | null
  className?: string
}

/** Podsumowanie koszyka: produkty, rabat na kolejne produkty i suma — wspólne dla szuflady i strony koszyka. */
export function CartSummary({ lines, extraItemPercent, freeFrom, className }: Props) {
  const subtotal = cartSubtotal(lines)
  const { discount } = computeDiscount(lines, { extraItemPercent })
  const total = sum([subtotal, -(discount?.amount ?? 0)])
  const missing = freeFrom !== null ? sum([freeFrom, -total]) : 0

  return (
    <div className={className}>
      {freeFrom !== null && subtotal > 0 && (
        <div className="mb-4 text-sm">
          <p>
            {missing > 0 ? (
              <>
                Do darmowej dostawy brakuje <span className="tabular font-medium">{formatPLN(missing)}</span>
              </>
            ) : (
              <span className="font-medium text-success">Masz darmową dostawę</span>
            )}
          </p>
          <div aria-hidden="true" className="mt-2 h-1 overflow-hidden rounded-full bg-line">
            <div
              className="h-full w-full origin-left rounded-full bg-success transition-transform duration-500 ease-[var(--ease-out)]"
              style={{ transform: `scaleX(${Math.min(1, total / freeFrom)})` }}
            />
          </div>
        </div>
      )}
      {discount && (
        <dl className="mb-2.5 space-y-1.5 text-[0.9375rem]">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-ink-soft">Produkty</dt>
            <dd className="tabular">{formatPLN(subtotal)}</dd>
          </div>
          <div className="flex items-baseline justify-between gap-4 text-success">
            <dt>{discount.label}</dt>
            <dd className="tabular shrink-0">{formatPLN(-discount.amount)}</dd>
          </div>
        </dl>
      )}
      <div className="flex items-baseline justify-between">
        <p className={cn(discount ? 'font-medium' : 'text-ink-soft')}>{discount ? 'Razem' : 'Suma produktów'}</p>
        <AnimatedPrice className="text-xl font-medium" value={total} />
      </div>
      <p className="mt-1 text-sm text-ink-soft">
        {!discount && extraItemPercent > 0 ? `Każdy kolejny produkt w cenie regularnej kupisz ${extraItemPercent}% taniej. ` : ''}
        Sposób dostawy wybierzesz w następnym kroku.
      </p>
    </div>
  )
}
