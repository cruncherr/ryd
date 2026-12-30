import { addDays, addMonths, isDay } from '@/lib/production/days'

/** Dni wolne i terminy biurowe. Wypłata najpóźniej 10. dnia następnego miesiąca, a gdy to dzień wolny — wcześniej. */

const FIXED = ['01-01', '01-06', '05-01', '05-03', '08-15', '11-01', '11-11', '12-24', '12-25', '12-26']

/** Niedziela wielkanocna (algorytm Meeusa). */
export function easter(year: number): string {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const g = Math.floor((8 * b + 13) / 25)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function isWorkday(day: string): boolean {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay()
  if (weekday === 0 || weekday === 6 || FIXED.includes(day.slice(5))) return false
  const sunday = easter(Number(day.slice(0, 4)))
  return day !== addDays(sunday, 1) && day !== addDays(sunday, 60)
}

export const PAY_DAY = 10

/** Ostatni dzień na wypłatę za podany miesiąc. */
export function payDay(month: string): string {
  let day = `${addMonths(month, 1)}-${String(PAY_DAY).padStart(2, '0')}`
  while (!isWorkday(day)) day = addDays(day, -1)
  return day
}

export const lastDayOf = (month: string): string => addDays(`${addMonths(month, 1)}-01`, -1)

/** Data z bazy (południe UTC) jako „RRRR-MM-DD”. */
export const dayOf = (value: string | null | undefined): string | null => {
  const day = value?.slice(0, 10)
  return isDay(day) ? day : null
}

export const atNoon = (day: string): string => `${day}T12:00:00.000Z`

const full = new Intl.DateTimeFormat('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })
export const dateText = (day: string): string => full.format(new Date(atNoon(day)))
