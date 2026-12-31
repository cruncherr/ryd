import { DELIVERY_SIZES, type DeliverySize, type PaymentMethod } from '@/lib/constants'
import { sum } from '@/lib/money'
import type { Setting } from '@/payload-types'

/**
 * Rachunki wspólne dla przeglądarki i serwera: koszt dostawy i suma zamówienia.
 * Przeglądarka liczy nimi podsumowanie na żywo, serwer — ostateczną kwotę przy zapisie.
 */

export type DeliveryPrices = { price: number; priceMedium?: number | null; priceSmall?: number | null }

/** Koszt dostawy dla danego gabarytu; `null` — ta metoda go nie obejmuje (np. wniesienie poduszek). */
export function shippingCostFor(method: DeliveryPrices, size: DeliverySize): number | null {
  if (size === 'large') return method.price
  return (size === 'medium' ? method.priceMedium : method.priceSmall) ?? null
}

/** Całe zamówienie jedzie jednym transportem, więc liczy się największa rzecz w koszyku. */
export function largestSize(sizes: Array<DeliverySize | null | undefined>): DeliverySize {
  const rank = (size: DeliverySize) => DELIVERY_SIZES.findIndex((item) => item.value === size)
  return sizes.map((size) => size ?? 'large').reduce<DeliverySize>((largest, size) => (rank(size) > rank(largest) ? size : largest), 'small')
}

/** Najniższa cena dostawy dla każdego gabarytu — do informacji „od …” przed wyborem metody. */
export type DeliveryFrom = Record<DeliverySize, number | null>

export function deliveryFrom(methods: DeliveryPrices[]): DeliveryFrom {
  const lowest = (size: DeliverySize) => {
    const costs = methods.flatMap((method) => shippingCostFor(method, size) ?? [])
    return costs.length > 0 ? Math.min(...costs) : null
  }
  return { small: lowest('small'), medium: lowest('medium'), large: lowest('large') }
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
      description: 'Płacisz kierowcy przy dostawie.',
      fee: payments.codFee ?? 0,
    })
  }
  return options
}
