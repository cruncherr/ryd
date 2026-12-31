import { appendPriceHistory, lowestPriceBefore, type PriceHistoryEntry } from '@/lib/priceHistory'

/** Zasady kampanii. Czysta logika, bez bazy — te same reguły liczą ceny, sprawdzają testy i pokazują panel. */

export type CampaignPlan = {
  id: number
  name: string
  startsAt: string
  endsAt: string
  percent?: number | null
  minPrice?: number | null
  categories: number[]
  active: boolean
}

export type CampaignProduct = {
  id: number
  price: number
  salePrice?: number | null
  saleStartsAt?: string | null
  saleEndsAt?: string | null
  priceHistory?: PriceHistoryEntry[] | null
  category: number | null
  /** Kampania, która wpisała obecną cenę promocyjną. */
  campaign: number | null
}

export type SalePatch = { salePrice: number | null; saleStartsAt: string | null; saleEndsAt: string | null; campaign: number | null }

/** Ceny wpisujemy kilka dni wcześniej, razem z terminem. Dzięki temu promocja zaczyna się i kończy co do minuty. */
export const LEAD_DAYS = 4
const DAY = 24 * 60 * 60 * 1000
const time = (value: string) => new Date(value).getTime()

/** Cena po obniżce: od 500 zł kończy się dziewiątką, poniżej — pełne złote. */
export function salePriceFor(price: number, percent: number): number {
  const exact = price * (1 - percent / 100)
  return exact >= 500 ? Math.round((exact - 9) / 10) * 10 + 9 : Math.round(exact)
}

/** Historia razem z promocją z terminem, która sama się zaczęła albo skończyła od ostatniego zapisu produktu. */
export function fullHistory(product: CampaignProduct, now: Date): PriceHistoryEntry[] {
  let history = product.priceHistory ?? []
  const { price, salePrice, saleStartsAt, saleEndsAt } = product
  if (typeof salePrice !== 'number' || salePrice <= 0 || salePrice >= price) return history
  if (saleStartsAt && time(saleStartsAt) <= now.getTime()) history = appendPriceHistory(history, salePrice, new Date(saleStartsAt))
  if (saleEndsAt && time(saleEndsAt) <= now.getTime()) history = appendPriceHistory(history, price, new Date(saleEndsAt))
  return history
}

/** Dlaczego kampania nie obniża tego produktu — albo cena, jeśli obniża. */
export function campaignPrice(campaign: CampaignPlan, product: CampaignProduct, now: Date): { price: number } | { skip: 'category' | 'min' | 'recent' } {
  if (campaign.categories.length > 0 && (product.category === null || !campaign.categories.includes(product.category))) return { skip: 'category' }
  const price = salePriceFor(product.price, campaign.percent ?? 0)
  if (price >= product.price || (campaign.minPrice && price < campaign.minPrice)) return { skip: 'min' }
  // Własna, trwająca już obniżka z tej kampanii nie jest „niższą ceną sprzed obniżki”.
  const history = product.campaign === campaign.id ? (product.priceHistory ?? []) : fullHistory(product, now)
  const lowest = lowestPriceBefore(history, new Date(campaign.startsAt))
  // Obniżka ma być prawdziwa: jeśli w ostatnich 30 dniach było taniej albo tak samo, produkt zostaje w zwykłej cenie.
  if (lowest !== null && price >= lowest) return { skip: 'recent' }
  return { price }
}

export const isRunning = (campaign: Pick<CampaignPlan, 'active' | 'startsAt' | 'endsAt'>, now: Date): boolean =>
  campaign.active && time(campaign.startsAt) <= now.getTime() && time(campaign.endsAt) > now.getTime()

/** Co zmienić przy produkcie, żeby zgadzał się z harmonogramem; `null` — nic. */
export function planProduct(product: CampaignProduct, campaigns: CampaignPlan[], now: Date): SalePatch | null {
  // Promocja wpisana ręcznie przez właściciela ma pierwszeństwo, dopóki się nie skończy.
  const manual = product.campaign === null && typeof product.salePrice === 'number' && !(product.saleEndsAt && time(product.saleEndsAt) <= now.getTime())
  if (manual) return null

  const upcoming = campaigns
    .filter((campaign) => campaign.active && campaign.percent && time(campaign.endsAt) > now.getTime() && time(campaign.startsAt) <= now.getTime() + LEAD_DAYS * DAY)
    .sort((a, b) => time(a.startsAt) - time(b.startsAt))
  for (const campaign of upcoming) {
    const result = campaignPrice(campaign, product, now)
    if ('skip' in result) continue
    const same =
      product.campaign === campaign.id &&
      product.salePrice === result.price &&
      Boolean(product.saleStartsAt && product.saleEndsAt) &&
      time(product.saleStartsAt as string) === time(campaign.startsAt) &&
      time(product.saleEndsAt as string) === time(campaign.endsAt)
    return same ? null : { salePrice: result.price, saleStartsAt: campaign.startsAt, saleEndsAt: campaign.endsAt, campaign: campaign.id }
  }
  return product.campaign === null ? null : { salePrice: null, saleStartsAt: null, saleEndsAt: null, campaign: null }
}
