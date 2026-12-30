'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

/** Czy ta karta przeglądarki doliczyła już swoje wejście. Zwykła zmienna: znika razem z kartą, nic nie zapisujemy. */
let entered = false
let last = ''

const external = (referrer: string): boolean => {
  if (!referrer) return true
  try {
    return new URL(referrer).host !== window.location.host
  } catch {
    return true
  }
}

/** Anonimowy licznik odsłon (patrz src/app/api/licznik). Bez ciasteczek i pamięci przeglądarki, więc bez pytania o zgodę. */
export function VisitCounter() {
  const pathname = usePathname()
  useEffect(() => {
    if (last === pathname) return
    last = pathname
    const first = !entered && external(document.referrer)
    entered = true
    const body = JSON.stringify({
      path: pathname.slice(0, 300),
      first,
      referrer: first ? document.referrer.slice(0, 500) : '',
      tag: first ? (new URLSearchParams(window.location.search).get('utm_source') ?? '').slice(0, 60) : '',
    })
    navigator.sendBeacon?.('/api/licznik', new Blob([body], { type: 'text/plain' }))
  }, [pathname])
  return null
}
