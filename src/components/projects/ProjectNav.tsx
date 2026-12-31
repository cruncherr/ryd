'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'

import { cn } from '@/lib/cn'

import { flushSave } from './saveGate'

const PAGES = [
  { path: '', label: 'Projekt 3D' },
  { path: '/zdjecia', label: 'Zdjęcia' },
  { path: '/rozpiska', label: 'Rozpiska' },
  { path: '/wycena', label: 'Wycena' },
  { path: '/zadania', label: 'Zadania' },
  { path: '/klient', label: 'Klient' },
]

export function ProjectNav({ id }: { id: number }) {
  const pathname = usePathname()
  const router = useRouter()
  const base = `/praca/projekty/${id}`
  return (
    <nav aria-label="Projekt" className="mb-6 border-b border-line print:hidden">
      <ul className="-mb-px flex flex-wrap gap-x-4 sm:gap-x-6">
        {PAGES.map(({ path, label }) => {
          const href = `${base}${path}`
          const current = pathname === href
          return (
            <li key={href}>
              <Link
                aria-current={current ? 'page' : undefined}
                className={cn('flex min-h-11 items-center border-b-2 text-sm font-medium sm:text-[0.9375rem]', current ? 'border-ink text-ink' : 'border-transparent text-ink-soft hover:text-ink')}
                href={href}
                onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
                  event.preventDefault()
                  void flushSave().then((saved) => saved && router.push(href))
                }}
              >
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
