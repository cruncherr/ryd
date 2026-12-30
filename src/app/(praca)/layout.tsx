import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'

import { Toaster } from '@/components/layout/Toaster'

import '../(frontend)/globals.css'

/** Panel pracowników i właściciela. Osobny układ: bez menu sklepu, koszyka i statystyk, zawsze poza wyszukiwarką. */

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: { default: 'Panel pracy', template: '%s · Panel pracy' },
  robots: { index: false, follow: false },
  referrer: 'same-origin',
  formatDetection: { telephone: false },
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#f6f3ee', colorScheme: 'light' }

export default function WorkLayout({ children }: { children: ReactNode }) {
  return (
    <html data-scroll-behavior="smooth" lang="pl">
      <body className="flex min-h-svh flex-col">
        {children}
        <Toaster />
      </body>
    </html>
  )
}
