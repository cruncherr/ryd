import type { DiscountKind } from '@/lib/constants'
import { fromGrosze, toGrosze } from '@/lib/money'

/**
 * Rabaty w koszyku: rabat na każdy kolejny produkt i kod rabatowy.
 * Te same funkcje liczą podsumowanie w przeglądarce i ostateczną kwotę na serwerze,
 * więc klient zawsze widzi dokładnie tyle, ile zapłaci.
 *
 * Zasady: rabaty się nie sumują — obowiązuje korzystniejszy. Produktów w promocji nie obniżamy drugi raz
 * (chyba że kod wyraźnie na to pozwala).
 */

export type DiscountLine = {
  key: string
  unitPrice: number
  quantity: number
  onSale?: boolean
  unavailable?: boolean
}

export type DiscountCodeRule = {
  code: string
  kind: DiscountKind
  value: number
  minSubtotal: number
  includeSale: boolean
}

export type DiscountRules = {
  /** Rabat na każdy kolejny produkt w procentach; 0 — wyłączony. */
  extraItemPercent: number
  code?: DiscountCodeRule | null
}

export type CartDiscount = {
  source: 'extra-item' | 'code'
  /** Nazwa rabatu w podsumowaniu, zamówieniu i e-mailach. */
  label: string
  amount: number
  /** Ile rabatu przypada na każdą pozycję koszyka (klucz pozycji → złote). */
  perLine: Record<string, number>
}

/** Dlaczego wpisany kod nie obniżył ceny — do komunikatu przy polu z kodem. */
export type CodeOutcome = 'applied' | 'below-minimum' | 'nothing-eligible' | 'other-is-better' | null

export function normalizeCode(value: string): string {
  return value.replace(/\s+/g, '').toUpperCase().slice(0, 24)
}

const build = (source: CartDiscount['source'], label: string, perLine: Map<string, number>): CartDiscount | null => {
  const total = [...perLine.values()].reduce((sum, value) => sum + value, 0)
  if (total <= 0) return null
  return {
    source,
    label,
    amount: fromGrosze(total),
    perLine: Object.fromEntries([...perLine].filter(([, value]) => value > 0).map(([key, value]) => [key, fromGrosze(value)])),
  }
}

/** Najdroższa sztuka w koszyku kosztuje normalnie, każda kolejna — o podany procent mniej (bez produktów w promocji). */
function extraItemDiscount(lines: DiscountLine[], percent: number): CartDiscount | null {
  if (percent <= 0) return null
  const anchor = lines.reduce<DiscountLine | null>((best, line) => (best === null || line.unitPrice > best.unitPrice ? line : best), null)
  if (!anchor) return null

  const perLine = new Map<string, number>()
  for (const line of lines) {
    if (line.onSale) continue
    const units = line === anchor ? line.quantity - 1 : line.quantity
    if (units > 0) perLine.set(line.key, Math.round((toGrosze(line.unitPrice) * percent) / 100) * units)
  }
  return build('extra-item', `Rabat na kolejne produkty (−${percent}%)`, perLine)
}

function codeDiscount(lines: DiscountLine[], rule: DiscountCodeRule): CartDiscount | null {
  const eligible = lines.filter((line) => rule.includeSale || !line.onSale)
  const totals = eligible.map((line) => toGrosze(line.unitPrice) * line.quantity)
  const base = totals.reduce((sum, value) => sum + value, 0)
  if (base <= 0) return null

  const perLine = new Map<string, number>()
  if (rule.kind === 'percent') {
    eligible.forEach((line, index) => perLine.set(line.key, Math.round(((totals[index] ?? 0) * rule.value) / 100)))
  } else {
    // Kwotę dzielimy proporcjonalnie do wartości pozycji; grosze z zaokrągleń trafiają do ostatniej.
    const amount = Math.min(toGrosze(rule.value), base)
    let left = amount
    eligible.forEach((line, index) => {
      const share = index === eligible.length - 1 ? left : Math.min(left, Math.floor((amount * (totals[index] ?? 0)) / base))
      perLine.set(line.key, share)
      left -= share
    })
  }
  return build('code', `Kod ${rule.code}`, perLine)
}

export function computeDiscount(allLines: DiscountLine[], rules: DiscountRules): { discount: CartDiscount | null; code: CodeOutcome } {
  const lines = allLines.filter((line) => !line.unavailable && line.quantity > 0)
  const extra = extraItemDiscount(lines, rules.extraItemPercent)
  if (!rules.code) return { discount: extra, code: null }

  const subtotal = lines.reduce((sum, line) => sum + toGrosze(line.unitPrice) * line.quantity, 0)
  if (subtotal < toGrosze(rules.code.minSubtotal)) return { discount: extra, code: 'below-minimum' }
  const byCode = codeDiscount(lines, rules.code)
  if (!byCode) return { discount: extra, code: 'nothing-eligible' }
  if (extra && extra.amount > byCode.amount) return { discount: extra, code: 'other-is-better' }
  return { discount: byCode, code: 'applied' }
}

/** Wysokość rabatu na kolejne produkty według ustawień sklepu (0 — wyłączony). */
export function extraItemPercentOf(settings: { discounts?: { extraItemEnabled?: boolean | null; extraItemPercent?: number | null } | null }): number {
  const percent = settings.discounts?.extraItemPercent ?? 0
  return settings.discounts?.extraItemEnabled && percent > 0 ? Math.min(50, percent) : 0
}
