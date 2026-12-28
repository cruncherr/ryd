'use client'

import { Heart } from 'lucide-react'
import Link from 'next/link'
import { useEffect } from 'react'

import { useFavorites } from '@/lib/favorites'

/** Ulubione w nagłówku z licznikiem; tu też wczytujemy zapisaną listę z pamięci przeglądarki. */
export function FavoritesLink() {
  const count = useFavorites((state) => (state.hydrated ? state.ids.length : 0))

  useEffect(() => {
    void useFavorites.persist.rehydrate()
  }, [])

  return (
    <Link aria-label={count > 0 ? `Ulubione: ${count}` : 'Ulubione'} className="icon-btn relative" href="/ulubione" prefetch={false}>
      <Heart aria-hidden="true" size={21} strokeWidth={1.5} />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="tabular absolute top-1 right-0.5 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-accent px-1 text-[0.6875rem] leading-none font-semibold text-white"
        >
          {count}
        </span>
      )}
    </Link>
  )
}
