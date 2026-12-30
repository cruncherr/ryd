'use client'

import { useDocumentInfo } from '@payloadcms/ui'

/** Przejście z karty w panelu do gotowego rysunku — tak, jak widzi go pracownik. */
export function WorkshopLink() {
  const { id } = useDocumentInfo()
  if (!id) return null
  return (
    <a href={`/praca/meble/${id}`} rel="noreferrer" style={{ marginRight: 16, textDecoration: 'underline' }} target="_blank">
      Zobacz rysunek
    </a>
  )
}
