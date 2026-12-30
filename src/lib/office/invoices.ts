import type { Payload } from 'payload'

import { fromGrosze, sum, toGrosze } from '@/lib/money'
import { customerFullName } from '@/lib/orders/view'
import { addDays } from '@/lib/production/days'
import { normalizeNip } from '@/lib/validation'
import type { Invoice, Order, Setting } from '@/payload-types'

import { cleanAccount } from './account'
import { dayOf } from './dates'

export const VAT_RATES = [
  { value: '23', label: 'Czynny podatnik VAT (meble: 23%)' },
  { value: 'zw', label: 'Sprzedawca zwolniony z VAT' },
] as const
export type VatRate = (typeof VAT_RATES)[number]['value']
export const DEFAULT_EXEMPTION = 'art. 113 ust. 1 ustawy o VAT'

export type InvoiceLine = { name: string; quantity: number; unitGross: number; discount: number; gross: number }

/** Pełna treść faktury zapisana w chwili wystawienia. Późniejsza zmiana danych firmy czy zamówienia jej nie rusza. */
export type InvoiceDocument = {
  number: string
  issueDate: string
  saleDate: string
  seller: { name: string; nip: string; street: string; city: string }
  buyer: { name: string; nip: string | null; address: string[] }
  lines: InvoiceLine[]
  rate: VatRate
  exemption: string | null
  net: number
  vat: number
  gross: number
  payment: { method: Order['paymentMethod']; paid: boolean; dueDate: string | null; account: string | null }
  orderNumber: string
}

/** Kwota brutto rozbita na netto i VAT (sprzedaż liczona od cen brutto). */
export function splitVat(gross: number, rate: VatRate): { net: number; vat: number } {
  if (rate === 'zw') return { net: gross, vat: 0 }
  const percent = Number(rate)
  const vat = fromGrosze(Math.round((toGrosze(gross) * percent) / (100 + percent)))
  return { net: sum([gross, -vat]), vat }
}

type BilledOrder = Pick<Order, 'items' | 'shippingCost' | 'paymentFee' | 'total' | 'discountTotal' | 'shippingMethodName'>

export function invoiceLinesOf(order: BilledOrder): InvoiceLine[] {
  const lines = order.items.map((item) => ({
    name: [item.title, item.variantName].filter(Boolean).join(', '),
    quantity: item.quantity,
    unitGross: item.unitPrice,
    discount: item.discount ?? 0,
    gross: sum([item.lineTotal, -(item.discount ?? 0)]),
  }))
  const extra = (name: string, value: number | null | undefined): InvoiceLine[] => (value ? [{ name, quantity: 1, unitGross: value, discount: 0, gross: value }] : [])
  return [...lines, ...extra(order.shippingMethodName ? `Dostawa: ${order.shippingMethodName}` : 'Dostawa', order.shippingCost), ...extra('Opłata za pobranie', order.paymentFee)]
}

/** Czego brakuje w ustawieniach, żeby wystawić fakturę. */
export function missingForInvoice(settings: Setting): string[] {
  const company = settings.company ?? {}
  const missing: string[] = []
  if (!company.legalName) missing.push('pełna nazwa firmy')
  if (!company.street || !company.postalCode || !company.city) missing.push('adres firmy')
  if (!/^\d{10}$/.test(normalizeNip(company.nip))) missing.push('poprawny NIP')
  if (!settings.invoicing?.vat) missing.push('informacja, czy jesteś płatnikiem VAT')
  return missing
}

export type Issue = { number: string; issueDate: string; saleDate: string }

export function buildInvoice(order: Order, settings: Setting, { number, issueDate, saleDate }: Issue): InvoiceDocument {
  const company = settings.company ?? {}
  const rate: VatRate = settings.invoicing?.vat === 'zw' ? 'zw' : '23'
  const lines = invoiceLinesOf(order)
  const gross = sum(lines.map((line) => line.gross))
  // Faktura ma się zgadzać z zamówieniem co do grosza; inaczej lepiej jej nie wystawiać.
  if (toGrosze(gross) !== toGrosze(order.total)) throw new Error('Suma pozycji nie zgadza się z zamówieniem')
  const home = [order.shippingAddress.street, `${order.shippingAddress.postalCode} ${order.shippingAddress.city}`]
  const business = order.invoice?.wanted === true && Boolean(order.invoice.companyName)
  const paid = order.paymentStatus === 'paid'
  return {
    number,
    issueDate,
    saleDate,
    seller: { name: company.legalName ?? '', nip: normalizeNip(company.nip), street: company.street ?? '', city: `${company.postalCode ?? ''} ${company.city ?? ''}`.trim() },
    buyer: {
      name: business ? (order.invoice?.companyName ?? '') : customerFullName(order),
      nip: business ? normalizeNip(order.invoice?.nip) || null : null,
      address: business && order.invoice?.address ? [order.invoice.address] : home,
    },
    lines,
    rate,
    exemption: rate === 'zw' ? settings.invoicing?.exemption || DEFAULT_EXEMPTION : null,
    ...splitVat(gross, rate),
    gross,
    payment: {
      method: order.paymentMethod,
      paid,
      dueDate: paid || order.paymentMethod !== 'transfer' ? null : addDays(issueDate, 7),
      account: order.paymentMethod === 'transfer' ? cleanAccount(settings.payments?.bankAccount) || null : null,
    },
    orderNumber: order.orderNumber,
  }
}

export const invoiceNumber = (prefix: string | null | undefined, sequence: number, period: string): string =>
  `${(prefix || 'FV').trim()}/${sequence}/${period.slice(5)}/${period.slice(0, 4)}`

export const documentOf = (invoice: Pick<Invoice, 'document'>): InvoiceDocument | null =>
  invoice.document && typeof invoice.document === 'object' && !Array.isArray(invoice.document) ? (invoice.document as unknown as InvoiceDocument) : null

/** Numer nadany przez KSeF: NIP, data, 12 znaków i suma kontrolna. */
export const KSEF_NUMBER = /^\d{10}-\d{8}-[0-9A-F]{12}-[0-9A-F]{2}$/

/** Faktura dla firmy istnieje dopiero po przyjęciu przez KSeF. */
export const waitsForKsef = (invoice: Pick<Invoice, 'kind' | 'document' | 'ksefNumber'>): boolean => invoice.kind === 'sale' && !invoice.ksefNumber && Boolean(documentOf(invoice)?.buyer.nip)

export type CostState = 'overdue' | 'soon' | 'later' | 'none'

/** Ile czasu zostało na zapłatę: po terminie, w ciągu 7 dni, później albo bez terminu. */
export function costState(dueDate: string | null | undefined, today: string): CostState {
  const due = dayOf(dueDate)
  if (!due) return 'none'
  if (due < today) return 'overdue'
  return due <= addDays(today, 7) ? 'soon' : 'later'
}

type QueueOrder = Pick<Order, 'id' | 'orderNumber' | 'status' | 'paymentStatus' | 'isTest' | 'invoice' | 'total' | 'createdAt'>

/** Zamówienia firmowe, na które trzeba już wystawić fakturę: zapłacone albo wysłane. */
export const needsInvoice = (order: QueueOrder): boolean =>
  !order.isTest && order.status !== 'cancelled' && order.invoice?.wanted === true && (order.paymentStatus === 'paid' || order.status === 'shipped' || order.status === 'completed')

export async function loadInvoiceBoard(payload: Payload) {
  const [orders, sales, unpaidCosts] = await Promise.all([
    payload.find({
      collection: 'orders',
      where: { and: [{ 'invoice.wanted': { equals: true } }, { isTest: { not_equals: true } }, { status: { not_equals: 'cancelled' } }] },
      select: { orderNumber: true, status: true, paymentStatus: true, isTest: true, invoice: true, total: true, createdAt: true },
      depth: 0,
      pagination: false,
      sort: 'createdAt',
    }),
    payload.find({ collection: 'invoices', where: { kind: { equals: 'sale' } }, depth: 0, pagination: false, sort: '-issueDate' }),
    payload.find({ collection: 'invoices', where: { and: [{ kind: { equals: 'cost' } }, { paidAt: { exists: false } }] }, depth: 0, pagination: false, sort: 'dueDate' }),
  ])
  const issued = new Set(sales.docs.map((invoice) => (typeof invoice.order === 'object' ? invoice.order?.id : invoice.order)))
  const ids = [...issued].filter((id): id is number => typeof id === 'number')
  const invoiced = ids.length
    ? await payload.find({ collection: 'orders', where: { id: { in: ids } }, select: { status: true, paymentStatus: true }, depth: 0, pagination: false })
    : { docs: [] }
  const orderOf = new Map(invoiced.docs.map((order) => [order.id, order]))
  const stateOf = (invoice: Invoice) => {
    const order = typeof invoice.order === 'number' ? orderOf.get(invoice.order) : undefined
    return { undone: order?.status === 'cancelled' || order?.paymentStatus === 'refunded', paid: Boolean(invoice.paidAt) || order?.paymentStatus === 'paid' }
  }
  return {
    toIssue: orders.docs.filter((order) => needsInvoice(order) && !issued.has(order.id)),
    sales: sales.docs,
    forKsef: sales.docs.filter(waitsForKsef),
    // Zamówienie anulowane lub zwrócone po wystawieniu faktury wymaga korekty.
    toCorrect: sales.docs.filter((invoice) => stateOf(invoice).undone && !invoice.corrected),
    unpaidSales: sales.docs.filter((invoice) => !stateOf(invoice).paid && !stateOf(invoice).undone),
    costs: unpaidCosts.docs,
  }
}
