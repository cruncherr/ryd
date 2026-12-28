import type { PaymentMethod } from '@/lib/constants'
import { sum } from '@/lib/money'
import type { Setting } from '@/payload-types'

/**
 * Rachunki wspólne dla przeglądarki i serwera: koszt dostawy i suma zamówienia.
 * Przeglądarka liczy nimi podsumowanie na żywo, serwer — ostateczną kwotę przy zapisie.
 */

/** Koszt dostawy z uwzględnieniem progu darmowej dostawy. */
export function shippingCostFor(method: { price: number; freeFrom?: number | null }, subtotal: number): number {
  if (typeof method.freeFrom === 'number' && method.freeFrom > 0 && subtotal >= method.freeFrom) return 0
  return method.price
}

/**
 * Najniższy próg darmowej dostawy i ile do niego brakuje — do zachęty w koszyku.
 * `null`, gdy żadna metoda nie ma progu albo któraś i tak jest darmowa.
 */
export function freeShippingFrom(methods: Array<{ price: number; freeFrom?: number | null }>): number | null {
  if (methods.length === 0 || methods.some((method) => method.price <= 0)) return null
  const thresholds = methods.map((method) => method.freeFrom ?? 0).filter((value) => value > 0)
  return thresholds.length > 0 ? Math.min(...thresholds) : null
}

export type PaymentOption = {
  value: PaymentMethod
  label: string
  description: string
  fee: number
}

export function orderTotal(parts: { subtotal: number; discount?: number; shippingCost: number; paymentFee: number }): number {
  return sum([parts.subtotal, -(parts.discount ?? 0), parts.shippingCost, parts.paymentFee])
}

/**
 * Formy płatności dostępne w zamówieniu — według ustawień sklepu.
 * Płatność online pojawia się tylko wtedy, gdy podłączono operatora płatności.
 */
export function paymentOptions(settings: Setting, onlineConfigured: boolean): PaymentOption[] {
  const payments = settings.payments
  const options: PaymentOption[] = []

  if (payments?.onlineEnabled && onlineConfigured) {
    options.push({
      value: 'online',
      label: 'Płatność online',
      description: 'BLIK, szybki przelew lub karta. Po złożeniu zamówienia przejdziesz na bezpieczną stronę płatności.',
      fee: 0,
    })
  }
  if (payments?.transferEnabled) {
    options.push({
      value: 'transfer',
      label: 'Przelew tradycyjny',
      description: 'Dane do przelewu otrzymasz na stronie potwierdzenia i w wiadomości e-mail.',
      fee: 0,
    })
  }
  if (payments?.codEnabled) {
    options.push({
      value: 'cod',
      label: 'Płatność przy odbiorze',
      description: 'Płacisz kurierowi przy dostawie.',
      fee: payments.codFee ?? 0,
    })
  }
  return options
}
