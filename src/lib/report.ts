import type { Payload } from 'payload'

import { sum } from '@/lib/money'
import { missingForSale } from '@/lib/productInfo'
import type { Order, Visit } from '@/payload-types'

import { blockingProblems, getLaunchChecklist } from './launch'
import { groupOrders } from './production/calendar'
import { addDays, today } from './production/days'
import { loadCalendar } from './production/orders'

/** Dane do codziennego raportu: same liczby, numery zamówień i nazwy mebli. Nigdy dane klientów. */

export type VisitSummary = {
  visits: number
  views: number
  sources: Array<{ name: string; visits: number }>
  pages: Array<{ path: string; views: number }>
}

const top = (totals: Map<string, number>, count: number): Array<[string, number]> => [...totals].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pl')).slice(0, count)

export function visitSummary(rows: Array<Pick<Visit, 'path' | 'source' | 'views' | 'visits'>>): VisitSummary {
  const sources = new Map<string, number>()
  const pages = new Map<string, number>()
  for (const row of rows) {
    if (row.visits > 0) sources.set(row.source, (sources.get(row.source) ?? 0) + row.visits)
    pages.set(row.path, (pages.get(row.path) ?? 0) + row.views)
  }
  return {
    visits: rows.reduce((total, row) => total + row.visits, 0),
    views: rows.reduce((total, row) => total + row.views, 0),
    sources: top(sources, 8).map(([name, visits]) => ({ name, visits })),
    pages: top(pages, 8).map(([path, views]) => ({ path, views })),
  }
}

export async function loadVisits(payload: Payload, from: string, to: string): Promise<VisitSummary> {
  const rows = await payload.find({
    collection: 'visits',
    where: { and: [{ day: { greater_than_equal: from } }, { day: { less_than_equal: to } }] },
    pagination: false,
    depth: 0,
  })
  return visitSummary(rows.docs)
}

type Sale = Pick<Order, 'status' | 'total' | 'isTest' | 'createdAt'>

/** Sprzedaż bez zamówień testowych i anulowanych. */
export function salesSince(orders: Sale[], from: string, to: string): { orders: number; value: number } {
  const mine = orders.filter((order) => {
    const day = today(new Date(order.createdAt))
    return !order.isTest && order.status !== 'cancelled' && day >= from && day <= to
  })
  return { orders: mine.length, value: sum(mine.map((order) => order.total)) }
}

export async function buildReport(payload: Payload, now: Date = new Date()) {
  const day = today(now)
  const yesterday = addDays(day, -1)
  const weekAgo = addDays(day, -7)
  const [settings, checklist, recent, calendar, messages, reviews, withdrawals, daysToApprove, missingRates, drafts, visitsYesterday, visitsWeek, visitsBefore] = await Promise.all([
    payload.findGlobal({ slug: 'settings', depth: 0 }),
    getLaunchChecklist(payload),
    payload.find({
      collection: 'orders',
      where: { createdAt: { greater_than_equal: `${addDays(weekAgo, -1)}T00:00:00.000Z` } },
      depth: 0,
      pagination: false,
      select: { status: true, total: true, isTest: true, createdAt: true },
    }),
    loadCalendar(payload),
    payload.count({ collection: 'messages', where: { handled: { not_equals: true } } }),
    payload.count({ collection: 'reviews', where: { status: { equals: 'pending' } } }),
    payload.count({ collection: 'withdrawals', where: { status: { equals: 'new' } } }),
    payload.count({ collection: 'work-days', where: { status: { equals: 'submitted' } } }),
    payload.count({ collection: 'work-days', where: { missing: { greater_than: 0 } } }),
    payload.find({
      collection: 'products',
      where: { _status: { equals: 'draft' } },
      depth: 0,
      pagination: false,
      select: { title: true, price: true, dimensions: true, variants: true },
    }),
    loadVisits(payload, yesterday, yesterday),
    loadVisits(payload, weekAgo, yesterday),
    loadVisits(payload, addDays(weekAgo, -7), addDays(weekAgo, -1)),
  ])
  const orderLine = (order: (typeof calendar)[number]) => ({
    number: order.orderNumber,
    status: order.status,
    test: order.isTest,
    due: order.due,
    estimated: order.estimated,
    furniture: order.items.map((item) => `${item.quantity} × ${item.title}`),
  })
  const groups = groupOrders(calendar, day)
  const group = (key: (typeof groups)[number]['key']) => groups.find((item) => item.key === key)?.orders.map(orderLine) ?? []
  return {
    day,
    store: { live: settings.storeStatus === 'live', toLaunch: blockingProblems(checklist).map((item) => item.label) },
    sales: { yesterday: salesSince(recent.docs, yesterday, yesterday), last7Days: salesSince(recent.docs, weekAgo, yesterday) },
    orders: { newOnes: calendar.filter((order) => order.status === 'new').map(orderLine), late: group('late'), thisWeek: group('week'), nextWeek: group('next'), withoutDate: group('none') },
    toHandle: {
      messages: messages.totalDocs,
      reviews: reviews.totalDocs,
      withdrawals: withdrawals.totalDocs,
      workDaysToApprove: daysToApprove.totalDocs,
      workDaysWithoutRates: missingRates.totalDocs,
    },
    unfinishedFurniture: drafts.docs.flatMap((product) => {
      const missing = missingForSale(product)
      return missing.length > 0 ? [{ title: product.title, missing }] : []
    }),
    visits: { yesterday: visitsYesterday, last7Days: visitsWeek, previous7Days: { visits: visitsBefore.visits, views: visitsBefore.views } },
  }
}
