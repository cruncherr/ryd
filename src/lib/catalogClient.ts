'use client'

import { CATALOG_URL, type CatalogIndex } from './catalogTypes'

let pending: Promise<CatalogIndex> | null = null

/** Pobiera skrócony katalog raz na wizytę; po błędzie następna próba pyta serwer od nowa. */
export function loadCatalog(): Promise<CatalogIndex> {
  pending ??= fetch(CATALOG_URL)
    .then((response) => {
      if (!response.ok) throw new Error(`Katalog: ${response.status}`)
      return response.json() as Promise<CatalogIndex>
    })
    .catch((error: unknown) => {
      pending = null
      throw error
    })
  return pending
}
