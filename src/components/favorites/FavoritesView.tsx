'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

import { CatalogCard } from '@/components/product/CatalogCard'
import { buttonClass } from '@/components/ui/Button'
import { loadCatalog } from '@/lib/catalogClient'
import type { CatalogItem } from '@/lib/catalogTypes'
import { useFavorites } from '@/lib/favorites'

export function FavoritesView() {
  const { ids, hydrated } = useFavorites()
  const [items, setItems] = useState<CatalogItem[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let current = true
    loadCatalog()
      .then((catalog) => current && setItems(catalog.items))
      .catch(() => current && setFailed(true))
    return () => {
      current = false
    }
  }, [])

  const ready = hydrated && (items !== null || failed || ids.length === 0)
  const byId = new Map((items ?? []).map((item) => [item.id, item]))
  // Produkty wycofane ze sklepu po cichu znikają z listy.
  const saved = ids.flatMap((id) => byId.get(id) ?? [])

  if (!ready) return <div aria-busy="true" className="min-h-[24rem]" />
  if (failed && ids.length > 0) {
    return (
      <p className="py-16 text-ink-soft" role="alert">
        Nie udało się wczytać listy. Sprawdź połączenie z internetem i odśwież stronę.
      </p>
    )
  }
  if (saved.length === 0) {
    return (
      <div className="py-14 md:py-20">
        <p className="lead max-w-[44ch]">Nie masz jeszcze ulubionych. Kliknij serce przy meblu, a znajdziesz go tutaj przy następnej wizycie.</p>
        <Link className={buttonClass({ size: 'lg', className: 'mt-8' })} href="/sklep">
          Zobacz meble
        </Link>
      </div>
    )
  }
  return (
    <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-9 md:gap-x-6 md:gap-y-14 md:mt-12 lg:grid-cols-3">
      {saved.map((item) => (
        <CatalogCard item={item} key={item.id} sizes="(min-width: 1024px) 31vw, 46vw" />
      ))}
    </div>
  )
}
