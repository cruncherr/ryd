import { isWorkday } from '@/lib/office/dates'

import { addDays } from './days'
import type { Segment } from './parts'

/**
 * Plan pracy: z zamówień, etapów, ludzi i nieobecności wylicza, kto, co i kiedy robi. Czysta logika, bez bazy.
 *
 * Zasady:
 *  - zamówienia planujemy w kolejności ich przyjęcia, więc nowe nie przesuwa starszych;
 *  - etap zaczyna się dzień roboczy po zakończeniu poprzedniego (i po czekaniu, np. na tkaninę);
 *  - jedna osoba robi jedną rzecz dziennie, chyba że etap można łączyć (np. dostawy);
 *  - zadanie dostaje osoba, która zacznie je najwcześniej, a przy remisie — kolejna z listy;
 *  - nieodhaczony etap, którego termin minął, trwa dalej dziś i przesuwa następne.
 */

export type PlanStage = {
  id: string
  name: string
  segment: Segment | null
  days: number
  waitAfter: number
  /** Osoby przypisane do etapu, w kolejności; puste — wszyscy z działu. */
  people: number[]
  /** Jedna osoba może tego dnia zrobić ten etap w kilku zamówieniach. */
  together: boolean
}

export type PlanPerson = { id: number; name: string; segments: Segment[] }
export type PlanAbsence = { employee: number; from: string; to: string }

export type PlanOrder = {
  id: number
  number: string
  title: string
  /** Dzień, od którego można zacząć (potwierdzenie zamówienia). */
  start: string
  due: string | null
  isTest: boolean
  /** Są w nim rzeczy robione u nas; samo zamówienie materaca pomija etapy działów. */
  made: boolean
  /** Etapy odhaczone: id etapu → dzień zakończenia. */
  done: Record<string, string>
  /** Ręczne przydziały: id etapu → osoba. */
  assigned: Record<string, number>
}

export type PlanTask = {
  order: PlanOrder
  stage: PlanStage
  person: PlanPerson | null
  from: string
  to: string
  /** Kolejne dni robocze zadania. */
  days: string[]
  done: boolean
  late: boolean
}

export type Plan = {
  tasks: PlanTask[]
  /** Dzień, w którym zamówienie będzie gotowe według planu. */
  finish: Map<number, string>
}

export type PlanInput = { orders: PlanOrder[]; stages: PlanStage[]; people: PlanPerson[]; absences: PlanAbsence[]; daysOff: string[]; today: string }

/** Nikt nie planuje na lata: to tylko bezpiecznik, gdyby ktoś wpisał nieobecność bez końca. */
const HORIZON = 730

export function buildPlan({ orders, stages, people, absences, daysOff, today }: PlanInput): Plan {
  const off = new Set(daysOff)
  const works = (day: string) => isWorkday(day) && !off.has(day)
  const onOrAfter = (day: string): string => {
    let next = day
    for (let guard = 0; !works(next) && guard < HORIZON; guard += 1) next = addDays(next, 1)
    return next
  }
  const after = (day: string, count = 1): string => {
    let next = day
    for (let left = count; left > 0; left -= 1) next = onOrAfter(addDays(next, 1))
    return next
  }

  const away = (person: number, day: string) => absences.some((item) => item.employee === person && item.from <= day && day <= item.to)
  /** Zajęte dni: osoba → dzień → etap, który można łączyć, albo '' (cały dzień zajęty). */
  const busy = new Map<number, Map<string, string>>()
  const free = (person: number, day: string, stage: PlanStage): boolean => {
    if (away(person, day)) return false
    const taken = busy.get(person)?.get(day)
    return taken === undefined || (stage.together && taken === stage.id)
  }
  const book = (person: number, days: string[], stage: PlanStage) => {
    const calendar = busy.get(person) ?? new Map<string, string>()
    for (const day of days) calendar.set(day, stage.together ? stage.id : '')
    busy.set(person, calendar)
  }

  /** Najwcześniejsze kolejne dni robocze, w których osoba zrobi cały etap. */
  const slot = (person: number, earliest: string, stage: PlanStage): string[] | null => {
    let start = onOrAfter(earliest)
    for (let guard = 0; guard < HORIZON; guard += 1) {
      const days = [start]
      while (days.length < stage.days) days.push(after(days[days.length - 1] as string))
      const blocked = days.findLast((day) => !free(person, day, stage))
      if (!blocked) return days
      start = after(blocked)
    }
    return null
  }

  const turn = new Map<string, number>()
  const candidates = (stage: PlanStage): PlanPerson[] => {
    if (stage.people.length > 0) return stage.people.flatMap((id) => people.find((person) => person.id === id) ?? [])
    return stage.segment ? people.filter((person) => person.segments.includes(stage.segment as Segment)) : []
  }

  const tasks: PlanTask[] = []
  const finish = new Map<number, string>()
  const queue = [...orders].sort((a, b) => a.start.localeCompare(b.start) || a.id - b.id)
  for (const order of queue) {
    let ready = onOrAfter(order.start)
    for (const stage of stages) {
      if (stage.segment && !order.made) continue
      const doneOn = order.done[stage.id]
      const chosen = order.assigned[stage.id]
      if (doneOn) {
        const person = people.find((item) => item.id === chosen) ?? null
        tasks.push({ order, stage, person, from: doneOn, to: doneOn, days: [doneOn], done: true, late: false })
        ready = after(doneOn, 1 + stage.waitAfter)
        finish.set(order.id, doneOn)
        continue
      }

      const all = candidates(stage)
      const fixed = people.find((person) => person.id === chosen)
      const pool = fixed ? [fixed] : all
      const first = turn.get(stage.id) ?? 0
      let best: { person: PlanPerson; days: string[] } | null = null
      for (let index = 0; index < pool.length; index += 1) {
        const person = pool[(first + index) % pool.length] as PlanPerson
        const days = slot(person.id, ready, stage)
        if (days && (!best || (days[0] as string) < (best.days[0] as string))) best = { person, days }
      }
      if (best && !fixed) turn.set(stage.id, (all.findIndex((person) => person.id === best.person.id) + 1) % all.length)

      let days = best?.days
      if (!days) {
        // Nie ma komu tego przydzielić: etap ma termin, ale czeka na osobę.
        days = [onOrAfter(ready)]
        while (days.length < stage.days) days.push(after(days[days.length - 1] as string))
      }
      const planned = days[days.length - 1] as string
      const late = planned < today
      if (late) {
        const now = onOrAfter(today)
        for (let day = after(planned); day <= now; day = after(day)) days.push(day)
      }
      if (best) book(best.person.id, days, stage)
      const to = days[days.length - 1] as string
      tasks.push({ order, stage, person: best?.person ?? null, from: days[0] as string, to, days, done: false, late })
      ready = after(to, 1 + stage.waitAfter)
      finish.set(order.id, to)
    }
  }
  return { tasks, finish }
}

/** Zadania na dany dzień, osobami; najpierw nieprzydzielone, bo wymagają decyzji. */
export function dayTasks(plan: Plan, day: string): Array<{ person: PlanPerson | null; tasks: PlanTask[] }> {
  const groups = new Map<number, { person: PlanPerson | null; tasks: PlanTask[] }>()
  for (const task of plan.tasks) {
    if (task.done || !task.days.includes(day)) continue
    const key = task.person?.id ?? 0
    const group = groups.get(key) ?? { person: task.person, tasks: [] }
    group.tasks.push(task)
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => Number(Boolean(a.person)) - Number(Boolean(b.person)) || (a.person?.name ?? '').localeCompare(b.person?.name ?? '', 'pl'))
}
