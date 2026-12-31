import type { Metadata } from 'next'
import Link from 'next/link'

import { CatalogForm } from '@/components/projects/CatalogForm'
import { getPayloadClient } from '@/lib/payload'
import { requireOwner } from '@/lib/production/session'
import { loadCatalog } from '@/lib/projects/store'

export const metadata: Metadata = { title: 'Cennik mebli na wymiar' }

export default async function CatalogPage() {
  await requireOwner()
  const catalog = await loadCatalog(await getPayloadClient())
  return (
    <>
      <Link className="inline-flex min-h-9 items-center text-sm text-ink-soft underline underline-offset-4" href="/praca/projekty">
        Wszystkie projekty
      </Link>
      <h1 className="display-3">Cennik mebli na wymiar</h1>
      <p className="mt-2 mb-8 max-w-[65ch] text-ink-soft">Wpisz ceny netto, które płacisz. Zmiana działa w nowych projektach; w starych pobierzesz ją przyciskiem przy wycenie, więc wydane oferty się nie zmienią.</p>
      <CatalogForm catalog={catalog} />
    </>
  )
}
