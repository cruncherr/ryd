'use client'

import { Copy } from 'lucide-react'
import { toast } from 'sonner'

/** Kopiuje jedną wartość do przelewu. Etykieta mówi co, bo na liście jest kilka takich przycisków. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  return (
    <button
      aria-label={`Kopiuj: ${label}`}
      className="icon-btn"
      onClick={() =>
        navigator.clipboard.writeText(value).then(
          () => toast(`Skopiowano: ${label}.`),
          () => toast.error('Przeglądarka nie pozwoliła skopiować.'),
        )
      }
      title="Kopiuj"
      type="button"
    >
      <Copy aria-hidden="true" size={17} strokeWidth={1.75} />
    </button>
  )
}
