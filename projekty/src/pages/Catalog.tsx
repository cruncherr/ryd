import Link from '@/lib/nav'

import { CompanyForm } from '@/components/CompanyForm'
import { CatalogForm } from '@/components/CatalogForm'
import { loadCatalog, loadCompany } from '@/lib/store'


export default async function CatalogPage() {
  const [catalog, company] = await Promise.all([loadCatalog(), loadCompany()])
  return (
    <>
      <Link className="inline-flex min-h-9 items-center text-sm text-ink-soft underline underline-offset-4" href="/">
        Wszystkie projekty
      </Link>
      <h1 className="display-3">Cennik i producenci</h1>
      <p className="mt-2 mb-8 max-w-[65ch] text-ink-soft">Wpisz ceny netto, które płacisz. Zmiana działa w nowych projektach; w starych pobierzesz ją przyciskiem przy wycenie, więc wydane oferty się nie zmienią.</p>
      <CatalogForm catalog={catalog} />
      <CompanyForm company={company} />
    </>
  )
}
