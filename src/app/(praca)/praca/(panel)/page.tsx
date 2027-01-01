import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { DayStatusBadge } from '@/components/production/DayStatusBadge'
import { FinishStage, ReopenStage } from '@/components/production/Plan'
import { DatePicker, DetailsForm, EmptyState, EntryQuantity, ExtraForm, RemoveExtra, SubmitDay, WithdrawDay } from '@/components/production/Work'
import { ButtonLink } from '@/components/ui/Button'
import { formatPLN } from '@/lib/money'
import { getPayloadClient } from '@/lib/payload'
import { addDays, dayLabel, EDIT_WINDOW_DAYS, isDay, isEditableDay, shortDayLabel, today } from '@/lib/production/days'
import { SEGMENTS } from '@/lib/production/parts'
import { dayTotal, entryAmount, hoursText, isOpenDay } from '@/lib/production/pay'
import { loadSchedule } from '@/lib/production/schedule'
import { requireEmployee } from '@/lib/production/session'

export const metadata: Metadata = { title: 'Mój dzień' }

export default async function DayPage({ searchParams }: PageProps<'/praca'>) {
  const employee = await requireEmployee()
  const asked = (await searchParams).dzien
  const now = today()
  const date = isDay(asked) && asked <= now ? asked : now
  const payload = await getPayloadClient()
  const [found, schedule] = await Promise.all([
    payload.find({
      collection: 'work-days',
      where: { and: [{ employee: { equals: employee.id } }, { date: { equals: date } }] },
      depth: 0,
      limit: 1,
    }),
    date === now ? loadSchedule(payload, now) : null,
  ])
  const own = (schedule?.plan.tasks ?? []).filter((task) => task.person?.id === employee.id)
  // W dzień wolny pokazujemy najbliższy dzień pracy, żeby było wiadomo, co czeka.
  const planDay = own.some((task) => task.days.includes(now)) ? now : own.flatMap((task) => task.days).filter((item) => item > now).sort()[0]
  const mine = planDay ? own.filter((task) => task.days.includes(planDay)) : []
  const day = found.docs[0]
  const entries = day?.entries ?? []
  const extras = day?.extras ?? []
  const open = isOpenDay(day?.status) && isEditableDay(date)
  const { total, missing } = dayTotal(entries, extras)
  const empty = entries.length === 0 && extras.length === 0
  const query = date === now ? '' : `?dzien=${date}`

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-ink-soft">{date === now ? 'Dzisiaj' : date === addDays(now, -1) ? 'Wczoraj' : 'Wybrany dzień'}</p>
          <h1 className="display-3 mt-1 first-letter:uppercase">{dayLabel(date)}</h1>
        </div>
        <div className="flex items-center gap-1">
          <Link aria-label="Poprzedni dzień" className="icon-btn" href={`/praca?dzien=${addDays(date, -1)}`}>
            <ChevronLeft aria-hidden="true" size={20} strokeWidth={1.75} />
          </Link>
          <DatePicker base="/praca" label="Wybierz dzień" max={now} name="dzien" type="date" value={date} />
          {date < now ? (
            <Link aria-label="Następny dzień" className="icon-btn" href={`/praca?dzien=${addDays(date, 1)}`}>
              <ChevronRight aria-hidden="true" size={20} strokeWidth={1.75} />
            </Link>
          ) : (
            <span className="size-11" />
          )}
        </div>
      </div>

      {day && (
        <div className="mt-5">
          <DayStatusBadge status={day.status} />
        </div>
      )}
      {day?.status === 'returned' && day.ownerComment && (
        <div className="mt-4 rounded-[var(--radius-field)] bg-notice px-5 py-4">
          <p className="font-medium">Do poprawy</p>
          <p className="mt-1 whitespace-pre-line">{day.ownerComment}</p>
        </div>
      )}

      {mine.length > 0 && (
        <section aria-labelledby="plan" className="mt-8">
          <h2 className="display-4" id="plan">
            {planDay === now ? 'Plan na dziś' : `Najbliższy plan: ${dayLabel(planDay ?? now)}`}
          </h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {mine.map((task) => {
              const label = `${task.stage.name}, ${task.order.number}`
              return (
                <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4" key={`${task.order.id}-${task.stage.id}`}>
                  <div className="min-w-0 flex-1 basis-56">
                    <p className={task.done ? 'text-ink-soft line-through' : 'font-medium'}>{task.stage.name}</p>
                    <p className="text-sm text-ink-soft">
                      {task.order.title} · {task.order.number}
                    </p>
                    {!task.done && (task.late ? <p className="text-sm font-medium text-danger">To zadanie jest opóźnione</p> : task.to > (planDay ?? now) && <p className="text-sm text-ink-soft">do {shortDayLabel(task.to)}</p>)}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {task.done ? (
                      <ReopenStage label={label} orderId={task.order.id} stageId={task.stage.id} />
                    ) : (
                      <>
                        {task.stage.segment && open && (
                          <ButtonLink className="h-11" href="/praca/zadania" size="sm" variant="brand">
                            Wpisz elementy
                          </ButtonLink>
                        )}
                        <FinishStage label={label} orderId={task.order.id} secondary={Boolean(task.stage.segment)} stageId={task.stage.id} />
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="elementy" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="display-4" id="elementy">
            Wykonane elementy
          </h2>
          {open && (
            <ButtonLink href={`/praca/zadania${query}`} size="sm" variant={entries.length === 0 ? 'brand' : 'secondary'}>
              Dodaj element
            </ButtonLink>
          )}
        </div>
        {entries.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="Nie ma tu jeszcze żadnego elementu">{open ? 'Kliknij „Dodaj element”, wybierz zamówienie albo mebel i wpisz, ile sztuk jest gotowych.' : null}</EmptyState>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {entries.map((entry) => {
              const amount = entryAmount(entry.rate, entry.quantity)
              const label = `${entry.partName}, ${entry.productTitle}`
              return (
                <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4" key={entry.id}>
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="font-medium">
                      {entry.partName} <span className="font-normal text-ink-soft">· {SEGMENTS.find((segment) => segment.value === entry.segment)?.label}</span>
                    </p>
                    <p className="text-sm text-ink-soft">
                      {entry.productTitle}
                      {entry.orderNumber ? ` · zamówienie ${entry.orderNumber}` : ' · na magazyn'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    {open && entry.id ? <EntryQuantity date={date} entryId={entry.id} label={label} quantity={entry.quantity} /> : <span className="tabular">{entry.quantity} szt.</span>}
                    <p className="tabular min-w-24 text-right">
                      {amount === null ? <span className="text-sm text-ink-soft">stawka do ustalenia</span> : <span className="font-medium">{formatPLN(amount)}</span>}
                      {amount !== null && entry.quantity > 1 && <span className="block text-[0.8125rem] text-ink-soft">{formatPLN(entry.rate ?? 0)} za szt.</span>}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {(open || extras.length > 0) && (
        <section aria-labelledby="inne" className="mt-10">
          <h2 className="display-4" id="inne">
            Inne prace
          </h2>
          {extras.length > 0 && (
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {extras.map((extra) => (
                <li className="flex items-center justify-between gap-4 py-3" key={extra.id}>
                  <span className="min-w-0 break-words">
                    {extra.description}
                    {extra.minutes ? <span className="text-ink-soft"> · {hoursText(extra.minutes)}</span> : null}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {typeof extra.amount === 'number' ? <span className="tabular font-medium">{formatPLN(extra.amount)}</span> : <span className="text-sm text-ink-soft">kwotę ustali właściciel</span>}
                    {open && extra.id && <RemoveExtra date={date} extraId={extra.id} label={extra.description} />}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {open && (
            <div className="mt-4">
              <ExtraForm date={date} />
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="godziny" className="mt-10">
        <h2 className="display-4 mb-4" id="godziny">
          Godziny i uwagi
        </h2>
        {open ? (
          <DetailsForm
            date={date}
            initial={{ start: day?.start ?? '', end: day?.end ?? '', breakMinutes: day?.breakMinutes ? String(day.breakMinutes) : '', workerNote: day?.workerNote ?? '' }}
            key={`${date}-${day?.id ?? 'nowy'}`}
          />
        ) : (
          <div className="text-ink-soft">
            <p>{day?.start && day.end ? `${day.start}–${day.end}${day.minutes ? `, ${hoursText(day.minutes)} pracy` : ''}` : 'Godzin nie wpisano.'}</p>
            {day?.workerNote && <p className="mt-2 whitespace-pre-line">{day.workerNote}</p>}
          </div>
        )}
      </section>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-5 rounded-[var(--radius-panel)] bg-stage px-5 py-5 sm:px-6">
        <div>
          <p className="text-sm text-ink-soft">{day?.status === 'approved' ? 'Zatwierdzone za ten dzień' : 'Razem za ten dzień'}</p>
          <p className="tabular text-2xl font-medium">{formatPLN(total)}</p>
          {missing > 0 && <p className="mt-1 text-sm text-ink-soft">Bez pozycji, którym właściciel nie ustalił jeszcze stawki: {missing}.</p>}
        </div>
        {open && <SubmitDay date={date} disabled={empty} />}
        {day?.status === 'submitted' && isEditableDay(date) && <WithdrawDay date={date} />}
      </div>
      {isOpenDay(day?.status) && !isEditableDay(date) && <p className="mt-4 text-sm text-ink-soft">Dzień możesz uzupełniać przez {EDIT_WINDOW_DAYS} dni. O późniejszą zmianę poproś właściciela.</p>}
    </>
  )
}
