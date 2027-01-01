import type { Metadata } from 'next'
import Link from 'next/link'

import { AddWork, EmptyState } from '@/components/production/Work'
import { ButtonLink } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { formatPLN } from '@/lib/money'
import { getPayloadClient } from '@/lib/payload'
import { loadSupplierItems, loadTasks, type WorkTask } from '@/lib/production/board'
import { dayLabel, isDay, isEditableDay, today } from '@/lib/production/days'
import { SEGMENTS } from '@/lib/production/parts'
import { requireViewer } from '@/lib/production/session'

export const metadata: Metadata = { title: 'Zadania' }

const progress = (task: WorkTask) => ({ done: task.work.reduce((sum, item) => sum + Math.min(item.done, item.needed), 0), needed: task.work.reduce((sum, item) => sum + item.needed, 0) })

export default async function TasksPage({ searchParams }: PageProps<'/praca/zadania'>) {
  const viewer = await requireViewer()
  const asked = (await searchParams).dzien
  const now = today()
  const date = isDay(asked) && isEditableDay(asked) ? asked : now
  const worker = viewer.role === 'employee'
  const payload = await getPayloadClient()
  const [tasks, toBuy] = await Promise.all([loadTasks(payload, worker ? viewer.segments : undefined), worker ? [] : loadSupplierItems(payload)])
  const waiting = tasks.filter((task) => task.work.some((item) => item.left > 0))
  const query = date === now ? '' : `?dzien=${date}`

  return (
    <>
      <h1 className="display-3">Zadania</h1>
      <p className="mt-2 max-w-[60ch] text-ink-soft">
        {worker
          ? 'Zamówienia w produkcji i to, co zostało do zrobienia w Twoich działach. Wpisuj tylko gotowe elementy.'
          : 'Postęp pracy nad zamówieniami. Są tu zamówienia ze statusem „Potwierdzone” i „W realizacji”.'}
      </p>
      {worker && date !== now && (
        <p className="mt-4 rounded-[var(--radius-field)] bg-notice px-4 py-3">
          Wpisujesz pracę na dzień: <strong className="font-medium">{dayLabel(date)}</strong>.{' '}
          <Link className="underline underline-offset-4" href="/praca/zadania">
            Zmień na dzisiaj
          </Link>
        </p>
      )}

      {toBuy.length > 0 && (
        <section aria-labelledby="dostawca" className="mt-8 rounded-[var(--radius-panel)] border border-line bg-surface p-5 sm:p-6">
          <h2 className="text-lg font-medium" id="dostawca">
            Zamów u dostawcy
          </h2>
          <p className="mt-1 max-w-[60ch] text-sm text-ink-soft">Tych produktów nie robi warsztat. Po złożeniu zamówienia u dostawcy zmień status zamówienia klienta na „W realizacji”, a pozycja zniknie z listy.</p>
          <ul className="mt-3 divide-y divide-line">
            {toBuy.map((item) => (
              <li className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3" key={item.key}>
                <p className="min-w-0 font-medium">
                  <span className="tabular">{item.quantity} ×</span> {item.title}
                  {item.code && ` (${item.code})`}
                  {item.option && <span className="font-normal">, {item.option}</span>}
                </p>
                <p className="text-sm text-ink-soft">
                  {item.supplier} · {item.orders.join(', ')}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {waiting.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="Wszystko z zamówień jest zrobione">
            {worker ? 'Nowe zadania pojawią się, gdy właściciel potwierdzi kolejne zamówienie.' : 'Gdy zmienisz status zamówienia na „Potwierdzone”, trafi ono do pracowników.'}
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-8 grid gap-6">
          {waiting.map((task) => {
            const { done, needed } = progress(task)
            return (
              <li className="rounded-[var(--radius-panel)] border border-line bg-surface p-5 sm:p-6" key={`${task.orderId}-${task.itemId}`}>
                <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                  <div className="min-w-0">
                    <h2 className="text-lg font-medium text-pretty">
                      {task.quantity > 1 && `${task.quantity} × `}
                      {task.card.title}
                    </h2>
                    <p className="text-sm text-ink-soft">
                      Zamówienie {task.orderNumber}
                      {task.isTest && ' · testowe'}
                    </p>
                  </div>
                  <Link className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4" href={`/praca/meble/${task.card.id}${task.card.corner ? `?szezlong=${task.side === 'left' ? 'lewy' : 'prawy'}` : ''}`}>
                    Rysunek
                  </Link>
                </div>
                {task.options.length > 0 && (
                  <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[0.9375rem]">
                    {task.options.map((option) => (
                      <div className="flex gap-1.5" key={option.label}>
                        <dt className="text-ink-soft">{option.label}:</dt>
                        <dd className="font-medium">{option.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {!worker && (
                  <div className="mt-4 flex items-center gap-3">
                    <progress aria-label={`Postęp: ${task.card.title}, zamówienie ${task.orderNumber}`} className="work-progress h-2 w-full max-w-sm" max={needed} value={done} />
                    <span className="tabular text-sm whitespace-nowrap text-ink-soft">
                      {done} z {needed}
                    </span>
                  </div>
                )}
                {SEGMENTS.map((segment) => {
                  const work = task.work.filter((item) => item.segment === segment.value)
                  if (work.length === 0) return null
                  return (
                    <div className="mt-5" key={segment.value}>
                      <h3 className="text-sm font-medium text-ink-soft">{segment.label}</h3>
                      <ul className="mt-1 divide-y divide-line">
                        {work.map((item) => {
                          const rate = item.part.rates[item.segment]
                          return (
                            <li className={cn('flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3', item.left === 0 && 'text-ink-soft')} key={`${item.part.id}-${item.segment}`}>
                              <div className="min-w-0 flex-1 basis-44">
                                <p className="font-medium">{item.part.name}</p>
                                <p className="tabular text-sm text-ink-soft">
                                  {item.left === 0 ? 'Gotowe' : `Zrobione ${item.done} z ${item.needed}`}
                                  {worker && (rate === null ? ' · stawka do ustalenia' : ` · ${formatPLN(rate)} za szt.`)}
                                </p>
                              </div>
                              {worker && item.left > 0 && (
                                <AddWork
                                  cardId={task.card.id}
                                  date={date}
                                  itemId={task.itemId}
                                  label={`${item.part.name}, ${segment.label}, zamówienie ${task.orderNumber}`}
                                  max={Math.min(item.left, 200)}
                                  orderId={task.orderId}
                                  partId={item.part.id}
                                  segment={item.segment}
                                />
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )
                })}
              </li>
            )
          })}
        </ul>
      )}

      {worker && (
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
          <p className="max-w-[52ch] text-ink-soft">Robisz mebel na magazyn albo do ekspozycji? Znajdź go na liście i wpisz elementy bez numeru zamówienia.</p>
          <ButtonLink href={`/praca/meble${query}`} variant="secondary">
            Wybierz mebel
          </ButtonLink>
        </div>
      )}
    </>
  )
}
