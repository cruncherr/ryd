'use client'

import { CalendarDays, ClipboardCheck, ClipboardList, LayoutGrid, ListChecks, Ruler, Wallet, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { isOfficePath } from '@/components/office/OfficeNav'
import { cn } from '@/lib/cn'

type Item = { href: string; label: string; icon: LucideIcon }

const WORKER: Item[] = [
  { href: '/praca', label: 'Mój dzień', icon: ClipboardCheck },
  { href: '/praca/zadania', label: 'Zadania', icon: ClipboardList },
  { href: '/praca/meble', label: 'Rysunki', icon: Ruler },
  { href: '/praca/rozliczenie', label: 'Rozliczenie', icon: Wallet },
]

/** Pięć stron na co dzień; pozostałe są na pulpicie. */
const OWNER: Item[] = [
  { href: '/praca/pulpit', label: 'Pulpit', icon: LayoutGrid },
  { href: '/praca/plan', label: 'Plan', icon: ListChecks },
  { href: '/praca/kalendarz', label: 'Kalendarz', icon: CalendarDays },
  { href: '/praca/zatwierdzanie', label: 'Dni pracy', icon: ClipboardCheck },
  { href: '/praca/biuro', label: 'Biuro', icon: Wallet },
]

/** Na telefonie pasek przy dolnej krawędzi, pod kciukiem; na komputerze zwykłe menu u góry. */
export function Nav({ role }: { role: 'employee' | 'owner' }) {
  const pathname = usePathname()
  return (
    <nav
      aria-label="Panel pracy"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] md:static md:border-0 md:bg-transparent md:pb-0 print:hidden"
    >
      <ul className="flex md:gap-1">
        {(role === 'owner' ? OWNER : WORKER).map(({ href, label, icon: Icon }) => {
          const current = href === '/praca' ? pathname === href : href === '/praca/biuro' ? isOfficePath(pathname) : pathname.startsWith(href)
          return (
            <li className="min-w-0 flex-1 md:flex-none" key={href}>
              <Link
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'pressable flex min-h-15 flex-col items-center justify-center gap-1 px-1 text-[0.75rem] font-medium md:min-h-11 md:flex-row md:gap-2 md:rounded-full md:px-4 md:text-[0.9375rem]',
                  current ? 'text-ink md:bg-ink md:text-paper' : 'text-ink-soft hover:text-ink',
                )}
                href={href}
              >
                <Icon aria-hidden="true" className="md:hidden" size={21} strokeWidth={current ? 2.1 : 1.6} />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
