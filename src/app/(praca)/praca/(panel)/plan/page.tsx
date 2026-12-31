import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { AssignStage, FinishStage, ReopenStage } from '@/components/production/Plan'
import { EmptyState } from '@/components/production/Work'
import { cn } from '@/lib/cn'
import { isWorkday } from '@/lib/office/dates'
import { getPayloadClient } from '@/lib/payload'
import { weekStart } from '@/lib/production/calendar'
import { addDays, dayLabel, isDay, shortDayLabel, today } from '@/lib/production/days'
import { dayTasks, type PlanTask } from '@/lib/production/plan'
import { absentOn, delayed, loadSchedule, type Schedule } from '@/lib/production/schedule'
import { requireOwner } from '@/lib/production/session'

export const metadata: Metadata = { title: 'Plan pracy' }

const VIEWS = [
  { value: 'dzien', label: 'Dzień' },
  { value: 'tydzien', label: 'Tydzień' },
  { value: 'zamowienia', label: 'Zamówienia' },
] as const

const taskKey = (task: PlanTask) => `${task.order.id}-${task.stage.id}`

export default async function PlanPage({ searchParams }: PageProps<'/praca/plan'>) {
  await requireOwner()
  const query = await searchParams
  const view = VIEWS.find((item) => item.value === query.widok)?.value ?? 'dzien'
  const now = today()
  const day = isDay(query.dzien) && query.dzien >= addDays(now, -7) ? query.dzien : now
  const schedule = await loadSchedule(await getPayloadClient())
  const late = delayed(schedule)

  return (
    <>
      <h1 className="display-3">Plan pracy</h1>
      <p className="mt-3 max-w-[62ch] text-ink-soft">Układa się sam z potwierdzonych zamówień, etapów i nieobecności. Gdy ktoś odhaczy etap, reszta przelicza się od razu.</p>

      <nav aria-label="Widok planu" className="mt-6 border-b border-line print:hidden">
        <ul className="-mb-px flex gap-x-6">
          {VIEWS.map(({ value, label }) => (
            <li key={value}>
              <Link
                aria-current={view === value ? 'page' : undefined}
                className={cn('flex min-h-11 items-center border-b-2 font-medium', view === value ? 'border-ink text-ink' : 'border-transparent text-ink-soft hover:text-ink')}
                href={value === 'dzien' ? '/praca/plan' : `/praca/plan?widok=${value}`}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {late.length > 0 && (
        <p className="mt-6 rounded-[var(--radius-field)] bg-notice px-5 py-4">
          Po obiecanym terminie mogą wyjechać: {late.map((order) => order.number).join(', ')}.{' '}
          <Link className="font-medium underline underline-offset-4" href="/praca/plan?widok=zamowienia">
            Zobacz
          </Link>
        </p>
      )}

      {schedule.orders.size === 0 ? (
        <div className="mt-8">
          <EmptyState title="Nie ma potwierdzonych zamówień">
            Gdy zmienisz status zamówienia na „Potwierdzone”, plan sam rozpisze etapy na osoby i dni.{' '}
            <Link className="font-medium text-ink underline underline-offset-4" href="/admin/collections/orders" prefetch={false}>
              Zamówienia
            </Link>
          </EmptyState>
        </div>
      ) : view === 'dzien' ? (
        <DayView day={day} now={now} schedule={schedule} />
      ) : view === 'tydzien' ? (
        <WeekView day={day} now={now} schedule={schedule} />
      ) : (
        <OrdersView schedule={schedule} />
      )}

      <p className="mt-12 flex flex-wrap gap-x-6 border-t border-line pt-4 text-sm print:hidden">
        <Link className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="/praca/ludzie">
          Ludzie i nieobecności
        </Link>
        <Link className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="/admin/globals/production" prefetch={false}>
          Zmień etapy i dni wolne
        </Link>
      </p>
    </>
  )
}

function DayView({ schedule, day, now }: { schedule: Schedule; day: string; now: string }) {
  const groups = dayTasks(schedule.plan, day)
  const absent = absentOn(schedule, day)
  const busy = new Set(groups.map((group) => group.person?.id))
  const free = schedule.people.filter((person) => !busy.has(person.id) && !absent.some((item) => item.id === person.id))
  const finished = day === now ? schedule.plan.tasks.filter((task) => task.done && task.to === now) : []
  const works = isWorkday(day) && !schedule.daysOff.includes(day)
  return (
    <>
      <div className="mt-6 flex items-center justify-between gap-3">
        <h2 className="display-4 first-letter:uppercase">
          {day === now ? 'Dziś, ' : ''}
          {dayLabel(day)}
        </h2>
        <div className="flex shrink-0 gap-1 print:hidden">
          <Link aria-label="Poprzedni dzień" className="icon-btn" href={`/praca/plan?dzien=${addDays(day, -1)}`}>
            <ChevronLeft aria-hidden="true" size={20} strokeWidth={1.75} />
          </Link>
          <Link aria-label="Następny dzień" className="icon-btn" href={`/praca/plan?dzien=${addDays(day, 1)}`}>
            <ChevronRight aria-hidden="true" size={20} strokeWidth={1.75} />
          </Link>
        </div>
      </div>
      {groups.length === 0 ? (
        <p className="mt-4 text-ink-soft">{works ? 'Na ten dzień nie ma zadań.' : 'Dzień wolny.'}</p>
      ) : (
        <div className="mt-5 grid gap-8">
          {groups.map(({ person, tasks }) => (
            <section key={person?.id ?? 0}>
              <h3 className={cn('font-medium', !person && 'text-danger')}>{person?.name ?? 'Nikt nie jest przydzielony'}</h3>
              <ul className="mt-2 divide-y divide-line border-y border-line">
                {tasks.map((task) => (
                  <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3.5" key={taskKey(task)}>
                    <div className="min-w-0 flex-1 basis-64">
                      <p className="font-medium">{task.stage.name}</p>
                      <p className="text-sm text-ink-soft">
                        {task.order.title} · {task.order.number}
                        {task.order.isTest && ' · testowe'}
                      </p>
                      {task.late ? <p className="text-sm font-medium text-danger">Opóźnione, miało być gotowe wcześniej</p> : task.to > day ? <p className="text-sm text-ink-soft">do {shortDayLabel(task.to)}</p> : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 print:hidden">
                      <AssignStage label={`${task.stage.name}, ${task.order.number}`} orderId={task.order.id} people={schedule.people} planned={person?.name ?? null} stageId={task.stage.id} value={task.order.assigned[task.stage.id] ?? null} />
                      {day <= now && <FinishStage label={`${task.stage.name}, ${task.order.number}`} orderId={task.order.id} stageId={task.stage.id} />}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      {finished.length > 0 && (
        <section className="mt-9">
          <h3 className="font-medium">Zrobione dziś</h3>
          <ul className="mt-2 divide-y divide-line border-y border-line">
            {finished.map((task) => (
              <li className="flex flex-wrap items-center justify-between gap-x-6 py-2" key={taskKey(task)}>
                <span className="min-w-0">
                  {task.stage.name} <span className="text-ink-soft">· {task.order.title} · {task.order.number}</span>
                </span>
                <ReopenStage label={`${task.stage.name}, ${task.order.number}`} orderId={task.order.id} stageId={task.stage.id} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {(free.length > 0 || absent.length > 0) && works && (
        <p className="mt-6 text-sm text-ink-soft">
          {free.length > 0 && <>Bez zadań z zamówień: {free.map((person) => person.name).join(', ')}. </>}
          {absent.length > 0 && <>Nieobecni: {absent.map((person) => person.name).join(', ')}.</>}
        </p>
      )}
    </>
  )
}

function WeekView({ schedule, day, now }: { schedule: Schedule; day: string; now: string }) {
  const monday = weekStart(day)
  const days = Array.from({ length: 5 }, (_, index) => addDays(monday, index))
  // Na telefonie bieżący tydzień zaczyna się od dziś, żeby nie trzeba było przesuwać tabeli.
  const past = (date: string) => date < now && days.includes(now)
  const rows = [{ id: 0, name: 'Nieprzydzielone' }, ...schedule.people]
    .map((person) => ({ person, cells: days.map((date) => schedule.plan.tasks.filter((task) => !task.done && (task.person?.id ?? 0) === person.id && task.days.includes(date))) }))
    .filter(({ person, cells }) => person.id !== 0 || cells.some((cell) => cell.length > 0))
  return (
    <>
      <div className="mt-6 flex items-center justify-between gap-3">
        <h2 className="display-4">
          {shortDayLabel(monday)} – {shortDayLabel(days[4] ?? monday)}
        </h2>
        <div className="flex shrink-0 gap-1 print:hidden">
          <Link aria-label="Poprzedni tydzień" className="icon-btn" href={`/praca/plan?widok=tydzien&dzien=${addDays(monday, -7)}`}>
            <ChevronLeft aria-hidden="true" size={20} strokeWidth={1.75} />
          </Link>
          <Link aria-label="Następny tydzień" className="icon-btn" href={`/praca/plan?widok=tydzien&dzien=${addDays(monday, 7)}`}>
            <ChevronRight aria-hidden="true" size={20} strokeWidth={1.75} />
          </Link>
        </div>
      </div>
      {/* Na telefonie tabela przesuwa się w swojej ramce, a strona stoi w miejscu. */}
      <div className="mt-4 overflow-x-auto" role="region" aria-label="Plan tygodnia" tabIndex={0}>
        <table className="w-full border-collapse text-sm md:min-w-[46rem] md:table-fixed">
          <thead>
            <tr>
              <th className="w-32 border-b border-line py-2 pr-3 text-left font-medium" scope="col">
                Osoba
              </th>
              {days.map((date) => (
                <th className={cn('border-b border-line px-2 py-2 text-left font-medium max-md:min-w-36', date === now && 'bg-stage', past(date) && 'max-md:hidden')} key={date} scope="col">
                  {shortDayLabel(date)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ person, cells }) => (
              <tr key={person.id}>
                <th className={cn('border-b border-line py-2.5 pr-3 text-left align-top font-medium break-words', person.id === 0 && 'text-danger')} scope="row">
                  {person.name}
                </th>
                {cells.map((cell, index) => {
                  const date = days[index] ?? monday
                  const absent = person.id !== 0 && schedule.absences.some((item) => item.employee === person.id && item.from <= date && date <= item.to)
                  return (
                    <td className={cn('border-b border-line px-2 py-2.5 align-top', date === now && 'bg-stage', past(date) && 'max-md:hidden')} key={date}>
                      {absent ? (
                        <span className="text-ink-soft">nieobecność</span>
                      ) : !isWorkday(date) || schedule.daysOff.includes(date) ? (
                        <span className="text-ink-soft">wolne</span>
                      ) : (
                        <ul className="grid gap-2">
                          {cell.map((task) => (
                            <li key={taskKey(task)}>
                              <span className={cn('font-medium', task.late && 'text-danger')}>{task.stage.name}</span>
                              <span className="block text-ink-soft">{task.order.number}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function OrdersView({ schedule }: { schedule: Schedule }) {
  return (
    <ul className="mt-6 divide-y divide-line border-y border-line">
      {[...schedule.orders.values()].map((order) => {
        const tasks = schedule.plan.tasks.filter((task) => task.order.id === order.id)
        const finish = schedule.plan.finish.get(order.id) ?? null
        const late = Boolean(order.due && finish && finish > order.due)
        const left = tasks.filter((task) => !task.done).length
        return (
          <li className="py-5" key={order.id}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2 className="font-medium">{order.items}</h2>
              <p className="text-sm text-ink-soft">
                <Link className="underline underline-offset-4" href={`/admin/collections/orders/${order.id}`} prefetch={false}>
                  {order.number}
                </Link>
                {order.isTest && ' · testowe'}
              </p>
            </div>
            <p className={cn('mt-1 text-sm', late ? 'font-medium text-danger' : 'text-ink-soft')}>
              {left === 0
                ? 'Wszystkie etapy zrobione. Zmień status zamówienia na „Wysłane”.'
                : `Gotowe według planu: ${finish ? dayLabel(finish) : 'brak daty'}${order.due ? ` · obiecany termin: ${dayLabel(order.due)}` : ''}`}
            </p>
            <ol className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {tasks.map((task) => (
                <li className={cn('flex flex-wrap items-baseline gap-x-2', task.done && 'text-ink-soft')} key={task.stage.id}>
                  <span aria-hidden="true">{task.done ? '✓' : '·'}</span>
                  <span className={cn(!task.done && 'font-medium', task.late && 'text-danger')}>
                    {task.stage.name}
                    {task.done && <span className="sr-only"> (zrobione)</span>}
                  </span>
                  <span className="text-ink-soft">
                    {shortDayLabel(task.to)}
                    {task.person ? `, ${task.person.name}` : task.done ? '' : ', brak osoby'}
                  </span>
                </li>
              ))}
            </ol>
          </li>
        )
      })}
    </ul>
  )
}
