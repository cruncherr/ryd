import type { Metadata } from 'next'

import { CartPageView } from '@/components/cart/CartPageView'
import { extraItemPercentOf } from '@/lib/cart/discounts'
import { freeShippingFrom } from '@/lib/cart/totals'
import { getSettings, getShippingMethods } from '@/lib/queries'

export const metadata: Metadata = {
  title: 'Koszyk',
  robots: { index: false, follow: false },
}

export default async function CartPage() {
  const [settings, shippingMethods] = await Promise.all([getSettings(), getShippingMethods()])
  return <CartPageView extraItemPercent={extraItemPercentOf(settings)} freeFrom={freeShippingFrom(shippingMethods)} />
}
