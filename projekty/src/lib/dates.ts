/** Dni zapisujemy jako „RRRR-MM-DD” według czasu w Polsce. */

const DAY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
const warsaw = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit' })
const long = new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
const full = new Intl.DateTimeFormat('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
const asDate = (day: string) => new Date(`${day}T12:00:00Z`)

export const today = (now: Date = new Date()): string => warsaw.format(now)

export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !DAY_PATTERN.test(value)) return false
  return asDate(value).toISOString().slice(0, 10) === value
}

export function addDays(day: string, count: number): string {
  const date = asDate(day)
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

export const dayLabel = (day: string): string => long.format(asDate(day))
export const dateText = (day: string): string => full.format(asDate(day))
