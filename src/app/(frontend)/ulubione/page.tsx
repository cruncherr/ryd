import type { Metadata } from 'next'

import { FavoritesView } from '@/components/favorites/FavoritesView'

export const metadata: Metadata = {
  title: 'Ulubione',
  robots: { index: false, follow: false },
}

export default function FavoritesPage() {
  return (
    <div className="shell pt-8 pb-20 md:pt-12 md:pb-28">
      <h1 className="display-1 text-[clamp(2.75rem,1.6rem+4.2vw,5rem)]">Ulubione</h1>
      <p className="mt-4 text-ink-soft">Lista jest zapisana tylko na tym urządzeniu.</p>
      <FavoritesView />
    </div>
  )
}
