import type { Payload } from 'payload'

import type { WorkDay } from '@/payload-types'

import { relId } from './board'
import { SEGMENTS } from './parts'
import { bySegment, dayTotal } from './pay'

export type MonthRow = {
  employeeId: number
  name: string
  days: number
  minutes: number
  pieces: number
  segments: ReturnType<typeof bySegment>
  extras: number
  approved: number
  waiting: number
  missing: number
  records: WorkDay[]
}

type Entries = NonNullable<WorkDay['entries']>

/** Podsumowanie miesiąca: zatwierdzone kwoty osobno od tych, które dopiero czekają. */
export function monthRows(days: WorkDay[], names: Map<number, string>): MonthRow[] {
  const groups = new Map<number, WorkDay[]>()
  for (const day of days) {
    const id = relId(day.employee)
    if (id) groups.set(id, [...(groups.get(id) ?? []), day])
  }
  return [...groups.entries()]
    .map(([employeeId, records]) => {
      const approved = records.filter((day) => day.status === 'approved')
      const open = records.filter((day) => day.status !== 'approved')
      const entries = approved.flatMap((day): Entries => day.entries ?? [])
      const total = (list: WorkDay[]) => dayTotal(list.flatMap((day) => day.entries ?? []), list.flatMap((day) => day.extras ?? []))
      return {
        employeeId,
        name: names.get(employeeId) ?? 'Pracownik',
        days: records.length,
        minutes: records.reduce((sum, day) => sum + (day.minutes ?? 0), 0),
        pieces: records.flatMap((day) => day.entries ?? []).reduce((sum, entry) => sum + entry.quantity, 0),
        segments: bySegment(entries),
        extras: dayTotal([], approved.flatMap((day) => day.extras ?? [])).total,
        approved: total(approved).total,
        waiting: total(open).total,
        missing: total(open).missing,
        records: [...records].sort((a, b) => a.date.localeCompare(b.date)),
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pl'))
}

export async function loadMonth(payload: Payload, month: string, employeeId?: number): Promise<MonthRow[]> {
  const [days, employees] = await Promise.all([
    payload.find({
      collection: 'work-days',
      where: { date: { like: `${month}-` }, ...(employeeId ? { employee: { equals: employeeId } } : {}) },
      depth: 0,
      pagination: false,
      sort: 'date',
    }),
    payload.find({ collection: 'employees', depth: 0, pagination: false, select: { name: true }, ...(employeeId ? { where: { id: { equals: employeeId } } } : {}) }),
  ])
  return monthRows(days.docs, new Map(employees.docs.map((employee) => [employee.id, employee.name])))
}

const money = (value: number) => value.toFixed(2).replace('.', ',')

/** Komórka CSV: cudzysłowy podwojone, a tekst udający formułę arkusza unieszkodliwiony. */
export function csvCell(value: string | number): string {
  const text = String(value)
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return /[";\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** Rozliczenie miesiąca do otwarcia w Excelu lub Arkuszach: jeden wiersz na osobę, tylko zatwierdzone kwoty. */
export function monthCsv(rows: MonthRow[]): string {
  const head = ['Pracownik', 'Dni', 'Godziny', 'Sztuk', ...SEGMENTS.map(({ label }) => `${label} (zł)`), 'Inne prace (zł)', 'Zatwierdzone razem (zł)', 'Czeka na zatwierdzenie (zł)']
  const body = rows.map((row) => [
    row.name,
    row.days,
    money(row.minutes / 60),
    row.pieces,
    ...SEGMENTS.map(({ value }) => money(row.segments.find((item) => item.segment === value)?.total ?? 0)),
    money(row.extras),
    money(row.approved),
    money(row.waiting),
  ])
  return `\uFEFF${[head, ...body].map((line) => line.map(csvCell).join(';')).join('\r\n')}\r\n`
}
