'use client'

import { Popover } from '@base-ui/react/popover'
import { Check, ChevronDown, X } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { cn } from '@/lib/cn'
import type { FacetView } from '@/lib/listing'

type Props = {
  facet: FacetView
  /** Adres listy po wybraniu każdej z opcji. */
  hrefs: Record<string, string>
  /** Adres listy bez tego filtra. */
  clearHref: string
}

/** Filtr rozwijany nad listą produktów. Opcje to zwykłe odnośniki, więc wynik można wysłać komuś linkiem. */
export function FacetMenu({ facet, hrefs, clearHref }: Props) {
  const [open, setOpen] = useState(false)
  const active = facet.options.find((option) => option.value === facet.active)

  return (
    <Popover.Root onOpenChange={setOpen} open={open}>
      <span className={cn('inline-flex h-9 items-center rounded-full text-[0.8125rem] font-medium', active ? 'bg-ink text-paper' : 'bg-stage text-ink')}>
        <Popover.Trigger
          className={cn(
            'btn h-9 gap-1.5 text-[0.8125rem]',
            active ? 'pr-1 pl-3.5' : 'px-3.5 hover:bg-[#e2dcd2]',
          )}
        >
          {active ? `${facet.label}: ${active.label}` : facet.label}
          {!active && <ChevronDown aria-hidden="true" className={cn('transition-transform duration-200 ease-out', open && 'rotate-180')} size={14} strokeWidth={1.75} />}
        </Popover.Trigger>
        {active && (
          <Link aria-label={`Usuń filtr: ${facet.label}`} className="grid size-9 place-items-center rounded-full" href={clearHref} scroll={false}>
            <X aria-hidden="true" size={14} strokeWidth={2} />
          </Link>
        )}
      </span>
      <Popover.Portal>
        <Popover.Positioner align="start" className="z-50" sideOffset={8}>
          <Popover.Popup className="menu-popup min-w-56 p-1.5">
            <Popover.Title className="sr-only">{facet.label}</Popover.Title>
            <ul>
              {facet.options.map((option) => {
                const selected = option.value === facet.active
                return (
                  <li key={option.value}>
                    <Link
                      aria-current={selected ? 'true' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2.5 text-[0.9375rem] outline-none hover:bg-stage focus-visible:bg-stage',
                        option.count === 0 && !selected && 'pointer-events-none text-ink-faint',
                      )}
                      href={selected ? clearHref : (hrefs[option.value] ?? clearHref)}
                      onClick={() => setOpen(false)}
                      scroll={false}
                    >
                      <span className="flex-1">{option.label}</span>
                      {selected ? <Check aria-hidden="true" size={16} strokeWidth={2} /> : <span className="tabular text-sm text-ink-soft">{option.count}</span>}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}
