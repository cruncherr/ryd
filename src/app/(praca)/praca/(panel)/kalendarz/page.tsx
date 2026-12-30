import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { DueDate, SecretBox } from '@/components/production/Calendar'
import { EmptyState } from '@/components/production/Work'
import { cn } from '@/lib/cn'
import { labelOf, ORDER_STATUSES } from '@/lib/constants'
import { getPayloadClient } from '@/lib/payload'
import { groupOrders, monthGrid, type CalendarOrder } from '@/lib/production/calendar'
import { addMonths, dayLabel, isMonth, monthLabel, today } from '@/lib/production/days'
import { loadCalendar } from '@/lib/production/orders'
import { requireOwner } from '@/lib/production/session'
import { absoluteUrl } from '@/lib/site'

export const metadata: Metadata = { title: 'Kalendarz zamówień' }

const WEEKDAYS = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela']

const furniture = (order: CalendarOrder) => order.items.map((item) => (item.quantity > 1 ? `${item.quantity} × ${item.title}` : item.title)).join(', ')

export default async function CalendarPage({ searchParams }: PageProps<'/praca/kalendarz'>) {
  await requireOwner()
  const asked = (await searchParams).miesiac
  const now = today()
  const month = isMonth(asked) ? asked : now.slice(0, 7)
  const payload = await getPayloadClient()
  const [orders, production] = await Promise.all([loadCalendar(payload), payload.findGlobal({ slug: 'production', depth: 0 })])
  const groups = groupOrders(orders, now)
  const byDay = new Map<string, CalendarOrder[]>()
  for (const order of orders) if (order.due) byDay.set(order.due, [...(byDay.get(order.due) ?? []), order])

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="display-3">Kalendarz zamówień</h1>
        <div className="flex items-center gap-1">
          <Link aria-label="Poprzedni miesiąc" className="icon-btn" href={`/praca/kalendarz?miesiac=${addMonths(month, -1)}`} scroll={false}>
            <ChevronLeft aria-hidden="true" size={20} strokeWidth={1.75} />
          </Link>
          <p className="min-w-36 text-center font-medium">{monthLabel(month)}</p>
          <Link aria-label="Następny miesiąc" className="icon-btn" href={`/praca/kalendarz?miesiac=${addMonths(month, 1)}`} scroll={false}>
            <ChevronRight aria-hidden="true" size={20} strokeWidth={1.75} />
          </Link>
        </div>
      </div>

      <table className="mt-6 w-full table-fixed border-collapse overflow-hidden rounded-[var(--radius-panel)] bg-surface">
        <caption className="sr-only">Wysyłki: {monthLabel(month)}</caption>
        <thead>
          <tr>
            {WEEKDAYS.map((weekday) => (
              <th className="border border-line px-1 py-2 text-[0.8125rem] font-medium text-ink-soft" key={weekday} scope="col">
                <span className="sm:hidden">
                  <span aria-hidden="true">{weekday.slice(0, 2)}</span>
                  <span className="sr-only">{weekday}</span>
                </span>
                <span className="max-sm:hidden">{weekday}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthGrid(month).map((week) => (
            <tr key={week[0]}>
              {week.map((day) => {
                const list = byDay.get(day) ?? []
                return (
                  <td className={cn('h-14 border border-line p-1 align-top sm:h-24 sm:p-1.5', !day.startsWith(month) && 'bg-paper')} key={day}>
                    <span
                      className={cn(
                        'tabular inline-grid size-7 place-items-center rounded-full text-[0.8125rem]',
                        day === now ? 'bg-ink font-medium text-paper' : day.startsWith(month) ? 'text-ink' : 'text-ink-faint',
                      )}
                    >
                      {Number(day.slice(8))}
                    </span>
                    {list.length > 0 && (
                      <>
                        <a aria-label={`Wysyłki ${dayLabel(day)}: ${list.length}`} className="tabular ml-0.5 inline-grid size-6 place-items-center rounded-full bg-brand text-[0.75rem] font-medium text-paper sm:hidden" href={`#zamowienie-${list[0]?.id}`}>
                          {list.length}
                        </a>
                        <ul className="mt-1 grid gap-1 max-sm:hidden">
                          {list.slice(0, list.length > 4 ? 3 : 4).map((order) => (
                            <li key={order.id}>
                              <a
                                className={cn('block truncate rounded-md px-1.5 py-1 text-[0.8125rem] leading-tight', day < now ? 'bg-notice' : 'bg-stage')}
                                href={`#zamowienie-${order.id}`}
                                title={`${order.orderNumber}: ${furniture(order)}`}
                              >
                                {furniture(order)}
                              </a>
                            </li>
                          ))}
                          {list.length > 4 && (
                            <li>
                              <a className="block px-1.5 py-1 text-[0.8125rem] leading-tight font-medium underline underline-offset-2" href={`#zamowienie-${list[3]?.id}`}>
                                i jeszcze {list.length - 3}
                              </a>
                            </li>
                          )}
                        </ul>
                      </>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      {orders.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="Nie ma zamówień w toku">Nowe zamówienie pojawi się tutaj od razu, z wyliczonym dniem wysyłki.</EmptyState>
        </div>
      ) : (
        groups.map((group) => (
          <section aria-labelledby={`grupa-${group.key}`} className="mt-10" key={group.key}>
            <h2 className={cn('display-4', group.key === 'late' && 'text-danger')} id={`grupa-${group.key}`}>
              {group.label}
            </h2>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {group.orders.map((order) => (
                <li className="flex scroll-mt-6 flex-wrap items-center justify-between gap-x-8 gap-y-3 py-4 target:bg-stage" id={`zamowienie-${order.id}`} key={order.id}>
                  <div className="min-w-0 flex-1 basis-72">
                    <p className="font-medium text-pretty">{furniture(order)}</p>
                    <p className="text-sm text-ink-soft">
                      <Link className="underline underline-offset-4" href={`/admin/collections/orders/${order.id}`} prefetch={false}>
                        {order.orderNumber}
                      </Link>{' '}
                      · {labelOf(ORDER_STATUSES, order.status).toLowerCase()}
                      {order.isTest && ' · testowe'}
                    </p>
                    <p className="mt-1 text-sm">
                      {order.due ? (
                        <>
                          Wysyłka: <span className="font-medium">{dayLabel(order.due)}</span>
                          {order.estimated && <span className="text-ink-soft"> (wyliczona z czasu realizacji)</span>}
                        </>
                      ) : (
                        'Mebel nie ma wpisanego czasu realizacji. Wybierz dzień wysyłki.'
                      )}
                    </p>
                  </div>
                  <DueDate estimated={order.estimated} key={order.due} label={`zamówienie ${order.orderNumber}`} orderId={order.id} value={order.due ?? ''} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <section aria-labelledby="telefon" className="mt-14 grid gap-x-12 gap-y-10 border-t border-line pt-8 md:grid-cols-2">
        <div>
          <h2 className="display-4" id="telefon">
            Kalendarz w telefonie
          </h2>
          <p className="mt-2 mb-4 text-ink-soft">
            Utwórz link i dodaj go w swoim kalendarzu. W Kalendarzu Google na komputerze: Inne kalendarze → Subskrybuj z adresu URL. Na iPhonie: Ustawienia → Kalendarz → Konta → Subskrybowany kalendarz. Są w
            nim numery zamówień i meble, bez danych klientów. Nie wysyłaj linku innym osobom.
          </p>
          <SecretBox
            copyLabel="Kopiuj link"
            createLabel="Utwórz link do kalendarza"
            name="calendarKey"
            value={production.calendarKey ? absoluteUrl(`/praca/kalendarz/${production.calendarKey}.ics`) : null}
          />
        </div>
        <div>
          <h2 className="display-4">Codzienny raport</h2>
          <p className="mt-2 mb-4 text-ink-soft">
            Klucz pozwala Claude odczytać liczby do porannego raportu: sprzedaż, terminy, odwiedziny i sprawy do załatwienia. Bez danych klientów i bez prawa zmiany czegokolwiek. Wklej go tylko w bezpieczny formularz,
            o który poprosi Claude.
          </p>
          <SecretBox copyLabel="Kopiuj klucz" createLabel="Utwórz klucz do raportu" name="reportKey" value={production.reportKey ?? null} />
        </div>
      </section>
    </>
  )
}
