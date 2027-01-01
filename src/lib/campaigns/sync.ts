import type { Payload } from 'payload'

import { runAfterResponse } from '@/lib/afterResponse'
import { awaitsDimensions } from '@/lib/catalog'
import { relId } from '@/lib/production/board'
import type { Campaign, Product } from '@/payload-types'

import { planProduct, type CampaignPlan, type CampaignProduct, type SalePatch } from './plan'

/** Wpisuje produktom ceny z harmonogramu kampanii i zdejmuje te, które się skończyły. Można uruchamiać dowolnie często. */

export const toPlan = (campaign: Campaign): CampaignPlan => ({
  id: campaign.id,
  name: campaign.name,
  startsAt: campaign.startsAt,
  endsAt: campaign.endsAt,
  percent: campaign.percent,
  minPrice: campaign.minPrice,
  categories: (campaign.categories ?? []).flatMap((item) => relId(item) ?? []),
  active: campaign.active !== false,
})

export const toCampaignProduct = (product: Pick<Product, 'id' | 'price' | 'salePrice' | 'saleStartsAt' | 'saleEndsAt' | 'priceHistory' | 'category' | 'campaign'>): CampaignProduct => ({
  id: product.id,
  price: product.price,
  salePrice: product.salePrice,
  saleStartsAt: product.saleStartsAt,
  saleEndsAt: product.saleEndsAt,
  priceHistory: product.priceHistory,
  category: relId(product.category),
  campaign: relId(product.campaign),
})

export const PRODUCT_SELECT = { price: true, salePrice: true, saleStartsAt: true, saleEndsAt: true, priceHistory: true, category: true, campaign: true, title: true, dimensions: true, sizes: true } as const

export type SyncResult = { changed: number; waiting: number; failed: number }

export async function syncCampaigns(payload: Payload, now: Date = new Date()): Promise<SyncResult> {
  const [campaigns, products, drafts, categories] = await Promise.all([
    payload.find({ collection: 'campaigns', depth: 0, pagination: false, where: { endsAt: { greater_than: new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString() } } }),
    payload.find({ collection: 'products', depth: 0, pagination: false, where: { _status: { equals: 'published' } }, select: PRODUCT_SELECT }),
    // Produkt, w którym ktoś zostawił niedokończony szkic, omijamy: zapis ceny opublikowałby też ten szkic.
    payload.findVersions({ collection: 'products', depth: 0, pagination: false, where: { and: [{ latest: { equals: true } }, { 'version._status': { equals: 'draft' } }] }, select: { parent: true } }),
    payload.find({ collection: 'categories', depth: 0, pagination: false }),
  ])
  const plans = campaigns.docs.map(toPlan)
  const unfinished = new Set(drafts.docs.map((version) => relId(version.parent)))
  const due = products.docs.flatMap((product) => {
    // Czego nie można jeszcze kupić, tego nie przeceniamy: obniżka byłaby tylko na papierze.
    const category = categories.docs.find((item) => item.id === relId(product.category))
    const patch = planProduct(toCampaignProduct(product), category && awaitsDimensions({ ...product, category }) ? [] : plans, now)
    return patch ? [{ id: product.id, patch }] : []
  })
  const ready = due.filter(({ id }) => !unfinished.has(id))

  // Po kolei, nie naraz: produkty wskazują na siebie nawzajem („Dobierz do kompletu”), więc równoległe zapisy blokowałyby się w bazie.
  let failed = 0
  for (const { id, patch } of ready) {
    if (!(await savePrice(payload, id, patch))) failed += 1
  }
  return { changed: ready.length - failed, waiting: due.length - ready.length, failed }
}

/** Zapis może trafić na zmianę robioną w tej samej chwili w panelu. Wtedy próbujemy jeszcze raz. */
async function savePrice(payload: Payload, id: number, patch: SalePatch): Promise<boolean> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await payload.update({ collection: 'products', id, data: { ...patch, _status: 'published' }, depth: 0, context: { skipRevalidate: true } })
      return true
    } catch (error) {
      if (attempt === 3) {
        payload.logger.error({ err: error, product: id }, 'Nie udało się zapisać ceny z kampanii')
        return false
      }
      await new Promise((resolve) => setTimeout(resolve, attempt * 300))
    }
  }
}

let last = 0
let running: Promise<SyncResult> | null = null
let next: Promise<SyncResult> | null = null

/** Zmiana w trakcie przeliczania czeka na jego koniec i uruchamia kolejne, bo trwające mogło wczytać stary harmonogram. */
function run(payload: Payload): Promise<SyncResult> {
  if (!running) return start(payload)
  next ??= running
    .catch(() => null)
    .then(() => {
      next = null
      return start(payload)
    })
  return next
}

function start(payload: Payload): Promise<SyncResult> {
  last = Date.now()
  running = syncCampaigns(payload)
    .then(async (result) => {
      // Coś się nie zapisało: następna wizyta w sklepie spróbuje od razu, bez czekania 20 minut.
      if (result.failed > 0) last = 0
      if (result.changed > 0) {
        const { revalidatePath } = await import('next/cache')
        revalidatePath('/', 'layout')
      }
      return result
    })
    .finally(() => {
      running = null
    })
  return running
}

/** Od razu, w tle — po zmianie kampanii w panelu. */
export const scheduleSync = (payload: Payload): void => runAfterResponse(payload, async () => void (await run(payload)))

/** Przy okazji wizyt w sklepie, najwyżej raz na 20 minut na serwer. Klient na nic nie czeka. */
export function syncWhenDue(payload: Payload): void {
  if (Date.now() - last < 20 * 60 * 1000) return
  scheduleSync(payload)
}

export const syncNow = run
