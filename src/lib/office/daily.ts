import type { Payload } from 'payload'

import { today } from '@/lib/production/days'

import { dayOf } from './dates'
import { costState, loadInvoiceBoard } from './invoices'
import { closingMonth, loadMonthClosing } from './month'

/** Biurowa część codziennego raportu: terminy i kwoty, bez nazwisk pracowników, treści zgłoszeń i danych klientów. */
export async function officeReport(payload: Payload, now: Date = new Date()) {
  const day = today(now)
  const [closing, board, reports] = await Promise.all([
    loadMonthClosing(payload, closingMonth(now), now),
    loadInvoiceBoard(payload),
    payload.count({ collection: 'reports', where: { status: { equals: 'new' } } }),
  ])
  const costs = board.costs.map((invoice) => ({ supplier: invoice.partner, number: invoice.number, due: dayOf(invoice.dueDate), gross: invoice.gross, state: costState(invoice.dueDate, day) }))
  return {
    closing,
    ordersToInvoice: board.toIssue.map((order) => order.orderNumber),
    invoicesForKsef: board.forKsef.map((invoice) => invoice.number),
    invoicesToCorrect: board.toCorrect.map((invoice) => invoice.number),
    costsOverdue: costs.filter((invoice) => invoice.state === 'overdue'),
    costsDueIn7Days: costs.filter((invoice) => invoice.state === 'soon'),
    newAnonymousReports: reports.totalDocs,
  }
}
