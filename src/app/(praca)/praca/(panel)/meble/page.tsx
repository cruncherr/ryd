import type { Metadata } from 'next'
import Link from 'next/link'

import { Photo } from '@/components/ui/Photo'
import { EmptyState } from '@/components/production/Work'
import { getPayloadClient } from '@/lib/payload'
import { loadWorkCards, type WorkCard } from '@/lib/production/board'
import { isDay, isEditableDay } from '@/lib/production/days'
import { plural } from '@/lib/production/format'
import { requireViewer } from '@/lib/production/session'
import { buttonClass } from '@/components/ui/Button'

export const metadata: Metadata = { title: 'Rysunki warsztatowe' }

const plain = (text: string) =>
  text
    .toLowerCase()
    .replaceAll('ł', 'l')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')

export default async function CardsPage({ searchParams }: PageProps<'/praca/meble'>) {
  const viewer = await requireViewer()
  const { q, dzien } = await searchParams
  const phrase = typeof q === 'string' ? q.trim().slice(0, 80) : ''
  const date = isDay(dzien) && isEditableDay(dzien) ? dzien : null
  const words = plain(phrase).split(/\s+/).filter(Boolean)
  const cards = (await loadWorkCards(await getPayloadClient())).filter((card) => words.every((word) => plain(`${card.title} ${card.category}`).includes(word)))
  const groups = new Map<string, WorkCard[]>()
  for (const card of cards) groups.set(card.category, [...(groups.get(card.category) ?? []), card])

  return (
    <>
      <h1 className="display-3">Rysunki warsztatowe</h1>
      <form className="mt-6 flex gap-2" role="search">
        {date && <input name="dzien" type="hidden" value={date} />}
        <input aria-label="Szukaj mebla" className="field-input" defaultValue={phrase} name="q" placeholder="Szukaj mebla, np. Velaro" type="search" />
        <button className={buttonClass({ variant: 'secondary', className: 'h-13' })} type="submit">
          Szukaj
        </button>
      </form>
      {cards.length === 0 && (
        <div className="mt-8">
          <EmptyState title={phrase ? `Nie ma mebla „${phrase}”` : 'Nie ma jeszcze żadnego mebla'}>
            {phrase ? 'Sprawdź nazwę albo wpisz samą kategorię, np. sofy.' : 'Karta warsztatowa powstaje sama, gdy właściciel doda produkt w panelu sklepu.'}
          </EmptyState>
        </div>
      )}
      {[...groups].map(([category, list]) => (
        <section className="mt-9" key={category}>
          <h2 className="display-4">{category}</h2>
          <ul className="mt-3 grid gap-x-8 sm:grid-cols-2">
            {list.map((card) => (
              <li className="border-b border-line" key={card.id}>
                <Link className="flex items-center gap-4 py-3" href={`/praca/meble/${card.id}${date ? `?dzien=${date}` : ''}`}>
                  <span className="relative block aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-lg bg-stage">
                    {card.imageUrl && <Photo alt="" className="packshot" fill sizes="80px" src={card.imageUrl} />}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium text-pretty">{card.title}</span>
                    <span className="block text-sm text-ink-soft">
                      {card.parts.length} {plural(card.parts.length, 'element', 'elementy', 'elementów')}
                      {!card.verified && (viewer.role === 'owner' ? ' · sprawdź wymiary' : ' · projekt')}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
