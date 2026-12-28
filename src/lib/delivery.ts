/**
 * Orientacyjny termin wysyłki liczony z tekstu „Czas realizacji” w panelu,
 * np. „Realizacja zamówienia: 3–5 tygodni” → od 18 stycznia do 1 lutego.
 */
const MONTHS = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia']

const DAY = 24 * 60 * 60 * 1000

function addWorkingDays(start: Date, days: number): Date {
  const date = new Date(start)
  let left = days
  while (left > 0) {
    date.setDate(date.getDate() + 1)
    if (date.getDay() !== 0 && date.getDay() !== 6) left -= 1
  }
  return date
}

export function readyWindow(leadTime: string | null | undefined, now: Date): { from: Date; to: Date } | null {
  const match = /(\d{1,3})(?:\s*[–—-]\s*(\d{1,3}))?\s*(tyg|dn|dzie|rob)\w*(\s+rob)?/i.exec(leadTime ?? '')
  if (!match?.[1]) return null
  const min = Number(match[1])
  const max = Number(match[2] ?? match[1])
  if (min <= 0 || max < min || max > 200) return null

  if (match[3]?.toLowerCase() === 'tyg') return { from: new Date(now.getTime() + min * 7 * DAY), to: new Date(now.getTime() + max * 7 * DAY) }
  if (match[4] || match[3]?.toLowerCase() === 'rob') return { from: addWorkingDays(now, min), to: addWorkingDays(now, max) }
  return { from: new Date(now.getTime() + min * DAY), to: new Date(now.getTime() + max * DAY) }
}

/** „18 stycznia – 1 lutego” albo „4–8 stycznia”, gdy to ten sam miesiąc. */
export function formatWindow({ from, to }: { from: Date; to: Date }): string {
  const month = (date: Date) => MONTHS[date.getMonth()] ?? ''
  if (from.getMonth() === to.getMonth() && from.getFullYear() === to.getFullYear()) {
    return from.getDate() === to.getDate() ? `${to.getDate()} ${month(to)}` : `${from.getDate()}–${to.getDate()} ${month(to)}`
  }
  return `${from.getDate()} ${month(from)} – ${to.getDate()} ${month(to)}`
}
