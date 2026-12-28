'use client'

import { useSyncExternalStore } from 'react'

import { formatWindow, readyWindow } from '@/lib/delivery'

const noChange = () => () => {}

/** Orientacyjna data wysyłki. Liczy ją przeglądarka, bo zapisana strona może mieć kilka dni. */
export function DeliveryEstimate({ leadTime }: { leadTime: string | null }) {
  const today = useSyncExternalStore(
    noChange,
    () => new Date().toDateString(),
    () => null,
  )
  const range = today ? readyWindow(leadTime, new Date(today)) : null
  if (!range) return null

  return (
    <p className="mt-2 pl-[1.125rem] text-sm text-ink-soft">
      Zamów dziś, a wyślemy około <span className="font-medium whitespace-nowrap text-ink">{formatWindow(range)}</span>
    </p>
  )
}
