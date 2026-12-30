import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { DayStatusBadge } from '@/components/production/DayStatusBadge'
import { EmptyState } from '@/components/production/Work'
import { formatPLN } from '@/lib/money'
import { getPayloadClient } from '@/lib/payload'
import { addMonths, isMonth, monthLabel, shortDayLabel, today } from '@/lib/production/days'
import { plural } from '@/lib/production/format'
import { hoursText } from '@/lib/production/pay'
import { loadMonth } from '@/lib/production/reports'
import { requireViewer } from '@/lib/production/session'

export const metadata: Metadata = { title: 'Rozliczenie' }

export default async function SettlementPage({ searchParams }: PageProps<'/praca/rozliczenie'>) {
  const viewer = await requireViewer()
  const asked = (await searchParams).miesiac
  const current = today().slice(0, 7)
  const month = isMonth(asked) && asked <= current ? asked : current
  const owner = viewer.role === 'owner'
  const rows = await loadMonth(await getPayloadClient(), month, owner ? undefined : viewer.id)

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display-3">Rozliczenie</h1>
        <div className="flex items-center gap-1">
          <Link aria-label="Poprzedni miesiąc" className="icon-btn" href={`/praca/rozliczenie?miesiac=${addMonths(month, -1)}`}>
            <ChevronLeft aria-hidden="true" size={20} strokeWidth={1.75} />
          </Link>
          <p className="min-w-36 text-center font-medium">{monthLabel(month)}</p>
          {month < current ? (
            <Link aria-label="Następny miesiąc" className="icon-btn" href={`/praca/rozliczenie?miesiac=${addMonths(month, 1)}`}>
              <ChevronRight aria-hidden="true" size={20} strokeWidth={1.75} />
            </Link>
          ) : (
            <span className="size-11" />
          )}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="W tym miesiącu nie ma jeszcze wpisanej pracy" />
        </div>
      ) : (
        <div className="mt-8 grid gap-10">
          {rows.map((row) => (
            <section aria-label={owner ? row.name : 'Moje rozliczenie'} key={row.employeeId}>
              {owner && <h2 className="display-4 mb-3">{row.name}</h2>}
              <div className="rounded-[var(--radius-panel)] border border-line bg-surface p-5 sm:p-6">
                <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
                  <div>
                    <p className="text-sm text-ink-soft">Zatwierdzone</p>
                    <p className="tabular text-3xl font-medium">{formatPLN(row.approved)}</p>
                  </div>
                  <dl className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
                    {row.waiting > 0 && (
                      <div>
                        <dt className="text-ink-soft">Jeszcze niezatwierdzone</dt>
                        <dd className="tabular text-base font-medium">{formatPLN(row.waiting)}</dd>
                      </div>
                    )}
                    <div>
                      <dt className="text-ink-soft">Dni pracy</dt>
                      <dd className="tabular text-base font-medium">{row.days}</dd>
                    </div>
                    {row.minutes > 0 && (
                      <div>
                        <dt className="text-ink-soft">Czas</dt>
                        <dd className="tabular text-base font-medium">{hoursText(row.minutes)}</dd>
                      </div>
                    )}
                    <div>
                      <dt className="text-ink-soft">Elementy</dt>
                      <dd className="tabular text-base font-medium">{row.pieces} szt.</dd>
                    </div>
                  </dl>
                </div>
                {(row.segments.length > 0 || row.extras > 0) && (
                  <ul className="mt-5 grid gap-x-10 border-t border-line pt-3 sm:grid-cols-2">
                    {row.segments.map((segment) => (
                      <li className="flex justify-between gap-4 py-1.5" key={segment.segment}>
                        <span>
                          {segment.label} <span className="text-ink-soft">· {segment.quantity} szt.</span>
                        </span>
                        <span className="tabular font-medium">{formatPLN(segment.total)}</span>
                      </li>
                    ))}
                    {row.extras > 0 && (
                      <li className="flex justify-between gap-4 py-1.5">
                        <span>Inne prace</span>
                        <span className="tabular font-medium">{formatPLN(row.extras)}</span>
                      </li>
                    )}
                  </ul>
                )}
                {row.missing > 0 && (
                  <p className="mt-4 text-sm text-ink-soft">
                    Bez stawki: {row.missing} {plural(row.missing, 'pozycja', 'pozycje', 'pozycji')}. {owner ? 'Doliczy się, gdy wpiszesz stawkę.' : 'Doliczy się, gdy właściciel ustali stawkę.'}
                  </p>
                )}
                <details className="mt-4 border-t border-line pt-1" open={!owner}>
                  <summary className="group/s flex min-h-11 cursor-pointer items-center justify-between font-medium">
                    Dzień po dniu
                    <ChevronDown aria-hidden="true" className="transition-transform duration-150 ease-out in-open:rotate-180" size={18} strokeWidth={1.75} />
                  </summary>
                  <ul className="divide-y divide-line">
                    {row.records.map((day) => (
                      <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5" key={day.id}>
                        {owner ? (
                          <Link className="underline underline-offset-4" href={`/admin/collections/work-days/${day.id}`} prefetch={false}>
                            {shortDayLabel(day.date)}
                          </Link>
                        ) : (
                          <Link className="underline underline-offset-4" href={`/praca?dzien=${day.date}`}>
                            {shortDayLabel(day.date)}
                          </Link>
                        )}
                        <span className="flex items-center gap-4">
                          <span className="tabular">{formatPLN(day.total ?? 0)}</span>
                          <DayStatusBadge status={day.status} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            </section>
          ))}
        </div>
      )}
      {owner && rows.length > 0 && (
        <p className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5 text-sm text-ink-soft">
          <span className="max-w-[60ch]">To jest wyliczenie z wpisanej pracy, a nie lista płac. Podatki, składki i godziny rozlicza księgowość.</span>
          <a className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4" href={`/praca/rozliczenie/csv?miesiac=${month}`}>
            Pobierz do Excela
          </a>
        </p>
      )}
    </>
  )
}
