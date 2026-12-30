/** Dni pracy zapisujemy jako „RRRR-MM-DD” według czasu w Polsce — bez niespodzianek ze strefą czasową serwera. */

export const DAY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
/** Ile dni wstecz pracownik może jeszcze uzupełnić sam. */
export const EDIT_WINDOW_DAYS = 14

const warsaw = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit' })

export const today = (now: Date = new Date()): string => warsaw.format(now)

const asDate = (day: string) => new Date(`${day}T12:00:00Z`)

export function isDay(value: unknown): value is string {
  if (typeof value !== 'string' || !DAY_PATTERN.test(value)) return false
  return asDate(value).toISOString().slice(0, 10) === value
}

export function addDays(day: string, count: number): string {
  const date = asDate(day)
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

/** Czy pracownik może wpisywać pracę w tym dniu: dziś i kilkanaście dni wstecz, nigdy na zapas. */
export const isEditableDay = (day: string, current: string = today()): boolean => isDay(day) && day <= current && day >= addDays(current, -EDIT_WINDOW_DAYS)

export const isMonth = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)

export function addMonths(month: string, count: number): string {
  const [year = 0, index = 1] = month.split('-').map(Number)
  return new Date(Date.UTC(year, index - 1 + count, 1)).toISOString().slice(0, 7)
}

const long = new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
const short = new Intl.DateTimeFormat('pl-PL', { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'UTC' })
const month = new Intl.DateTimeFormat('pl-PL', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export const dayLabel = (day: string): string => long.format(asDate(day))
export const shortDayLabel = (day: string): string => short.format(asDate(day))
export const monthLabel = (value: string): string => month.format(asDate(`${value}-01`))
