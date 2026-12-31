import { KitchenStart } from '@/components/KitchenStart'
import { loadCatalog } from '@/lib/store'

export default async function KitchenPage() {
  return (
    <>
      <h1 className="display-3">Kreator kuchni</h1>
      <p className="mt-2 mb-7 max-w-[60ch] text-ink-soft">Podaj wymiary zabudowy i napisz, czego oczekujesz. Kuchnia ułoży się sama, a potem poprawisz ją zwykłym zdaniem.</p>
      <KitchenStart catalog={await loadCatalog()} />
    </>
  )
}
