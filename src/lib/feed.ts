import { asCategory, availableVariants, awaitsDimensions, deliverySizeOf, productPath, variantImages } from '@/lib/catalog'
import { shippingCostFor } from '@/lib/cart/totals'
import { configOptions, shownPrice, sizeQuery, versionLabel } from '@/lib/configurator'
import { readyWindow } from '@/lib/delivery'
import { effectivePrice, fromGrosze, isOnSale, toGrosze } from '@/lib/money'
import { absoluteUrl } from '@/lib/site'
import type { Product, Setting, ShippingMethod } from '@/payload-types'

/**
 * Plik z produktami dla Google Merchant Center (reklama produktowa). Ten sam plik czytają też Meta i porównywarki cen.
 * Ceny, zdjęcia i dostępność są takie same jak na stronie produktu — rozbieżność kończy się odrzuceniem reklam.
 */

const escape = (value: string): string =>
  value
    // Znaki sterujące są w XML niedozwolone, a trafiają się w tekstach wklejanych z innych programów.
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

const tag = (name: string, value: string | null | undefined): string => (value ? `      <g:${name}>${escape(value)}</g:${name}>\n` : '')
const money = (zloty: number): string => `${zloty.toFixed(2)} PLN`

function item(product: Product, settings: Setting, methods: ShippingMethod[], now: Date, size?: { id: string; name: string; priceDelta: number }): string {
  const variant = availableVariants(product)[0] ?? product.variants?.[0]
  const images = variantImages(variant)
    .map((image) => (image.url ? absoluteUrl(image.url) : null))
    .filter((url): url is string => Boolean(url))
  if (images.length === 0) return ''

  const amount = (base: number) => (size ? fromGrosze(toGrosze(base) + toGrosze(size.priceDelta)) : shownPrice(product, base))
  const sale = isOnSale(product, now)
  const current = amount(effectivePrice(product, now))
  const window = product.availability === 'made_to_order' ? readyWindow(product.leadTime, now) : null
  // Bez terminu wysyłki Google nie przyjmie towaru „na zamówienie”, więc podajemy go tylko razem z datą.
  const availability = product.availability === 'unavailable' ? 'out_of_stock' : window ? 'backorder' : 'in_stock'
  const manufacturer = product.manufacturer?.name?.trim()

  return [
    '    <item>\n',
    tag('id', size ? `${product.id}-${size.id}` : String(product.id)),
    size ? tag('item_group_id', String(product.id)) : '',
    tag('title', size ? `${product.title} ${size.name}` : product.title),
    tag('description', [product.shortDescription, product.materials].map((text) => text?.trim()).filter(Boolean).join(' ') || product.title),
    tag('link', absoluteUrl(productPath(product)) + (size ? sizeQuery(size) : '')),
    tag('image_link', images[0]),
    ...images.slice(1, 11).map((url) => tag('additional_image_link', url)),
    tag('availability', availability),
    availability === 'backorder' && window ? tag('availability_date', window.to.toISOString().slice(0, 10)) : '',
    tag('price', money(sale ? amount(product.price) : current)),
    sale ? tag('sale_price', money(current)) : '',
    sale && product.saleEndsAt ? tag('sale_price_effective_date', `${(product.saleStartsAt ?? now.toISOString()).slice(0, 19)}Z/${product.saleEndsAt.slice(0, 19)}Z`) : '',
    tag('condition', 'new'),
    tag('brand', manufacturer || settings.storeName),
    // Własne meble nie mają kodu kreskowego; towar kupiony od producenta może go mieć, więc nie zaprzeczamy.
    product.resale ? '' : tag('identifier_exists', 'no'),
    tag('mpn', variant?.sku),
    tag('product_type', asCategory(product.category)?.title),
    tag('color', variant?.name && versionLabel(variant.name).label === 'Kolor' ? variant.name.replace(/[,/]/g, ' ') : null),
    size ? tag('size', size.name) : '',
    ...methods.flatMap((method) => {
      const cost = shippingCostFor(method, deliverySizeOf(product))
      return cost === null ? [] : `      <g:shipping>\n  ${tag('country', 'PL')}  ${tag('service', method.name)}  ${tag('price', money(cost))}      </g:shipping>\n`
    }),
    '    </item>\n',
  ].join('')
}

export function productFeed(products: Product[], settings: Setting, methods: ShippingMethod[], now: Date = new Date()): string {
  // Mebel, który czeka na wymiary, nie jest jeszcze ofertą — do Google trafi, gdy będzie można go kupić.
  const items = products.filter((product) => !awaitsDimensions(product)).flatMap((product) => {
    const sizes = (configOptions(product).sizes ?? []).filter((size) => size.available)
    return sizes.length > 0 ? sizes.map((size) => item(product, settings, methods, now, size)) : [item(product, settings, methods, now)]
  })
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>${escape(settings.storeName || 'VELURO')}</title>
    <link>${escape(absoluteUrl('/'))}</link>
    <description>Produkty sklepu</description>
${items.join('')}  </channel>
</rss>
`
}
