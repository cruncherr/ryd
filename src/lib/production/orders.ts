import type { Payload } from 'payload'

import { relId } from './board'
import { ACTIVE_STATUSES, dueDay, type CalendarOrder } from './calendar'

/** Zamówienia w toku z terminem wysyłki. Zapytanie celowo nie pobiera danych klienta. */
export async function loadCalendar(payload: Payload): Promise<CalendarOrder[]> {
  const orders = await payload.find({
    collection: 'orders',
    where: { status: { in: ACTIVE_STATUSES } },
    depth: 0,
    limit: 500,
    sort: 'createdAt',
    select: { orderNumber: true, status: true, isTest: true, createdAt: true, dueDate: true, items: true },
  })
  const productIds = [...new Set(orders.docs.flatMap((order) => (order.items ?? []).flatMap((item) => relId(item.product) ?? [])))]
  const products = await payload.find({ collection: 'products', where: { id: { in: productIds } }, depth: 0, pagination: false, select: { leadTime: true } })
  const leadTimes = new Map(products.docs.map((product) => [product.id, product.leadTime]))
  return orders.docs.map((order) => ({
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    isTest: Boolean(order.isTest),
    orderedAt: order.createdAt,
    ...dueDay(order.dueDate, order.createdAt, (order.items ?? []).map((item) => leadTimes.get(relId(item.product) ?? 0))),
    items: (order.items ?? []).map((item) => ({
      title: item.title,
      quantity: item.quantity,
      details: item.configuration?.length ? item.configuration.map(({ label, value }) => `${label}: ${value}`).join(', ') : (item.variantName ?? ''),
    })),
  }))
}
