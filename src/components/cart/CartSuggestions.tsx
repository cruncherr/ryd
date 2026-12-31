'use client'

import { Plus } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { Photo } from '@/components/ui/Photo'
import { trackAddToCart } from '@/lib/analytics'
import { suggestForCart } from '@/lib/cart/actions'
import { useCart, type CartLine } from '@/lib/cart/store'
import { formatPLN } from '@/lib/money'

type Props = { extraItemPercent: number; className?: string; onNavigate?: () => void }

/** „Pasuje do koszyka”: do trzech produktów dobranych do tego, co klient już wybrał. */
export function CartSuggestions({ extraItemPercent, className, onNavigate }: Props) {
  const lines = useCart((state) => state.lines)
  const add = useCart((state) => state.add)
  const [suggestions, setSuggestions] = useState<CartLine[]>([])

  const available = lines.filter((line) => !line.unavailable)
  // Pytamy serwer tylko wtedy, gdy zmienia się zawartość koszyka, a nie ilości.
  const signature = available.map((line) => line.key).join(' ')

  useEffect(() => {
    if (signature === '') return
    let current = true
    const input = useCart.getState().lines.filter((line) => !line.unavailable)
    suggestForCart(input.map(({ productId, variantId, config }) => ({ productId, variantId, config, quantity: 1 })))
      .then((result) => current && setSuggestions(result))
      // Podpowiedzi są dodatkiem — bez nich koszyk działa tak samo.
      .catch(() => {})
    return () => {
      current = false
    }
  }, [signature])

  const inCart = new Set(lines.map((line) => line.productId))
  const shown = suggestions.filter((line) => !inCart.has(line.productId))
  if (available.length === 0 || shown.length === 0) return null

  return (
    <section aria-label="Pasuje do Twojego koszyka" className={className}>
      <div className="rounded-2xl bg-stage/60 p-4">
        <h2 className="font-medium">Pasuje do Twojego koszyka</h2>
        {extraItemPercent > 0 && <p className="mt-0.5 text-sm text-ink-soft">Każdy kolejny produkt w cenie regularnej −{extraItemPercent}%</p>}
        <ul className="mt-3 divide-y divide-line">
          {shown.map(({ key, quantity: _quantity, ...line }) => (
            <li className="flex items-center gap-3 py-2.5 last:pb-0" key={key}>
              <span className="relative aspect-[4/3] w-16 shrink-0 overflow-hidden rounded-lg bg-stage">
                {line.imageUrl && <Photo alt="" className="packshot" fill sizes="64px" src={line.imageUrl} />}
              </span>
              <span className="min-w-0 flex-1 text-sm">
                <Link className="line-clamp-2 leading-snug font-medium" href={`/produkt/${line.slug}`} onClick={onNavigate}>
                  {line.title}
                </Link>
                <span className="tabular text-ink-soft">{formatPLN(line.unitPrice)}</span>
              </span>
              <button
                aria-label={`Dodaj do koszyka: ${line.title}`}
                className="icon-btn shrink-0 border border-line-strong bg-paper"
                onClick={() => {
                  add(line)
                  trackAddToCart({ id: line.productId, name: line.title, variant: line.variantName, price: line.unitPrice, quantity: 1 })
                }}
                type="button"
              >
                <Plus aria-hidden="true" size={18} strokeWidth={1.75} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
