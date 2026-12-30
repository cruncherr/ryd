import { Check } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { OfficeNav } from '@/components/office/OfficeNav'
import { PrintButton } from '@/components/office/PrintButton'
import { MonthSwitch } from '@/components/production/MonthSwitch'
import { cn } from '@/lib/cn'
import { formatPLN } from '@/lib/money'
import { closingMonth, closingSteps, loadMonthClosing } from '@/lib/office/month'
import { getPayloadClient } from '@/lib/payload'
import { dayLabel, isMonth, monthLabel, today } from '@/lib/production/days'
import { requireOwner } from '@/lib/production/session'

export const metadata: Metadata = { title: 'Zamknięcie miesiąca' }

const numberText = new Intl.NumberFormat('pl-PL')

/** Co miesiąc ta sama lista do 10. dnia: dni pracy, wypłaty, faktury, a na końcu raport. */
export default async function OfficePage({ searchParams }: PageProps<'/praca/biuro'>) {
  await requireOwner()
  const asked = (await searchParams).miesiac
  const now = today()
  const current = now.slice(0, 7)
  const month = isMonth(asked) && asked <= current ? asked : closingMonth()
  const payload = await getPayloadClient()
  const [data, reports] = await Promise.all([loadMonthClosing(payload, month), payload.count({ collection: 'reports', where: { status: { equals: 'new' } } })])
  const steps = closingSteps(data, { money: formatPLN, date: (day) => dayLabel(day).split(', ')[1] ?? day })
  const left = steps.filter((step) => !step.done).length
  const late = data.payDay < now && left > 0
  const running = month === current
  const numbers = [
    { label: 'Sprzedaż', value: formatPLN(data.sales.value), hint: `zamówienia: ${data.sales.orders}` },
    { label: 'Faktury za zakupy', value: formatPLN(data.costs.value), hint: `faktury: ${data.costs.invoices}` },
    { label: 'Wypłaty', value: formatPLN(data.payouts.paidSum), hint: data.payouts.toPay > 0 ? `zostało ${formatPLN(data.payouts.toPay)}` : 'wszystko wypłacone' },
    { label: 'Wejścia do sklepu', value: numberText.format(data.visits.visits), hint: data.visits.sources[0] ? `najwięcej: ${data.visits.sources[0].name}` : 'brak danych' },
  ]

  return (
    <>
      <OfficeNav />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display-3">{running ? 'Bieżący miesiąc' : 'Zamknięcie miesiąca'}</h1>
        <MonthSwitch base="/praca/biuro" max={current} month={month} />
      </div>
      <p className={cn('mt-3', late ? 'font-medium text-danger' : 'text-ink-soft')}>
        {running
          ? `Ten miesiąc zamkniesz do: ${dayLabel(data.payDay)}.`
          : left === 0
            ? 'Wszystko zrobione.'
            : `Zostało do zrobienia: ${left}. ${late ? 'Termin minął' : 'Termin'}: ${dayLabel(data.payDay)}.`}
      </p>

      <ol className="mt-7 divide-y divide-line border-y border-line">
        {steps.map((step, index) => (
          <li className="flex items-start gap-4 py-4" key={step.key}>
            <span className={cn('tabular mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-sm font-medium', step.done ? 'bg-success text-white' : 'border border-line-strong')}>
              {step.done ? <Check aria-label="Zrobione" size={17} strokeWidth={2.25} /> : index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-medium">{step.label}</h2>
              <p className="text-ink-soft">{step.detail}</p>
            </div>
            <Link aria-label={`${step.action}: ${step.label}`} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 print:hidden" href={step.href}>
              {step.action}
            </Link>
          </li>
        ))}
      </ol>

      {reports.totalDocs > 0 && (
        <p className="mt-6 rounded-[var(--radius-field)] bg-notice px-5 py-4 print:hidden">
          Nowe zgłoszenia anonimowe: {reports.totalDocs}.{' '}
          <Link className="font-medium underline underline-offset-4" href="/praca/zgloszenia">
            Przeczytaj
          </Link>
        </p>
      )}

      <section aria-labelledby="raport" className="mt-12">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="display-4" id="raport">
            Raport: {monthLabel(month)}
          </h2>
          <div className="print:hidden">
            <PrintButton />
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-panel)] border border-line bg-line lg:grid-cols-4">
          {numbers.map((item) => (
            <div className="bg-surface p-5" key={item.label}>
              <dt className="text-sm text-ink-soft">{item.label}</dt>
              <dd className="tabular mt-1 text-xl font-medium sm:text-2xl">{item.value}</dd>
              <dd className="mt-1 text-sm text-ink-soft">{item.hint}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 max-w-[70ch] text-sm text-ink-soft">
          Sprzedaż to zamówienia złożone w tym miesiącu, bez testowych i anulowanych. Zakupy obejmują tylko faktury wpisane do rejestru, więc to nie jest wynik księgowy.
        </p>
        <p className="mt-3 flex flex-wrap gap-x-6 text-sm print:hidden">
          <a className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href={`/praca/faktury/csv?miesiac=${month}`}>
            Rejestr faktur do Excela
          </a>
          <a className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href={`/praca/rozliczenie/csv?miesiac=${month}`}>
            Rozliczenie pracy do Excela
          </a>
        </p>
      </section>
    </>
  )
}
