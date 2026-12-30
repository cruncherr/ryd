'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { cn } from '@/lib/cn'

const PAGES = [
  { href: '/praca/biuro', label: 'Miesiąc' },
  { href: '/praca/wyplaty', label: 'Wypłaty' },
  { href: '/praca/faktury', label: 'Faktury' },
  { href: '/praca/rozliczenie', label: 'Praca' },
  { href: '/praca/zgloszenia', label: 'Zgłoszenia' },
]

export const isOfficePath = (pathname: string): boolean => PAGES.some(({ href }) => pathname.startsWith(href))

/** Strony biura. Widzi je tylko właściciel. */
export function OfficeNav() {
  const pathname = usePathname()
  return (
    <nav aria-label="Biuro" className="mb-7 border-b border-line print:hidden">
      <ul className="-mb-px flex flex-wrap gap-x-3.5 sm:gap-x-6">
        {PAGES.map(({ href, label }) => {
          const current = pathname.startsWith(href)
          return (
            <li key={href}>
              <Link
                aria-current={current ? 'page' : undefined}
                className={cn('flex min-h-11 items-center border-b-2 text-sm font-medium sm:text-[0.9375rem]', current ? 'border-ink text-ink' : 'border-transparent text-ink-soft hover:text-ink')}
                href={href}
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
