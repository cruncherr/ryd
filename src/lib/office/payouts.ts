import type { Payload, PayloadRequest } from 'payload'

import { sum } from '@/lib/money'
import { relId } from '@/lib/production/board'
import type { Payout, WorkDay } from '@/payload-types'

import { lastDayOf } from './dates'

export const ADJUSTMENTS = [
  { value: 'bonus', label: 'Premia lub dodatek', sign: 1 },
  { value: 'tax', label: 'Podatek i składki', sign: -1 },
  { value: 'advance', label: 'Wypłacona zaliczka', sign: -1 },
  { value: 'deduction', label: 'Inne potrącenie', sign: -1 },
] as const

export type AdjustmentKind = (typeof ADJUSTMENTS)[number]['value']
export type Adjustment = { id: string; kind: AdjustmentKind; amount: number; note: string | null }

export const signOf = (kind: AdjustmentKind): 1 | -1 => ADJUSTMENTS.find((item) => item.value === kind)?.sign ?? -1

export const payoutTotal = (base: number, adjustments: Array<Pick<Adjustment, 'kind' | 'amount'>>): number =>
  sum([base, ...adjustments.map((item) => item.amount * signOf(item.kind))])

export type PayoutRow = {
  employeeId: number
  name: string
  account: string | null
  /** Zatwierdzona i jeszcze niewypłacona praca do końca miesiąca (albo kwota z zamkniętej wypłaty). */
  base: number
  days: number
  /** Część kwoty z wcześniejszych miesięcy — np. dzień zatwierdzony już po poprzedniej wypłacie. */
  earlier: number
  waitingDays: number
  adjustments: Adjustment[]
  total: number
  payoutId: number | null
  paidAt: string | null
}

type Day = Pick<WorkDay, 'id' | 'employee' | 'date' | 'status' | 'total' | 'payout'>
type Person = { id: number; name: string; bankAccount?: string | null }

export const toAdjustments = (payout: Pick<Payout, 'adjustments'> | undefined): Adjustment[] =>
  (payout?.adjustments ?? []).map((item) => ({ id: item.id ?? '', kind: item.kind, amount: item.amount, note: item.note ?? null }))

/** Jedna pozycja na osobę. Dzień raz wypłacony nie wraca, a zatwierdzony później dolicza się do kolejnej wypłaty. */
export function payoutRows(month: string, people: Person[], days: Day[], payouts: Payout[]): PayoutRow[] {
  return people
    .flatMap((person): PayoutRow[] => {
      const payout = payouts.find((item) => relId(item.employee) === person.id)
      const mine = days.filter((day) => relId(day.employee) === person.id && day.payout == null)
      const waitingDays = mine.filter((day) => day.status !== 'approved').length
      const adjustments = toAdjustments(payout)
      const shared = { employeeId: person.id, name: person.name, account: person.bankAccount ?? null, waitingDays, adjustments, payoutId: payout?.id ?? null }
      if (payout?.status === 'paid') {
        return [{ ...shared, base: payout.base ?? 0, days: payout.days ?? 0, earlier: 0, total: payout.total ?? 0, paidAt: payout.paidAt ?? null }]
      }
      const ready = mine.filter((day) => day.status === 'approved')
      if (ready.length === 0 && waitingDays === 0 && adjustments.length === 0) return []
      const base = sum(ready.map((day) => day.total ?? 0))
      const earlier = sum(ready.filter((day) => day.date < `${month}-01`).map((day) => day.total ?? 0))
      return [{ ...shared, base, days: ready.length, earlier, total: payoutTotal(base, adjustments), paidAt: null }]
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pl'))
}

/** Dni jednej osoby (lub wszystkich), których nie objęła jeszcze żadna wypłata. */
export async function loadUnpaidDays(payload: Payload, month: string, employeeId?: number, req?: PayloadRequest): Promise<Day[]> {
  const found = await payload.find({
    collection: 'work-days',
    where: { and: [{ date: { less_than_equal: lastDayOf(month) } }, { payout: { exists: false } }, ...(employeeId ? [{ employee: { equals: employeeId } }] : [])] },
    select: { employee: true, date: true, status: true, total: true, payout: true },
    depth: 0,
    pagination: false,
    req,
  })
  return found.docs
}

export async function loadPayouts(payload: Payload, month: string): Promise<PayoutRow[]> {
  const [people, days, payouts] = await Promise.all([
    payload.find({ collection: 'employees', depth: 0, pagination: false, select: { name: true, bankAccount: true } }),
    loadUnpaidDays(payload, month),
    payload.find({ collection: 'payouts', where: { month: { equals: month } }, depth: 0, pagination: false }),
  ])
  return payoutRows(month, people.docs, days, payouts.docs)
}

/** Wypłaty jednego pracownika za dany miesiąc — to, co widzi on sam. */
export async function loadOwnPayout(payload: Payload, month: string, employeeId: number): Promise<Payout | null> {
  const found = await payload.find({
    collection: 'payouts',
    where: { and: [{ month: { equals: month } }, { employee: { equals: employeeId } }, { status: { equals: 'paid' } }] },
    depth: 0,
    limit: 1,
  })
  return found.docs[0] ?? null
}
