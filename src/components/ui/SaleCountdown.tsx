'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useSyncExternalStore } from 'react'

import { cn } from '@/lib/cn'

/** Zegar wspólny dla wszystkich liczników na stronie — jedno odświeżenie na sekundę. */
const listeners = new Set<() => void>()
let timer: ReturnType<typeof setInterval> | null = null

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!timer) timer = setInterval(() => listeners.forEach((notify) => notify()), 1000)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && timer) {
      clearInterval(timer)
      timer = null
    }
  }
}

const nowInSeconds = () => Math.floor(Date.now() / 1000)

const DAY = 24 * 60 * 60
const pad = (value: number) => String(value).padStart(2, '0')
const dateFormat = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', timeZone: 'Europe/Warsaw' })

function remainingText(seconds: number): string {
  const days = Math.floor(seconds / DAY)
  const hours = Math.floor((seconds % DAY) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = seconds % 60
  const clock = `${pad(hours)}:${pad(minutes)}:${pad(rest)}`
  return days > 0 ? `${days} ${days === 1 ? 'dzień' : 'dni'} ${clock}` : clock
}

type Props = {
  /** Koniec promocji (ISO). */
  endsAt: string
  className?: string
  /** Krótko, do kart produktów. */
  compact?: boolean
}

/**
 * Do końca promocji: data, a w ostatnich trzech dniach — odliczanie co do sekundy.
 * Serwer i pierwsze wyświetlenie pokazują samą datę (bez rozjazdu przy hydracji);
 * po końcu promocji strona sama pobiera aktualne ceny.
 */
export function SaleCountdown({ endsAt, className, compact = false }: Props) {
  const router = useRouter()
  const now = useSyncExternalStore(subscribe, nowInSeconds, () => null)
  const end = Math.floor(new Date(endsAt).getTime() / 1000)
  const left = now === null ? null : end - now
  const refreshed = useRef(false)

  useEffect(() => {
    if (left !== null && left <= 0 && !refreshed.current) {
      refreshed.current = true
      router.refresh()
    }
  }, [left, router])

  if (!Number.isFinite(end)) return null
  const dateLabel = `do ${dateFormat.format(new Date(endsAt))}`

  let text: string
  if (left === null || left > 3 * DAY) text = compact ? `Promocja ${dateLabel}` : `Promocja trwa ${dateLabel}`
  else if (left > 0) text = compact ? `Kończy się za ${remainingText(left)}` : `Promocja kończy się za ${remainingText(left)}`
  else text = 'Promocja właśnie się skończyła'

  return (
    <p className={cn('tabular inline-flex items-center gap-2 text-sm', left !== null && left <= 3 * DAY ? 'text-accent' : 'text-ink-soft', className)}>
      <span aria-hidden="true" className={cn('size-1.5 shrink-0 rounded-full', left !== null && left <= 3 * DAY ? 'bg-accent' : 'bg-ink-faint')} />
      {/* Czytnik ekranu dostaje stałą datę — co sekundę zmieniający się tekst byłby męczący. */}
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">Promocja {dateLabel}</span>
    </p>
  )
}
