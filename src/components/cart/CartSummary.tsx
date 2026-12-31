'use client'

import { AnimatedPrice } from '@/components/ui/AnimatedPrice'
import { computeDiscount } from '@/lib/cart/discounts'
import { cartSubtotal, type CartLine } from '@/lib/cart/store'
import { largestSize, type DeliveryFrom } from '@/lib/cart/totals'
import { cn } from '@/lib/cn'
import { formatPLN, sum } from '@/lib/money'

type Props = {
  lines: CartLine[]
  extraItemPercent: number
  /** Najtańsza dostawa dla każdego gabarytu. */
  delivery: DeliveryFrom
  className?: string
}

/** Podsumowanie koszyka: produkty, rabat na kolejne produkty i suma — wspólne dla szuflady i strony koszyka. */
export function CartSummary({ lines, extraItemPercent, delivery, className }: Props) {
  const subtotal = cartSubtotal(lines)
  const { discount } = computeDiscount(lines, { extraItemPercent })
  const total = sum([subtotal, -(discount?.amount ?? 0)])
  const shipping = delivery[largestSize(lines.filter((line) => !line.unavailable).map((line) => line.deliverySize))]

  return (
    <div className={className}>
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
        {shipping === null ? 'Dostawę doliczymy w następnym kroku.' : shipping > 0 ? `Dostawa od ${formatPLN(shipping)} za całe zamówienie. Wybierzesz ją w następnym kroku.` : 'Sposób dostawy wybierzesz w następnym kroku.'}
      </p>
    </div>
  )
}
