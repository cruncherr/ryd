'use client'

import { Printer } from 'lucide-react'

import { buttonClass } from '@/components/ui/Button'

/** Okno drukowania przeglądarki — tam klient wybiera drukarkę albo „Zapisz jako PDF”. */
export function PrintButton() {
  return (
    <button className={buttonClass({ size: 'md' })} onClick={() => window.print()} type="button">
      <Printer aria-hidden="true" size={17} strokeWidth={1.75} />
      Drukuj lub zapisz PDF
    </button>
  )
}
