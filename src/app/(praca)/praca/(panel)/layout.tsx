import { LogOut } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { Logo } from '@/components/brand/Logo'
import { Nav } from '@/components/production/Nav'
import { logout } from '@/lib/production/actions'
import { requireViewer } from '@/lib/production/session'

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const viewer = await requireViewer()
  return (
    <>
      <header className="border-b border-line print:hidden">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-1 px-5 py-3">
          <Link aria-label="Panel pracy VELURO" className="flex min-h-11 items-center" href="/praca">
            <Logo className="h-3.5 w-auto text-brand" name="VELURO" />
          </Link>
          <div className="md:order-2 md:ml-auto max-md:ml-auto flex min-w-0 items-center gap-1 text-sm">
            <span className="max-w-40 truncate text-ink-soft">{viewer.name}</span>
            {viewer.role === 'owner' ? (
              <Link className="ml-2 inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="/admin" prefetch={false}>
                Panel sklepu
              </Link>
            ) : (
              <form action={logout}>
                <button aria-label="Wyloguj się" className="icon-btn" title="Wyloguj się" type="submit">
                  <LogOut aria-hidden="true" size={19} strokeWidth={1.6} />
                </button>
              </form>
            )}
          </div>
          <Nav role={viewer.role} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pt-7 pb-28 md:pt-10 md:pb-20 print:max-w-none print:p-0">{children}</main>
    </>
  )
}
