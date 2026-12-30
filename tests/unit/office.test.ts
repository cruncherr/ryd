import { describe, expect, it } from 'vitest'

import { cleanAccount, formatAccount, isAccount } from '@/lib/office/account'
import { easter, isWorkday, payDay } from '@/lib/office/dates'
import { buildInvoice, costState, invoiceNumber, KSEF_NUMBER, missingForInvoice, needsInvoice, splitVat } from '@/lib/office/invoices'
import { ksefXml } from '@/lib/office/ksef'
import { closingMonth, closingSteps, type MonthClosing } from '@/lib/office/month'
import { payoutRows, payoutTotal } from '@/lib/office/payouts'
import { cleanCode, hashCode, newCode, showCode } from '@/lib/office/reports'
import type { Order, Payout, Setting } from '@/payload-types'

describe('terminy', () => {
  it('zna święta ruchome i stałe', () => {
    expect([2025, 2026, 2027, 2028].map(easter)).toEqual(['2025-04-20', '2026-04-05', '2027-03-28', '2028-04-16'])
    expect(['2027-03-29', '2027-05-27', '2027-01-06', '2026-12-24', '2027-01-09'].map(isWorkday)).toEqual([false, false, false, false, false])
    expect(isWorkday('2027-01-08')).toBe(true)
  })

  it('wypłata wypada 10. dnia, a w dzień wolny — wcześniej', () => {
    // 10 stycznia 2027 to niedziela, 10 lutego — środa, 10 kwietnia — sobota.
    expect([payDay('2026-12'), payDay('2027-01'), payDay('2027-03')]).toEqual(['2027-01-08', '2027-02-10', '2027-04-09'])
  })

  it('zamyka poprzedni miesiąc według czasu w Polsce', () => {
    expect(closingMonth(new Date('2027-01-31T23:30:00Z'))).toBe('2027-01')
    expect(closingMonth(new Date('2027-01-05T10:00:00Z'))).toBe('2026-12')
  })
})

describe('numer konta', () => {
  it('sprawdza sumę kontrolną', () => {
    expect(isAccount('PL61 1090 1014 0000 0712 1981 2874')).toBe(true)
    expect(isAccount('61109010140000071219812874')).toBe(true)
    expect(isAccount('61 1090 1014 0000 0712 1981 2847')).toBe(false)
    expect(isAccount('123')).toBe(false)
    expect(formatAccount('PL61109010140000071219812874')).toBe('61 1090 1014 0000 0712 1981 2874')
    expect(cleanAccount(null)).toBe('')
  })
})

describe('wypłaty', () => {
  const people = [
    { id: 1, name: 'Żaneta', bankAccount: null },
    { id: 2, name: 'Adam', bankAccount: 'x' },
    { id: 3, name: 'Bez pracy', bankAccount: null },
  ]
  const day = (id: number, employee: number, date: string, status: 'approved' | 'submitted', total: number, payout: number | null = null) => ({ id, employee, date, status, total, payout })

  it('liczy zatwierdzone dni, dolicza zaległe i pomija już wypłacone', () => {
    const rows = payoutRows(
      '2026-12',
      people,
      [day(1, 1, '2026-12-01', 'approved', 100.1), day(2, 1, '2026-12-02', 'approved', 200.2), day(3, 1, '2026-11-30', 'approved', 50), day(4, 1, '2026-12-03', 'submitted', 999), day(5, 1, '2026-12-04', 'approved', 70, 9)],
      [{ id: 5, employee: 1, month: '2026-12', status: 'draft', adjustments: [{ id: 'a', kind: 'bonus', amount: 100 }, { id: 'b', kind: 'tax', amount: 50.3 }] } as Payout],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ name: 'Żaneta', base: 350.3, days: 3, earlier: 50, waitingDays: 1, total: 400, paidAt: null, payoutId: 5 })
  })

  it('zapisana wypłata pokazuje kwotę z dnia zapisu', () => {
    const rows = payoutRows('2026-12', people, [day(9, 2, '2026-12-30', 'approved', 40)], [
      { id: 6, employee: 2, month: '2026-12', status: 'paid', base: 300, days: 4, total: 250, paidAt: '2027-01-08T12:00:00.000Z', adjustments: [{ id: 'c', kind: 'advance', amount: 50 }] } as Payout,
    ])
    expect(rows[0]).toMatchObject({ name: 'Adam', base: 300, days: 4, total: 250, paidAt: '2027-01-08T12:00:00.000Z' })
  })

  it('potrącenia odejmuje, premie dodaje', () => {
    expect(payoutTotal(100, [{ kind: 'bonus', amount: 0.1 }, { kind: 'advance', amount: 0.2 }, { kind: 'deduction', amount: 10 }])).toBe(89.9)
  })
})

const settings = {
  company: { legalName: 'Meble & Syn "Test" Sp. z o.o.', street: 'Leśna 1', postalCode: '00-001', city: 'Warszawa', nip: '526-000-12-46' },
  invoicing: { vat: '23', prefix: 'FV' },
  payments: { bankAccount: 'PL61 1090 1014 0000 0712 1981 2874' },
} as unknown as Setting

const order = {
  id: 7,
  orderNumber: 'VEL-1001',
  status: 'confirmed',
  paymentStatus: 'pending',
  paymentMethod: 'transfer',
  items: [
    { title: 'Narożnik Velaro Grand', variantName: 'Jasnoszary <szary>', quantity: 1, unitPrice: 5500, lineTotal: 5500, discount: 0 },
    { title: 'Puf', quantity: 2, unitPrice: 499.5, lineTotal: 999, discount: 99.9 },
  ],
  shippingMethodName: 'Transport z wniesieniem',
  shippingCost: 199,
  paymentFee: 0,
  discountTotal: 99.9,
  total: 6598.1,
  firstName: 'Jan',
  lastName: 'Nowak',
  shippingAddress: { street: 'Polna 2', postalCode: '30-001', city: 'Kraków' },
  invoice: { wanted: true, companyName: 'Hotel Test', nip: '5260001246', address: null },
  createdAt: '2027-01-05T10:00:00.000Z',
} as unknown as Order

const issue = { number: 'FV/1/01/2027', issueDate: '2027-01-08', saleDate: '2027-01-07' }

describe('faktury', () => {
  it('rozbija brutto na netto i VAT bez gubienia grosza', () => {
    expect(splitVat(123, '23')).toEqual({ net: 100, vat: 23 })
    expect(splitVat(6598.1, '23')).toEqual({ net: 5364.31, vat: 1233.79 })
    expect(splitVat(100, 'zw')).toEqual({ net: 100, vat: 0 })
  })

  it('przepisuje zamówienie co do grosza', () => {
    const invoice = buildInvoice(order, settings, issue)
    expect(invoice.lines.map((line) => line.gross)).toEqual([5500, 899.1, 199])
    expect(invoice).toMatchObject({ gross: 6598.1, net: 5364.31, vat: 1233.79, buyer: { name: 'Hotel Test', nip: '5260001246', address: ['Polna 2', '30-001 Kraków'] } })
    expect(invoice.payment).toEqual({ method: 'transfer', paid: false, dueDate: '2027-01-15', account: '61109010140000071219812874' })
    expect(() => buildInvoice({ ...order, total: 6598 }, settings, issue)).toThrow()
  })

  it('klient prywatny nie ma na fakturze NIP', () => {
    const invoice = buildInvoice({ ...order, invoice: { wanted: false }, paymentStatus: 'paid' } as Order, settings, issue)
    expect(invoice.buyer).toMatchObject({ name: 'Jan Nowak', nip: null })
    expect(invoice.payment).toMatchObject({ paid: true, dueDate: null })
  })

  it('plik do KSeF zawiera kwoty i nie psuje się na znakach specjalnych', () => {
    const xml = ksefXml(buildInvoice(order, settings, issue), new Date('2027-01-08T09:00:00Z'))
    expect(xml).toContain('<P_13_1>5364.31</P_13_1><P_14_1>1233.79</P_14_1><P_15>6598.10</P_15>')
    expect(xml).toContain('<P_6>2027-01-07</P_6>')
    expect(xml).toContain('Meble &#38; Syn &#34;Test&#34;')
    expect(xml).not.toContain('<szary>')
    expect(ksefXml(buildInvoice(order, { ...settings, invoicing: { vat: 'zw' } } as Setting, issue))).toContain('<P_19A>art. 113 ust. 1 ustawy o VAT</P_19A>')
  })

  it('mówi, czego brakuje w ustawieniach', () => {
    expect(missingForInvoice(settings)).toEqual([])
    expect(missingForInvoice({} as Setting)).toHaveLength(4)
  })

  it('czeka z fakturą firmową na zapłatę lub wysyłkę i pomija zamówienia testowe', () => {
    expect(needsInvoice(order)).toBe(false)
    expect(needsInvoice({ ...order, paymentStatus: 'paid' })).toBe(true)
    expect(needsInvoice({ ...order, status: 'shipped' })).toBe(true)
    expect(needsInvoice({ ...order, paymentStatus: 'paid', isTest: true })).toBe(false)
  })

  it('numeruje i rozpoznaje terminy', () => {
    expect(invoiceNumber('SKLEP', 12, '2027-03')).toBe('SKLEP/12/03/2027')
    expect(['2027-01-07T12:00:00Z', '2027-01-15T12:00:00Z', '2027-01-16T12:00:00Z', null].map((due) => costState(due, '2027-01-08'))).toEqual(['overdue', 'soon', 'later', 'none'])
    expect(KSEF_NUMBER.test('5260001246-20270108-0123456789AB-CD')).toBe(true)
    expect(KSEF_NUMBER.test('FV/1/01/2027')).toBe(false)
  })
})

describe('zgłoszenia anonimowe', () => {
  it('kod da się przepisać z kreskami i małymi literami, a zapisuje się tylko skrót', () => {
    const code = newCode()
    expect(showCode(code)).toMatch(/^([A-Z2-9]{4}-){3}[A-Z2-9]{4}$/)
    expect(cleanCode(` ${showCode(code).toLowerCase()} `)).toBe(code)
    expect(cleanCode('ABCD')).toBeNull()
    expect(cleanCode('0000-0000-0000-0000')).toBeNull()
    expect(hashCode(code)).not.toContain(code)
  })
})

describe('lista miesiąca', () => {
  const data: MonthClosing = {
    month: '2026-12',
    payDay: '2027-01-08',
    daysToApprove: 0,
    payouts: { people: 2, paid: 2, toPay: 0, paidSum: 500 },
    invoices: { toIssue: 0, forKsef: 0, toCorrect: 0, overdue: 0, unpaid: 0, unpaidSum: 0 },
    sales: { orders: 0, value: 0 },
    costs: { invoices: 0, value: 0 },
    visits: { visits: 0, views: 0, sources: [] },
  }
  const text = { money: (value: number) => `${value} zł`, date: (day: string) => day }

  it('odhacza zrobione i mówi, co zostało', () => {
    expect(closingSteps(data, text).every((step) => step.done)).toBe(true)
    const open = closingSteps({ ...data, daysToApprove: 1, payouts: { people: 2, paid: 1, toPay: 100, paidSum: 5 }, invoices: { ...data.invoices, toIssue: 2, forKsef: 1, overdue: 1, unpaid: 3, unpaidSum: 90 } }, text)
    expect(open.map((step) => step.done)).toEqual([false, false, false, false])
    expect(open[1]?.detail).toBe('Wypłacono 1 z 2. Zostało 100 zł.')
    expect(open[2]?.detail).toBe('Do wystawienia: 2, do wysłania do KSeF: 1.')
    expect(open[3]?.detail).toContain('Po terminie: 1.')
  })
})
