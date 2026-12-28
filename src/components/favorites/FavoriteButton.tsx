'use client'

import { Heart } from 'lucide-react'

import { cn } from '@/lib/cn'
import { useFavorites } from '@/lib/favorites'

/** Serce na karcie i stronie produktu. */
export function FavoriteButton({ id, title, className, size = 19 }: { id: number; title: string; className?: string; size?: number }) {
  const active = useFavorites((state) => state.hydrated && state.ids.includes(id))
  const toggle = useFavorites((state) => state.toggle)

  return (
    <button
      aria-label={active ? `Usuń z ulubionych: ${title}` : `Dodaj do ulubionych: ${title}`}
      aria-pressed={active}
      className={cn('icon-btn', className)}
      onClick={() => toggle(id)}
      type="button"
    >
      <Heart
        aria-hidden="true"
        className={cn('transition-colors duration-150', active && 'fill-accent text-accent [animation:badge-pop_260ms_var(--ease-out)]')}
        size={size}
        strokeWidth={1.6}
      />
    </button>
  )
}
