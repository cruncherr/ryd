import type { Payload } from 'payload'

import { dayOf } from '@/lib/office/dates'
import type { Order } from '@/payload-types'

import { doneKey, itemSide, loadWorkCards, relId, taskWork, WORK_STATUSES } from './board'
import { dueDay } from './calendar'
import { today } from './days'
import type { Segment } from './parts'
import { buildPlan, type Plan, type PlanAbsence, type PlanOrder, type PlanPerson, type PlanStage } from './plan'

/** Dane do planu pracy prosto z bazy. Bez danych klientów: plan widzą też pracownicy. */

export type ScheduleOrder = PlanOrder & { items: string; status: Order['status'] }
export type Schedule = { today: string; plan: Plan; orders: Map<number, ScheduleOrder>; stages: PlanStage[]; people: PlanPerson[]; absences: PlanAbsence[]; daysOff: string[] }

/** Ile sztuk elementów wpisano już do dni pracy i kiedy ostatnio pracował przy zamówieniu dany dział. */
async function loadProgress(payload: Payload, orderIds: number[]) {
  const done = new Map<string, number>()
  const last = new Map<string, string>()
  if (orderIds.length === 0) return { done, last }
  const days = await payload.find({ collection: 'work-days', where: { 'entries.shopOrder': { in: orderIds } }, depth: 0, pagination: false, select: { entries: true, date: true } })
  for (const day of days.docs) {
    for (const entry of day.entries ?? []) {
      const order = relId(entry.shopOrder)
      if (!order || !entry.orderItem || !entry.partId) continue
      const key = doneKey(order, entry.orderItem, entry.partId, entry.segment)
      done.set(key, (done.get(key) ?? 0) + entry.quantity)
      const place = `${order}|${entry.segment}`
      if (day.date > (last.get(place) ?? '')) last.set(place, day.date)
    }
  }
  return { done, last }
}

export async function loadSchedule(payload: Payload, now: string = today()): Promise<Schedule> {
  const [orders, production, employees, absenceDocs] = await Promise.all([
    payload.find({
      collection: 'orders',
      where: { status: { in: WORK_STATUSES } },
      depth: 0,
      sort: 'createdAt',
      limit: 300,
      select: { orderNumber: true, status: true, items: true, isTest: true, createdAt: true, confirmedAt: true, dueDate: true },
    }),
    payload.findGlobal({ slug: 'production', depth: 0 }),
    payload.find({ collection: 'employees', where: { active: { not_equals: false } }, depth: 0, pagination: false, sort: 'name', select: { name: true, segments: true } }),
    payload.find({ collection: 'absences', where: { to: { greater_than_equal: `${now}T00:00:00.000Z` } }, depth: 0, pagination: false }),
  ])
  const ids = orders.docs.map((order) => order.id)
  const productIds = [...new Set(orders.docs.flatMap((order) => (order.items ?? []).flatMap((item) => relId(item.product) ?? [])))]
  const [cards, progress, steps, products] = await Promise.all([
    ids.length > 0 ? loadWorkCards(payload) : [],
    loadProgress(payload, ids),
    payload.find({ collection: 'plan-steps', where: { order: { in: ids } }, depth: 0, pagination: false }),
    payload.find({ collection: 'products', where: { id: { in: productIds } }, depth: 0, pagination: false, select: { resale: true, leadTime: true } }),
  ])
  const byProduct = new Map(cards.map((card) => [card.productId, card]))
  const info = new Map(products.docs.map((product) => [product.id, product]))

  const stages: PlanStage[] = (production.stages ?? []).flatMap((stage) =>
    stage.id
      ? [{ id: stage.id, name: stage.name, segment: stage.segment ?? null, days: Math.max(1, stage.days), waitAfter: stage.waitAfter ?? 0, people: (stage.people ?? []).flatMap((person) => relId(person) ?? []), together: Boolean(stage.together) }]
      : [],
  )
  const people: PlanPerson[] = employees.docs.map(({ id, name, segments }) => ({ id, name, segments: segments ?? [] }))
  const absences: PlanAbsence[] = absenceDocs.docs.flatMap((absence) => {
    const [employee, from, to] = [relId(absence.employee), dayOf(absence.from), dayOf(absence.to)]
    return employee && from && to ? [{ employee, from, to }] : []
  })
  const daysOff = (production.daysOff ?? []).flatMap((row) => dayOf(row.day) ?? [])

  /** Dział skończył zamówienie, gdy wszystkie jego elementy są wpisane do dni pracy. */
  const finished = (order: (typeof orders.docs)[number], segment: Segment): string | null => {
    const work = (order.items ?? []).flatMap((item) => {
      const card = byProduct.get(relId(item.product))
      return card ? taskWork(card, order.id, item, progress.done, [segment]) : []
    })
    return work.length > 0 && work.every((row) => row.left === 0) ? (progress.last.get(`${order.id}|${segment}`) ?? null) : null
  }

  const planned = orders.docs.map((order): ScheduleOrder => {
    const rows = steps.docs.filter((step) => relId(step.order) === order.id)
    const done: Record<string, string> = {}
    const assigned: Record<string, number> = {}
    for (const stage of stages) {
      const step = rows.find((row) => row.stage === stage.id)
      const doneOn = step?.doneOn ?? (stage.segment ? finished(order, stage.segment) : null)
      if (doneOn) done[stage.id] = doneOn
      const person = relId(step?.employee)
      if (person) assigned[stage.id] = person
    }
    const items = order.items ?? []
    const names = items.map((item) => {
      const card = byProduct.get(relId(item.product))
      const side = card?.corner ? (itemSide(item, card.side) === 'left' ? ', lewy' : ', prawy') : ''
      return `${item.quantity > 1 ? `${item.quantity} × ` : ''}${item.title}${side}`
    })
    return {
      id: order.id,
      number: order.orderNumber ?? `#${order.id}`,
      title: items[0] ? `${names[0]}${items.length > 1 ? ` i ${items.length - 1} więcej` : ''}` : 'Zamówienie',
      items: names.join(', '),
      status: order.status,
      start: today(new Date(order.confirmedAt ?? order.createdAt)),
      due: dueDay(order.dueDate, order.createdAt, items.map((item) => info.get(relId(item.product) ?? 0)?.leadTime)).due,
      isTest: Boolean(order.isTest),
      made: items.some((item) => !info.get(relId(item.product) ?? 0)?.resale),
      done,
      assigned,
    }
  })

  return {
    today: now,
    plan: buildPlan({ orders: planned, stages, people, absences, daysOff, today: now }),
    orders: new Map(planned.map((order) => [order.id, order])),
    stages,
    people,
    absences,
    daysOff,
  }
}

/** Kto dziś (albo w podanym dniu) jest nieobecny. */
export const absentOn = (schedule: Pick<Schedule, 'people' | 'absences'>, day: string): PlanPerson[] =>
  schedule.people.filter((person) => schedule.absences.some((item) => item.employee === person.id && item.from <= day && day <= item.to))

/** Zamówienia, które według planu wyjadą po obiecanym terminie. */
export const delayed = (schedule: Pick<Schedule, 'plan' | 'orders'>): ScheduleOrder[] =>
  [...schedule.orders.values()].filter((order) => order.due && (schedule.plan.finish.get(order.id) ?? '') > order.due)
