import type { Metadata } from 'next'
import Link from 'next/link'

import { CopyButton } from '@/components/office/CopyButton'
import { OfficeNav } from '@/components/office/OfficeNav'
import { AddAdjustment, PayButton, RemoveAdjustment, UndoButton } from '@/components/office/Payouts'
import { MonthSwitch } from '@/components/production/MonthSwitch'
import { EmptyState } from '@/components/production/Work'
import { formatPLN, sum } from '@/lib/money'
import { formatAccount } from '@/lib/office/account'
import { dateText, payDay } from '@/lib/office/dates'
import { closingMonth } from '@/lib/office/month'
import { ADJUSTMENTS, loadPayouts, signOf } from '@/lib/office/payouts'
import { getPayloadClient } from '@/lib/payload'
import { dayLabel, isMonth, monthLabel, today } from '@/lib/production/days'
import { requireOwner } from '@/lib/production/session'
import { plural } from '@/lib/production/format'

export const metadata: Metadata = { title: 'Wypłaty' }

export default async function PayoutsPage({ searchParams }: PageProps<'/praca/wyplaty'>) {
  await requireOwner()
  const asked = (await searchParams).miesiac
  const now = today()
  const current = now.slice(0, 7)
  const month = isMonth(asked) && asked <= current ? asked : closingMonth()
  const rows = await loadPayouts(await getPayloadClient(), month)
  const open = rows.filter((row) => !row.paidAt)
  const due = payDay(month)
  const title = `Wynagrodzenie za ${monthLabel(month)}`

  return (
    <>
      <OfficeNav />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display-3">Wypłaty</h1>
        <MonthSwitch base="/praca/wyplaty" max={current} month={month} />
      </div>
      {open.length > 0 && (
        <p className={`mt-3 ${due < now ? 'font-medium text-danger' : 'text-ink-soft'}`}>
          Do wypłaty {formatPLN(sum(open.map((row) => Math.max(row.total, 0))))}. {due < now ? 'Termin minął' : 'Termin'}: {dayLabel(due)}.
        </p>
      )}

      {rows.length === 0 ? (
        <div className="mt-8">
          <EmptyState title={`Brak pracy do wypłaty za ${monthLabel(month)}`}>Osoba pojawi się tutaj, gdy zatwierdzisz jej pierwszy dzień pracy.</EmptyState>
        </div>
      ) : (
        <div className="mt-8 grid gap-6">
          {rows.map((row) => {
            const paid = row.paidAt !== null
            return (
              <section aria-label={row.name} className="rounded-[var(--radius-panel)] border border-line bg-surface p-5 sm:p-6" key={row.employeeId}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <h2 className="display-4">{row.name}</h2>
                  {row.paidAt && <p className="rounded-full bg-success px-3 py-1 text-[0.8125rem] font-medium text-white">Wypłacono {dateText(row.paidAt.slice(0, 10))}</p>}
                </div>

                <ul className="mt-4 divide-y divide-line border-y border-line">
                  <li className="flex items-center justify-between gap-4 py-3">
                    <span>
                      <Link className="underline underline-offset-4" href={`/praca/rozliczenie?miesiac=${month}`}>
                        Zatwierdzona praca
                      </Link>
                      <span className="text-ink-soft">
                        {' '}
                        · {row.days} {plural(row.days, 'dzień', 'dni', 'dni')}
                      </span>
                      {row.earlier > 0 && <span className="block text-sm text-ink-soft">w tym {formatPLN(row.earlier)} z wcześniejszych miesięcy</span>}
                    </span>
                    <span className="tabular font-medium">{formatPLN(row.base)}</span>
                  </li>
                  {row.adjustments.map((item) => {
                    const label = ADJUSTMENTS.find(({ value }) => value === item.kind)?.label ?? ''
                    return (
                      <li className="flex items-center justify-between gap-4 py-1.5" key={item.id}>
                        <span className="min-w-0">
                          {label}
                          {item.note && <span className="text-ink-soft"> · {item.note}</span>}
                        </span>
                        <span className="flex shrink-0 items-center gap-1">
                          <span className="tabular py-1.5 font-medium">{formatPLN(item.amount * signOf(item.kind))}</span>
                          {!paid && row.payoutId && <RemoveAdjustment label={`${label}, ${row.name}`} payoutId={row.payoutId} rowId={item.id} />}
                        </span>
                      </li>
                    )
                  })}
                  <li className="flex items-baseline justify-between gap-4 py-3">
                    <span className="font-medium">{paid ? 'Wypłacono' : 'Do przelewu'}</span>
                    <span className="tabular text-2xl font-medium">{formatPLN(row.total)}</span>
                  </li>
                </ul>

                {row.waitingDays > 0 && (
                  <p className="mt-4 rounded-[var(--radius-field)] bg-notice px-4 py-3">
                    Niezatwierdzone dni: {row.waitingDays}. Nie ma ich w tej kwocie.{' '}
                    <Link className="font-medium underline underline-offset-4" href="/praca/zatwierdzanie">
                      Sprawdź dni pracy
                    </Link>
                  </p>
                )}

                {paid ? (
                  <div className="mt-4">{row.payoutId && <UndoButton name={row.name} payoutId={row.payoutId} />}</div>
                ) : (
                  <>
                    <details className="mt-2 border-b border-line">
                      <summary className="flex min-h-11 cursor-pointer items-center font-medium">Dodaj premię, zaliczkę lub potrącenie</summary>
                      <AddAdjustment employeeId={row.employeeId} kinds={ADJUSTMENTS.map(({ value, label }) => ({ value, label }))} month={month} name={row.name} />
                    </details>
                    {row.total > 0 && (
                      <dl className="mt-4 grid gap-x-8 gap-y-1 sm:grid-cols-[auto_1fr]">
                        <dt className="self-center text-sm text-ink-soft">Numer konta</dt>
                        <dd className="flex items-center gap-1">
                          {row.account ? (
                            <>
                              <span className="tabular">{formatAccount(row.account)}</span>
                              <CopyButton label={`numer konta, ${row.name}`} value={formatAccount(row.account).replaceAll(' ', '')} />
                            </>
                          ) : (
                            <Link className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href={`/admin/collections/employees/${row.employeeId}`} prefetch={false}>
                              Dodaj numer konta
                            </Link>
                          )}
                        </dd>
                        <dt className="self-center text-sm text-ink-soft">Tytuł</dt>
                        <dd className="flex items-center gap-1">
                          <span>{title}</span>
                          <CopyButton label={`tytuł przelewu, ${row.name}`} value={title} />
                        </dd>
                      </dl>
                    )}
                    {(row.total > 0 || row.days > 0) && (
                      <div className="mt-4">
                        <PayButton employeeId={row.employeeId} month={month} name={row.name} total={row.total} waiting={row.waitingDays} />
                      </div>
                    )}
                  </>
                )}
              </section>
            )
          })}
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-start justify-between gap-4 border-t border-line pt-5 text-sm text-ink-soft">
        <p className="max-w-[62ch]">
          Przelew wysyłasz w swoim banku, bo sklep nie ma dostępu do Twojego konta. Kwota wynika z zatwierdzonej pracy. Podatek i składki poda księgowość — wpisz je jako potrącenie.
        </p>
        {open.some((row) => row.total > 0) && (
          <a className="inline-flex min-h-11 items-center font-medium text-ink underline underline-offset-4" href={`/praca/wyplaty/csv?miesiac=${month}`}>
            Pobierz listę przelewów
          </a>
        )}
      </div>
    </>
  )
}
