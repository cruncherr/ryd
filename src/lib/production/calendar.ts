import { readyWindow } from '@/lib/delivery'
import type { Order } from '@/payload-types'

import { addDays, today } from './days'

/** Kalendarz zamówień: kiedy które zamówienie ma wyjechać. Czysta logika, bez danych klientów. */

export type CalendarOrder = {
  id: number
  orderNumber: string
  status: Order['status']
  isTest: boolean
  orderedAt: string
  /** Dzień wysyłki RRRR-MM-DD. */
  due: string | null
  /** Termin wyliczony z czasu realizacji, a nie wpisany przez właściciela. */
  estimated: boolean
  items: Array<{ title: string; quantity: number; details: string }>
}

export const ACTIVE_STATUSES: Array<Order['status']> = ['new', 'confirmed', 'in_production']

/** Termin z zamówienia albo — gdy go nie ma — koniec najdłuższego czasu realizacji liczony od dnia zakupu. */
export function dueDay(dueDate: string | null | undefined, orderedAt: string, leadTimes: Array<string | null | undefined>): { due: string | null; estimated: boolean } {
  if (dueDate) return { due: today(new Date(dueDate)), estimated: false }
  const ends = leadTimes.flatMap((text) => readyWindow(text, new Date(orderedAt))?.to ?? [])
  if (ends.length === 0) return { due: null, estimated: true }
  return { due: today(new Date(Math.max(...ends.map((date) => date.getTime())))), estimated: true }
}

export type CalendarGroup = { key: 'late' | 'week' | 'next' | 'later' | 'none'; label: string; orders: CalendarOrder[] }

/** Poniedziałek tygodnia, w którym leży dany dzień. */
export function weekStart(day: string): string {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay()
  return addDays(day, -((weekday + 6) % 7))
}

export function groupOrders(orders: CalendarOrder[], now: string = today()): CalendarGroup[] {
  const nextWeek = addDays(weekStart(now), 7)
  const afterNext = addDays(nextWeek, 7)
  const place = ({ due }: CalendarOrder): CalendarGroup['key'] => {
    if (!due) return 'none'
    if (due < now) return 'late'
    if (due < nextWeek) return 'week'
    return due < afterNext ? 'next' : 'later'
  }
  const groups: Array<Pick<CalendarGroup, 'key' | 'label'>> = [
    { key: 'late', label: 'Po terminie' },
    { key: 'week', label: 'Ten tydzień' },
    { key: 'next', label: 'Następny tydzień' },
    { key: 'later', label: 'Później' },
    { key: 'none', label: 'Bez terminu' },
  ]
  return groups
    .map((group) => ({ ...group, orders: orders.filter((order) => place(order) === group.key).sort((a, b) => (a.due ?? '').localeCompare(b.due ?? '')) }))
    .filter((group) => group.orders.length > 0)
}

/** Tygodnie miesiąca od poniedziałku, razem z dniami sąsiednich miesięcy. */
export function monthGrid(month: string): string[][] {
  const weeks: string[][] = []
  let day = weekStart(`${month}-01`)
  do {
    weeks.push(Array.from({ length: 7 }, (_, index) => addDays(day, index)))
    day = addDays(day, 7)
  } while (day.startsWith(month))
  return weeks
}

const escapeText = (text: string) => text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** Wiersz pliku kalendarza może mieć najwyżej 75 bajtów; dłuższy łamie się i zaczyna od spacji. */
function fold(line: string): string {
  const parts: string[] = []
  let current = ''
  for (const char of line) {
    if (Buffer.byteLength(current + char) > (parts.length ? 74 : 75)) {
      parts.push(current)
      current = ''
    }
    current += char
  }
  return [...parts, current].join('\r\n ')
}

/** Kalendarz do Google, Apple lub Outlooka: numer zamówienia i meble, bez danych klienta. */
export function ordersIcs(orders: CalendarOrder[], siteUrl: string, stamp: Date = new Date()): string {
  const compact = (day: string) => day.replaceAll('-', '')
  const dtstamp = `${stamp.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`
  const host = new URL(siteUrl).host
  const events = orders.flatMap((order) => {
    if (!order.due) return []
    const furniture = order.items.map((item) => `${item.quantity} × ${item.title}`).join(', ')
    const details = order.items.map((item) => [`${item.quantity} × ${item.title}`, item.details].filter(Boolean).join(' — ')).join('\n')
    return [
      'BEGIN:VEVENT',
      `UID:zamowienie-${order.id}@${host}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${compact(order.due)}`,
      `DTEND;VALUE=DATE:${compact(addDays(order.due, 1))}`,
      `SUMMARY:${escapeText(`${order.isTest ? '[TEST] ' : ''}Wysyłka ${order.orderNumber}: ${furniture}`)}`,
      `DESCRIPTION:${escapeText(`${details}\n${order.estimated ? 'Termin wyliczony z czasu realizacji.' : 'Termin wpisany w panelu.'}\n${siteUrl}/praca/kalendarz`)}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    ]
  })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//VELURO//Kalendarz zamowien//PL', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:VELURO — wysyłki', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H', ...events, 'END:VCALENDAR', '']
    .map(fold)
    .join('\r\n')
}
