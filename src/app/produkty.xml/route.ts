import { productFeed } from '@/lib/feed'
import { getProducts, getSettings, getShippingMethods } from '@/lib/queries'

// Ceny i promocje zmieniają się o konkretnej godzinie, więc plik powstaje przy każdym pobraniu.
export const dynamic = 'force-dynamic'

/** Lista produktów dla Google Merchant Center, Meta i porównywarek. Dopóki sklep jest w przygotowaniu — pusta. */
export async function GET(): Promise<Response> {
  const settings = await getSettings()
  const live = settings.storeStatus === 'live'
  const [products, methods] = live ? await Promise.all([getProducts(), getShippingMethods()]) : [[], []]
  return new Response(productFeed(products, settings, methods), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'X-Robots-Tag': 'noindex' },
  })
}
