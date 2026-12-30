import type { Metadata } from 'next'
import Link from 'next/link'

import { DayStatusBadge } from '@/components/production/DayStatusBadge'
import { EmptyState, ExtraAmount, ReviewDay } from '@/components/production/Work'
import { ButtonLink } from '@/components/ui/Button'
import { formatPLN } from '@/lib/money'
import { getPayloadClient } from '@/lib/payload'
import { relId } from '@/lib/production/board'
import { dayLabel, shortDayLabel } from '@/lib/production/days'
import { SEGMENTS } from '@/lib/production/parts'
import { entryAmount, hoursText } from '@/lib/production/pay'
import { requireOwner } from '@/lib/production/session'

export const metadata: Metadata = { title: 'Dni pracy' }

export default async function ReviewPage() {
  await requireOwner()
  const payload = await getPayloadClient()
  const [submitted, open, employees] = await Promise.all([
    payload.find({ collection: 'work-days', where: { status: { equals: 'submitted' } }, depth: 0, sort: 'date', limit: 100 }),
    payload.find({ collection: 'work-days', where: { status: { in: ['draft', 'returned'] } }, depth: 0, sort: '-date', limit: 30, select: { employee: true, date: true, status: true, total: true } }),
    payload.find({ collection: 'employees', depth: 0, pagination: false, select: { name: true, active: true } }),
  ])
  const names = new Map(employees.docs.map((employee) => [employee.id, employee.name]))
  const nameOf = (employee: unknown) => names.get(relId(employee) ?? 0) ?? 'Pracownik'

  return (
    <>
      <h1 className="display-3">Dni pracy</h1>
      {employees.docs.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="Nie masz jeszcze kont pracowników">
            <p>Dodaj pracownika: imię, nazwa użytkownika, hasło i działy. Potem podaj mu adres tej strony i dane do logowania.</p>
            <ButtonLink className="mt-5" href="/admin/collections/employees/create" prefetch={false} variant="brand">
              Dodaj pracownika
            </ButtonLink>
          </EmptyState>
        </div>
      ) : submitted.docs.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="Nic nie czeka na zatwierdzenie">Dzień pojawi się tutaj, gdy pracownik go wyśle.</EmptyState>
        </div>
      ) : (
        <ul className="mt-8 grid gap-6">
          {submitted.docs.map((day) => {
            const name = nameOf(day.employee)
            const missing = day.missing ?? 0
            return (
              <li className="rounded-[var(--radius-panel)] border border-line bg-surface p-5 sm:p-6" key={day.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <h2 className="text-lg font-medium">
                    {name}, {dayLabel(day.date)}
                  </h2>
                  <p className="tabular text-lg font-medium">{formatPLN(day.total ?? 0)}</p>
                </div>
                <p className="text-sm text-ink-soft">
                  {day.start && day.end ? `${day.start}–${day.end}` : 'godzin nie wpisano'}
                  {day.minutes ? ` · ${hoursText(day.minutes)} pracy` : ''}
                </p>
                {(day.entries ?? []).length > 0 && (
                  <ul className="mt-4 divide-y divide-line border-y border-line">
                    {day.entries?.map((entry) => {
                      const amount = entryAmount(entry.rate, entry.quantity)
                      const card = relId(entry.card)
                      return (
                        <li className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-5 py-3" key={entry.id}>
                          <div className="min-w-0">
                            <p>
                              <span className="font-medium">
                                {entry.quantity} × {entry.partName}
                              </span>{' '}
                              <span className="text-ink-soft">· {SEGMENTS.find((segment) => segment.value === entry.segment)?.label}</span>
                            </p>
                            <p className="text-sm text-ink-soft">
                              {entry.productTitle}
                              {entry.orderNumber ? ` · zamówienie ${entry.orderNumber}` : ' · na magazyn'}
                            </p>
                          </div>
                          {amount === null ? (
                            <Link className="inline-flex min-h-11 items-center text-sm font-medium text-danger underline underline-offset-4" href={card ? `/admin/collections/workshop-cards/${card}` : `/admin/collections/work-days/${day.id}`} prefetch={false}>
                              Uzupełnij stawkę
                            </Link>
                          ) : (
                            <p className="tabular text-right">
                              <span className="font-medium">{formatPLN(amount)}</span>
                              {entry.quantity > 1 && <span className="block text-[0.8125rem] text-ink-soft">{formatPLN(entry.rate ?? 0)} za szt.</span>}
                            </p>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
                {(day.extras ?? []).length > 0 && (
                  <div className="mt-4">
                    <h3 className="text-sm font-medium text-ink-soft">Inne prace</h3>
                    <ul className="divide-y divide-line">
                      {day.extras?.map((extra) => (
                        <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={extra.id}>
                          <span className="min-w-0 break-words">
                            {extra.description}
                            {extra.minutes ? <span className="text-ink-soft"> · {hoursText(extra.minutes)}</span> : null}
                          </span>
                          {extra.id && <ExtraAmount amount={extra.amount ?? null} dayId={day.id} extraId={extra.id} label={extra.description} />}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {day.workerNote && (
                  <p className="mt-4 rounded-[var(--radius-field)] bg-stage px-4 py-3 whitespace-pre-line">
                    <span className="font-medium">Uwagi:</span> {day.workerNote}
                  </p>
                )}
                {missing > 0 && (
                  <p className="mt-4 text-sm text-ink-soft">
                    Zanim zatwierdzisz, uzupełnij brakujące stawki lub kwoty ({missing}). Wspólne stawki wpiszesz w{' '}
                    <Link className="underline underline-offset-4" href="/admin/globals/production" prefetch={false}>
                      Cenniku pracy
                    </Link>
                    .
                  </p>
                )}
                <div className="mt-5">
                  <ReviewDay dayId={day.id} missing={missing} who={`${name}, ${dayLabel(day.date)}`} />
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {open.docs.length > 0 && (
        <section aria-labelledby="otwarte" className="mt-12">
          <h2 className="display-4" id="otwarte">
            Jeszcze nie wysłane
          </h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {open.docs.map((day) => (
              <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3" key={day.id}>
                <span>
                  <span className="font-medium">{nameOf(day.employee)}</span> <span className="text-ink-soft">· {shortDayLabel(day.date)}</span>
                </span>
                <span className="flex items-center gap-4">
                  <span className="tabular">{formatPLN(day.total ?? 0)}</span>
                  <DayStatusBadge status={day.status} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {employees.docs.length > 0 && (
        <p className="mt-12 flex flex-wrap gap-x-6 gap-y-1 border-t border-line pt-5 text-sm">
          <Link className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="/admin/collections/employees" prefetch={false}>
            Konta pracowników
          </Link>
          <Link className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="/admin/globals/production" prefetch={false}>
            Cennik pracy
          </Link>
          <Link className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="/admin/collections/work-days" prefetch={false}>
            Wszystkie dni pracy
          </Link>
        </p>
      )}
    </>
  )
}
