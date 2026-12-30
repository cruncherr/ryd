'use client'

import { Printer } from 'lucide-react'

import { Button } from '@/components/ui/Button'

export function PrintButton() {
  return (
    <Button onClick={() => window.print()} variant="secondary">
      <Printer aria-hidden="true" size={17} strokeWidth={1.75} />
      Drukuj lub zapisz PDF
    </Button>
  )
}
