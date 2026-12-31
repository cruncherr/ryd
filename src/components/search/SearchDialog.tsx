'use client'

import { Dialog } from '@base-ui/react/dialog'
import { ArrowRight, Search, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useDeferredValue, useRef, useState, type KeyboardEvent } from 'react'

import { Photo } from '@/components/ui/Photo'
import { loadCatalog } from '@/lib/catalogClient'
import type { CatalogIndex } from '@/lib/catalogTypes'
import { cn } from '@/lib/cn'
import { formatPLN } from '@/lib/money'
import { searchDocs } from '@/lib/search'
import { plural } from '@/lib/typography'

const SHOWN = 6

/** Wyszukiwarka w nagłówku: podpowiada produkty ze zdjęciem i ceną po każdej literze. */
export function SearchDialog({ rooms }: { rooms: Array<{ label: string; href: string }> }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [catalog, setCatalog] = useState<CatalogIndex | null>(null)
  const [failed, setFailed] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)

  const deferred = useDeferredValue(query)
  const text = deferred.trim()
  const results = catalog && text.length >= 2 ? searchDocs(catalog.items, text) : []
  const resultsHref = `/szukaj?q=${encodeURIComponent(query.trim())}`

  const preload = () => {
    loadCatalog()
      .then((data) => {
        setCatalog(data)
        setFailed(false)
      })
      .catch(() => setFailed(true))
  }

  const close = () => setOpen(false)

  // Strzałki przechodzą między polem a podpowiedziami; Enter w polu otwiera pełną listę wyników.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const links = [...(list.current?.querySelectorAll('a') ?? [])]
    if (links.length === 0) return
    event.preventDefault()
    const index = links.indexOf(document.activeElement as HTMLAnchorElement)
    const next = event.key === 'ArrowDown' ? index + 1 : index - 1
    if (next < 0) input.current?.focus()
    else links[Math.min(next, links.length - 1)]?.focus()
  }

  return (
    <Dialog.Root
      onOpenChange={(value) => {
        setOpen(value)
        if (value) preload()
      }}
      open={open}
    >
      <Dialog.Trigger aria-label="Szukaj" className="icon-btn" onPointerEnter={preload}>
        <Search aria-hidden="true" size={21} strokeWidth={1.5} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="drawer-backdrop" />
        <Dialog.Popup className="search-popup" initialFocus={input} onKeyDown={onKeyDown}>
          <Dialog.Title className="sr-only">Szukaj w sklepie</Dialog.Title>
          <form
            className="flex items-center gap-3 border-b border-line px-5 md:px-7"
            onSubmit={(event) => {
              event.preventDefault()
              if (query.trim() === '') return
              close()
              router.push(resultsHref)
            }}
            role="search"
          >
            <Search aria-hidden="true" className="shrink-0 text-ink-soft" size={20} strokeWidth={1.6} />
            <input
              aria-label="Czego szukasz?"
              autoComplete="off"
              className="h-16 min-w-0 flex-1 bg-transparent text-lg outline-none placeholder:text-ink-faint md:h-[4.5rem] md:text-xl"
              enterKeyHint="search"
              maxLength={80}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Czego szukasz?"
              ref={input}
              spellCheck={false}
              type="text"
              value={query}
            />
            <Dialog.Close aria-label="Zamknij wyszukiwarkę" className="icon-btn -mr-2">
              <X aria-hidden="true" size={22} strokeWidth={1.5} />
            </Dialog.Close>
          </form>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 md:px-5">
            {text.length < 2 ? (
              <div className="grid gap-6 px-2 py-2">
                {catalog && (
                  <div>
                    <p className="eyebrow">Kategorie</p>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {catalog.categories.map((category) => (
                        <li key={category.href}>
                          <Link className="btn h-10 bg-stage px-4 text-sm hover:bg-[#e2dcd2]" href={category.href} onClick={close}>
                            {category.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {rooms.length > 0 && (
                  <div>
                    <p className="eyebrow">Pomieszczenia</p>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {rooms.map((room) => (
                        <li key={room.href}>
                          <Link className="btn h-10 border border-line-strong px-4 text-sm hover:border-ink" href={room.href} onClick={close}>
                            {room.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : failed && !catalog ? (
              <p className="px-2 py-6 text-ink-soft">Podpowiedzi są chwilowo niedostępne. Naciśnij Enter, żeby zobaczyć wyniki.</p>
            ) : !catalog ? (
              <p className="px-2 py-6 text-ink-soft">Szukam…</p>
            ) : results.length === 0 ? (
              <p className="px-2 py-6 text-ink-soft">Nic nie znaleźliśmy dla „{text}”. Spróbuj krótszego słowa, np. „fotel”.</p>
            ) : (
              <>
                <ul ref={list}>
                  {results.slice(0, SHOWN).map((item) => (
                    <li key={item.id}>
                      <Link
                        className="flex items-center gap-4 rounded-xl px-2 py-2.5 outline-none hover:bg-stage/70 focus-visible:bg-stage"
                        href={item.href}
                        onClick={close}
                      >
                        <span className="relative aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-lg bg-stage">
                          {item.imageUrl && <Photo alt="" className="packshot" fill sizes="80px" src={item.imageUrl} />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 leading-snug font-medium">{item.title}</span>
                          <span className="text-sm text-ink-soft">{item.category}</span>
                        </span>
                        <span className={cn('tabular shrink-0 text-[0.9375rem]', item.regular !== null && 'font-medium text-accent')}>
                          {item.from && <span className="text-ink-soft">od </span>}
                          {formatPLN(item.price)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {results.length > SHOWN && (
                  <Link className="group mt-2 flex items-center justify-center gap-2 rounded-xl py-3.5 text-[0.9375rem] font-medium hover:bg-stage/70" href={resultsHref} onClick={close}>
                    Pokaż wszystkie ({results.length})
                    <ArrowRight aria-hidden="true" className="transition-transform duration-200 ease-out group-hover:translate-x-1" size={16} strokeWidth={1.75} />
                  </Link>
                )}
              </>
            )}
          </div>
          <p aria-live="polite" className="sr-only">
            {text.length >= 2 && catalog ? `${results.length} ${plural(results.length, 'produkt', 'produkty', 'produktów')}` : ''}
          </p>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
