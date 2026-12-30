import type { Payload } from 'payload'

import { sum } from '@/lib/money'
import { loadVisits, salesSince, type VisitSummary } from '@/lib/report'
import { addMonths, today } from '@/lib/production/days'

import { dayOf, lastDayOf, payDay } from './dates'
import { costState, loadInvoiceBoard } from './invoices'
import { loadPayouts } from './payouts'

export type MonthClosing = {
  month: string
  payDay: string
  daysToApprove: number
  payouts: { people: number; paid: number; toPay: number; paidSum: number }
  invoices: { toIssue: number; forKsef: number; toCorrect: number; overdue: number; unpaid: number; unpaidSum: number }
  sales: { orders: number; value: number }
  costs: { invoices: number; value: number }
  visits: Pick<VisitSummary, 'visits' | 'views' | 'sources'>
}

/** Miesiąc do zamknięcia: do 10. dnia (i dłużej, póki czegoś brakuje) zajmujemy się poprzednim. */
export const closingMonth = (now: Date = new Date()): string => addMonths(today(now).slice(0, 7), -1)

/** Wszystko, co trzeba domknąć do 10. dnia, i liczby do raportu miesiąca. Bez danych klientów i nazwisk pracowników. */
export async function loadMonthClosing(payload: Payload, month: string, now: Date = new Date()): Promise<MonthClosing> {
  const from = `${month}-01`
  const to = lastDayOf(month)
  const day = today(now)
  const [payouts, board, orders, costs, visits] = await Promise.all([
    loadPayouts(payload, month),
    loadInvoiceBoard(payload),
    payload.find({
      collection: 'orders',
      // Zapas jednego dnia z każdej strony, bo baza liczy w UTC, a miesiąc — według czasu w Polsce.
      where: { and: [{ createdAt: { greater_than_equal: `${lastDayOf(addMonths(month, -1))}T00:00:00.000Z` } }, { createdAt: { less_than_equal: `${addMonths(month, 1)}-01T23:59:59.999Z` } }] },
      select: { status: true, total: true, isTest: true, createdAt: true },
      depth: 0,
      pagination: false,
    }),
    payload.find({
      collection: 'invoices',
      where: { and: [{ kind: { equals: 'cost' } }, { issueDate: { greater_than_equal: `${lastDayOf(addMonths(month, -1))}T00:00:00.000Z` } }, { issueDate: { less_than_equal: `${addMonths(month, 1)}-01T23:59:59.999Z` } }] },
      select: { issueDate: true, gross: true },
      depth: 0,
      pagination: false,
    }),
    loadVisits(payload, from, to),
  ])
  const monthCosts = costs.docs.filter((invoice) => {
    const issued = dayOf(invoice.issueDate)
    return issued !== null && issued >= from && issued <= to
  })
  const open = payouts.filter((row) => !row.paidAt)
  return {
    month,
    payDay: payDay(month),
    daysToApprove: payouts.reduce((count, row) => count + row.waitingDays, 0),
    payouts: {
      people: payouts.filter((row) => row.paidAt || row.total !== 0 || row.days > 0).length,
      paid: payouts.filter((row) => row.paidAt).length,
      toPay: sum(open.map((row) => Math.max(row.total, 0))),
      paidSum: sum(payouts.filter((row) => row.paidAt).map((row) => row.total)),
    },
    invoices: {
      toIssue: board.toIssue.length,
      forKsef: board.forKsef.length,
      toCorrect: board.toCorrect.length,
      overdue: board.costs.filter((invoice) => costState(invoice.dueDate, day) === 'overdue').length,
      unpaid: board.costs.length,
      unpaidSum: sum(board.costs.map((invoice) => invoice.gross)),
    },
    sales: salesSince(orders.docs, from, to),
    costs: { invoices: monthCosts.length, value: sum(monthCosts.map((invoice) => invoice.gross)) },
    visits: { visits: visits.visits, views: visits.views, sources: visits.sources },
  }
}

export type Step = { key: string; label: string; done: boolean; detail: string; href: string; action: string }

/** Lista kontrolna miesiąca w kolejności, w jakiej warto ją robić. */
export function closingSteps(data: MonthClosing, text: { money: (value: number) => string; date: (day: string) => string }): Step[] {
  const { payouts, invoices } = data
  const query = `?miesiac=${data.month}`
  const sale = [invoices.toIssue && `do wystawienia: ${invoices.toIssue}`, invoices.forKsef && `do wysłania do KSeF: ${invoices.forKsef}`, invoices.toCorrect && `do korekty: ${invoices.toCorrect}`].filter(Boolean)
  return [
    {
      key: 'days',
      label: 'Zatwierdź dni pracy',
      done: data.daysToApprove === 0,
      detail: data.daysToApprove === 0 ? 'Nic nie czeka.' : `Niezatwierdzone dni: ${data.daysToApprove}. Bez tego nie wejdą do wypłaty.`,
      href: '/praca/zatwierdzanie',
      action: 'Dni pracy',
    },
    {
      key: 'payouts',
      label: `Wypłać wynagrodzenia do ${text.date(data.payDay)}`,
      done: payouts.paid === payouts.people && data.daysToApprove === 0,
      detail: payouts.people === 0 ? 'Brak zatwierdzonej pracy w tym miesiącu.' : `Wypłacono ${payouts.paid} z ${payouts.people}.${payouts.toPay > 0 ? ` Zostało ${text.money(payouts.toPay)}.` : ''}`,
      href: `/praca/wyplaty${query}`,
      action: 'Wypłaty',
    },
    {
      key: 'sales',
      label: 'Wystaw faktury sprzedaży',
      done: sale.length === 0,
      detail: sale.length === 0 ? 'Wszystkie wystawione.' : `${sale.join(', ').replace(/^./, (letter) => letter.toUpperCase())}.`,
      href: '/praca/faktury',
      action: 'Faktury',
    },
    {
      key: 'costs',
      label: 'Zapłać faktury za zakupy',
      done: invoices.unpaid === 0,
      detail: invoices.unpaid === 0 ? 'Wszystkie wpisane faktury są zapłacone.' : `Niezapłacone: ${invoices.unpaid}, razem ${text.money(invoices.unpaidSum)}.${invoices.overdue > 0 ? ` Po terminie: ${invoices.overdue}.` : ''}`,
      href: '/praca/faktury',
      action: 'Faktury',
    },
  ]
}
