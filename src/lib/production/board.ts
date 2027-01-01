import type { Payload, PayloadRequest } from 'payload'

import { drawingSize, type DrawingSize } from '@/lib/productInfo'
import { asCategory, primaryImage } from '@/lib/catalog'
import type { Side } from '@/lib/constants'
import type { Order, Product, WorkshopCard } from '@/payload-types'

import { partSize, SEGMENTS, sizeText, type PartKind, type PartSize, type Segment } from './parts'
import { rateFor, type PriceList } from './pay'

/** Karty warsztatowe i zadania z zamówień w postaci gotowej do pokazania. Bez danych klientów i cen sprzedaży. */

export type WorkPart = {
  id: string
  number: number
  name: string
  kind: PartKind
  quantity: number
  segments: Segment[]
  size: PartSize
  sizeLabel: string | null
  materials: string | null
  rates: Record<Segment, number | null>
}

export type WorkCard = {
  id: number
  productId: number | null
  title: string
  category: string
  published: boolean
  verified: boolean
  corner: boolean
  side: Side
  size: DrawingSize | null
  imageUrl: string | null
  parts: WorkPart[]
}

type CardProduct = Pick<Product, 'id' | 'title' | '_status' | 'category' | 'dimensions' | 'sideChoice' | 'defaultSide' | 'variants' | 'sortOrder' | 'resale'>

export const relId = (value: unknown): number | null =>
  typeof value === 'number' ? value : typeof value === 'object' && value !== null && typeof (value as { id?: unknown }).id === 'number' ? (value as { id: number }).id : null

/** Gabaryty mebla także dla tych, których nie rysujemy jako sofy (krzesła, pufy, stoliki). */
function outerSize(product: CardProduct): DrawingSize | null {
  const size = product.dimensions
  return size?.width && size.depth ? { ...size, width: size.width, depth: size.depth } : null
}

export const isCorner = (product: Pick<Product, 'sideChoice' | 'dimensions' | 'category'>): boolean =>
  Boolean(product.sideChoice || product.dimensions?.chaiseWidth || product.dimensions?.bodyDepth) || asCategory(product.category)?.slug === 'narozniki'

export function toWorkCard(card: WorkshopCard, product: CardProduct | undefined, priceList: PriceList): WorkCard {
  const corner = product ? isCorner(product) : false
  const size = product ? (drawingSize(product) ?? outerSize(product)) : null
  const image = product ? primaryImage(product as Product) : null
  return {
    id: card.id,
    productId: relId(card.product),
    title: card.title || product?.title || 'Mebel',
    category: (product && asCategory(product.category)?.title) || 'Inne',
    published: product?._status === 'published',
    verified: Boolean(card.verified),
    corner,
    side: product?.defaultSide === 'left' ? 'left' : 'right',
    size,
    imageUrl: image?.sizes?.thumbnail?.url ?? image?.url ?? null,
    parts: (card.parts ?? []).map((part, index) => {
      const own = partSize(part, part.kind, size, corner)
      return {
        id: part.id ?? '',
        number: index + 1,
        name: part.name,
        kind: part.kind,
        quantity: part.quantity,
        segments: part.segments,
        size: own,
        sizeLabel: sizeText(own),
        materials: part.materials?.trim() || null,
        rates: Object.fromEntries(SEGMENTS.map(({ value }) => [value, rateFor(part.rates, part.kind, value, priceList)])) as Record<Segment, number | null>,
      }
    }),
  }
}

export async function loadPriceList(payload: Payload, req?: PayloadRequest): Promise<PriceList> {
  const production = await payload.findGlobal({ slug: 'production', depth: 0, req })
  return (production.rates ?? {}) as PriceList
}

export async function loadWorkCards(payload: Payload, ids?: number[], req?: PayloadRequest): Promise<WorkCard[]> {
  const cards = await payload.find({ collection: 'workshop-cards', where: ids ? { id: { in: ids } } : {}, depth: 0, pagination: false, req })
  const productIds = cards.docs.flatMap((card) => relId(card.product) ?? [])
  const [products, priceList] = await Promise.all([
    payload.find({
      collection: 'products',
      where: { id: { in: productIds } },
      depth: 1,
      pagination: false,
      select: { title: true, category: true, dimensions: true, sideChoice: true, defaultSide: true, variants: true, sortOrder: true, resale: true, _status: true },
      req,
    }),
    loadPriceList(payload, req),
  ])
  const byId = new Map(products.docs.map((product) => [product.id, product as CardProduct]))
  const order = (card: WorkshopCard) => byId.get(relId(card.product) ?? 0)?.sortOrder ?? 9999
  // Produkt kupowany gotowy znika z listy rysunków i zadań; jego dawna karta zostaje dla wpisanych już dni pracy.
  const made = ids ? cards.docs : cards.docs.filter((card) => !byId.get(relId(card.product) ?? 0)?.resale)
  return made.sort((a, b) => order(a) - order(b)).map((card) => toWorkCard(card, byId.get(relId(card.product) ?? 0), priceList))
}

export type TaskWork = { part: WorkPart; segment: Segment; needed: number; done: number; left: number }

export type WorkTask = {
  orderId: number
  orderNumber: string
  itemId: string
  isTest: boolean
  status: Order['status']
  orderedAt: string
  quantity: number
  options: Array<{ label: string; value: string }>
  side: Side
  card: WorkCard
  work: TaskWork[]
}

/** Zamówienia, nad którymi trwa praca. Nowe czekają na potwierdzenie właściciela, a wysłane są skończone. */
export const WORK_STATUSES: Array<Order['status']> = ['confirmed', 'in_production']

export const doneKey = (orderId: number, itemId: string, partId: string, segment: string): string => [orderId, itemId, partId, segment].join('|')

/** Ile sztuk każdego elementu wpisano już do dni pracy — łącznie, przez wszystkich pracowników. */
export async function loadDone(payload: Payload, orderIds: number[], req?: PayloadRequest): Promise<Map<string, number>> {
  const done = new Map<string, number>()
  if (orderIds.length === 0) return done
  const days = await payload.find({ collection: 'work-days', where: { 'entries.shopOrder': { in: orderIds } }, depth: 0, pagination: false, select: { entries: true }, req })
  for (const day of days.docs) {
    for (const entry of day.entries ?? []) {
      const order = relId(entry.shopOrder)
      if (!order || !entry.orderItem || !entry.partId) continue
      const key = doneKey(order, entry.orderItem, entry.partId, entry.segment)
      done.set(key, (done.get(key) ?? 0) + entry.quantity)
    }
  }
  return done
}

type Item = Order['items'][number]

export const itemSide = (item: Pick<Item, 'configuration'>, fallback: Side): Side => {
  const value = item.configuration?.find((row) => row.label === 'Szezlong')?.value.toLowerCase() ?? ''
  if (value.includes('lew')) return 'left'
  return value.includes('praw') ? 'right' : fallback
}

export function taskWork(card: WorkCard, orderId: number, item: Pick<Item, 'id' | 'quantity'>, done: Map<string, number>, segments?: Segment[]): TaskWork[] {
  return card.parts.flatMap((part) =>
    part.segments
      .filter((segment) => !segments || segments.includes(segment))
      .map((segment) => {
        const needed = item.quantity * part.quantity
        const made = done.get(doneKey(orderId, item.id ?? '', part.id, segment)) ?? 0
        return { part, segment, needed, done: made, left: Math.max(0, needed - made) }
      }),
  )
}

export async function loadTasks(payload: Payload, segments?: Segment[]): Promise<WorkTask[]> {
  const orders = await payload.find({
    collection: 'orders',
    where: { status: { in: WORK_STATUSES } },
    depth: 0,
    sort: 'createdAt',
    limit: 200,
    select: { orderNumber: true, status: true, items: true, isTest: true, createdAt: true },
  })
  const [cards, done] = await Promise.all([loadWorkCards(payload), loadDone(payload, orders.docs.map((order) => order.id))])
  const byProduct = new Map(cards.map((card) => [card.productId, card]))
  return orders.docs.flatMap((order) =>
    (order.items ?? []).flatMap((item) => {
      const card = byProduct.get(relId(item.product))
      if (!card || !item.id) return []
      const work = taskWork(card, order.id, item, done, segments)
      if (work.length === 0) return []
      const options = item.configuration?.length
        ? item.configuration.map(({ label, value }) => ({ label, value }))
        : item.variantName
          ? [{ label: 'Kolor', value: item.variantName }]
          : []
      return [
        {
          orderId: order.id,
          orderNumber: order.orderNumber ?? `#${order.id}`,
          itemId: item.id,
          isTest: Boolean(order.isTest),
          status: order.status,
          orderedAt: order.createdAt,
          quantity: item.quantity,
          options,
          side: itemSide(item, card.side),
          card,
          work,
        },
      ]
    }),
  )
}

export type SupplierItem = { key: string; title: string; code: string; option: string; supplier: string; quantity: number; orders: string[] }

/** Produkty kupowane gotowe, na które czekają potwierdzone zamówienia — razem, żeby zamówić je jednym telefonem. */
export function groupSupplierItems(orders: Array<Pick<Order, 'orderNumber' | 'items'>>, products: Map<number, { supplier: string; code?: string }>): SupplierItem[] {
  const groups = new Map<string, SupplierItem>()
  for (const order of orders) {
    for (const item of order.items ?? []) {
      const product = products.get(relId(item.product) ?? 0)
      if (!product) continue
      const option = item.variantName?.trim() ?? ''
      const key = `${relId(item.product)}|${option}`
      const group = groups.get(key) ?? { key, title: item.title, code: product.code ?? '', option, supplier: product.supplier, quantity: 0, orders: [] }
      group.quantity += item.quantity
      if (order.orderNumber && !group.orders.includes(order.orderNumber)) group.orders.push(order.orderNumber)
      groups.set(key, group)
    }
  }
  return [...groups.values()].sort((a, b) => a.supplier.localeCompare(b.supplier, 'pl') || a.title.localeCompare(b.title, 'pl') || a.option.localeCompare(b.option, 'pl'))
}

export async function loadSupplierItems(payload: Payload): Promise<SupplierItem[]> {
  const [orders, products] = await Promise.all([
    payload.find({
      collection: 'orders',
      where: { and: [{ status: { equals: 'confirmed' } }, { isTest: { not_equals: true } }] },
      depth: 0,
      sort: 'createdAt',
      limit: 200,
      select: { orderNumber: true, items: true },
    }),
    payload.find({ collection: 'products', where: { resale: { equals: true } }, depth: 0, pagination: false, select: { manufacturer: true, supplierCode: true } }),
  ])
  return groupSupplierItems(orders.docs, new Map(products.docs.map((product) => [product.id, { supplier: product.manufacturer?.name?.trim() || 'Dostawca', code: product.supplierCode?.trim() }])))
}
