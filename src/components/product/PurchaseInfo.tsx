import { CreditCard, MessageCircle, RotateCcw, Tag, Truck } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { freeShippingFrom, shippingCostFor } from '@/lib/cart/totals'
import { LEGAL_SLUGS } from '@/lib/constants'
import { formatPLN } from '@/lib/money'
import { paymentSummary } from '@/lib/payments/labels'
import type { Setting, ShippingMethod } from '@/payload-types'

function Row({ icon, title, text }: { icon: ReactNode; title: ReactNode; text?: ReactNode }) {
  return (
    <li className="flex gap-3.5 py-3.5">
      <span aria-hidden="true" className="mt-0.5 text-ink-soft">
        {icon}
      </span>
      <div className="text-sm">
        <p className="font-medium">{title}</p>
        {text && <p className="mt-0.5 text-ink-soft">{text}</p>}
      </div>
    </li>
  )
}

type Props = {
  settings: Setting
  shippingMethods: ShippingMethod[]
  /** Końcówka adresu produktu — formularz kontaktowy dopisze, którego mebla dotyczy pytanie. */
  productSlug?: string
  /** Mebel można zamówić w tkaninie z próbnika — wtedy zwrot dotyczy tylko koloru ze zdjęć. */
  customFabrics?: boolean
  /** Cena produktu — od niej zależy, czy dostawa jest już darmowa. */
  price: number
  /** Rabat na każdy kolejny produkt w procentach (0 — wyłączony). */
  extraItemPercent?: number
}

/** Krótkie odpowiedzi na pytania przed zakupem: dostawa, zwrot, płatność, kontakt. */
export function PurchaseInfo({ settings, shippingMethods, productSlug, customFabrics = false, price, extraItemPercent = 0 }: Props) {
  const cheapest = shippingMethods.reduce<number | null>(
    (lowest, method) => {
      const cost = shippingCostFor(method, price)
      return lowest === null || cost < lowest ? cost : lowest
    },
    null,
  )
  const freeFrom = freeShippingFrom(shippingMethods)
  const payments = paymentSummary(settings, shippingMethods).map((label) => label.replace('płatność przy odbiorze', 'przy odbiorze'))

  return (
    <ul className="mt-8 divide-y divide-line border-y border-line">
      {cheapest !== null && (
        <Row
          icon={<Truck size={19} strokeWidth={1.5} />}
          text={
            <Link className="link-line" href={`/${LEGAL_SLUGS.delivery}`}>
              Jak dostarczamy meble
            </Link>
          }
          title={
            cheapest > 0
              ? `Dostawa od ${formatPLN(cheapest)}${freeFrom !== null ? `, darmowa przy zakupach od ${formatPLN(freeFrom)}` : ''}`
              : 'Darmowa dostawa'
          }
        />
      )}
      <Row
        icon={<RotateCcw size={19} strokeWidth={1.5} />}
        text={
          <Link className="link-line" href={`/${LEGAL_SLUGS.returns}`}>
            Zasady zwrotów i reklamacji
          </Link>
        }
        title={customFabrics ? '14 dni na zwrot mebla w kolorze ze zdjęć' : '14 dni na zwrot'}
      />
      {extraItemPercent > 0 && (
        <Row
          icon={<Tag size={19} strokeWidth={1.5} />}
          text="Rabat nalicza się sam w koszyku i nie obejmuje produktów w promocji"
          title={`Kupujesz więcej? Każdy kolejny produkt −${extraItemPercent}%`}
        />
      )}
      {payments.length > 0 && (
        <Row icon={<CreditCard size={19} strokeWidth={1.5} />} title={`Płatność: ${payments.join(', ')}`} />
      )}
      <Row
        icon={<MessageCircle size={19} strokeWidth={1.5} />}
        text={
          <Link className="link-line" href={productSlug ? `/kontakt?produkt=${encodeURIComponent(productSlug)}` : '/kontakt'}>
            Zapytaj o ten model
          </Link>
        }
        title="Masz pytanie? Chętnie doradzimy"
      />
    </ul>
  )
}
