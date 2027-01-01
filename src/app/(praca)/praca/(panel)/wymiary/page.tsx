import { Rotate3d } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { MeasuresForm } from '@/components/office/MeasuresForm'
import { EmptyState } from '@/components/production/Work'
import { ProductImage } from '@/components/ui/ProductImage'
import { asCategory, primaryImage } from '@/lib/catalog'
import { model3dOf } from '@/lib/models3d'
import { loadEstimated, loadModelled, loadUnmeasured, SLEEPING } from '@/lib/office/measures'
import { proposedMeasures } from '@/lib/office/proposedMeasures'
import { getPayloadClient } from '@/lib/payload'
import { requireOwner } from '@/lib/production/session'
import type { Product } from '@/payload-types'

export const metadata: Metadata = { title: 'Modele 3D i wymiary' }

/** Meble z formularzem wymiarów, pogrupowane tak jak w sklepie. */
function MeasureList({ products }: { products: Product[] }) {
  const groups = new Map<string, Product[]>()
  for (const product of products) {
    const name = asCategory(product.category)?.title ?? 'Pozostałe'
    groups.set(name, [...(groups.get(name) ?? []), product])
  }
  return [...groups].map(([category, items]) => (
    <section aria-label={category} className="mt-7" key={category}>
      <h3 className="font-medium">
        {category} <span className="tabular font-normal text-ink-soft">({items.length})</span>
      </h3>
      <ul className="mt-3 grid gap-4 lg:grid-cols-2">
        {items.map((product) => {
          const slug = asCategory(product.category)?.slug ?? ''
          const proposed = proposedMeasures(product.slug)
          const measured = Boolean(product.dimensions?.width)
          return (
            <li className="rounded-[var(--radius-panel)] border border-line bg-surface p-4 sm:p-5" key={product.id}>
              <div className="flex items-center gap-4">
                <div className="stage aspect-[4/3] w-32 shrink-0 sm:w-40">
                  <ProductImage alt="" media={primaryImage(product)} sizes="160px" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-lg font-medium text-balance">{product.title}</h4>
                  {model3dOf(product.slug) && (
                    <Link className="mt-1.5 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline" href={`/praca/wymiary/${product.slug}`}>
                      <Rotate3d aria-hidden="true" size={17} strokeWidth={1.75} />
                      Otwórz model 3D
                    </Link>
                  )}
                </div>
              </div>
              <MeasuresForm basis={proposed?.basis} bed={slug === 'lozka'} id={product.id} known={measured ? product.dimensions : proposed} sleeping={SLEEPING.includes(slug)} title={product.title} />
            </li>
          )
        })}
      </ul>
    </section>
  ))
}

export default async function MeasuresPage() {
  await requireOwner()
  const payload = await getPayloadClient()
  const [missing, estimated, models] = await Promise.all([loadUnmeasured(payload), loadEstimated(payload), loadModelled(payload)])
  return (
    <>
      <h1 className="display-3">Modele 3D i wymiary</h1>
      {missing.length > 0 && (
        <section aria-labelledby="brakujace" className="mt-8">
          <h2 className="display-4" id="brakujace">
            Bez wymiarów
          </h2>
          <p className="mt-2 max-w-[62ch] text-ink-soft">Tych mebli klient nie może jeszcze kupić. Wpisz wymiary, a od razu trafią do sprzedaży.</p>
          <MeasureList products={missing} />
        </section>
      )}
      <section aria-labelledby="orientacyjne" className="mt-8">
        <h2 className="display-4" id="orientacyjne">
          Do zmierzenia
        </h2>
        {estimated.length === 0 ? (
          <div className="mt-5">
            <EmptyState title="Komplet">Każdy mebel w sklepie ma dokładne wymiary.</EmptyState>
          </div>
        ) : (
          <>
            <p className="mt-2 max-w-[62ch] text-ink-soft">
              Te meble są już w sprzedaży, ale ich wymiary mają „ok.”. Klient wie, że potwierdzisz je przed realizacją i że może wtedy zrezygnować bez kosztów. Zmierz mebel, popraw liczby i zapisz, a „ok.” zniknie.
            </p>
            <MeasureList products={estimated} />
          </>
        )}
      </section>

      <section aria-labelledby="modele" className="mt-12">
        <h2 className="display-4" id="modele">
          Wszystkie modele 3D
        </h2>
        <p className="mt-2 max-w-[62ch] text-ink-soft">Obracaj mebel, zmieniaj jego wymiary i tkaninę, a potem pobierz plik.</p>
        <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-4">
          {models.map((product) => (
            <li key={product.id}>
              <Link className="group block" href={`/praca/wymiary/${product.slug}`} prefetch={false}>
                <div className="stage aspect-[4/3]">
                  <ProductImage alt="" media={primaryImage(product)} sizes="(min-width: 1024px) 220px, 45vw" />
                </div>
                <p className="mt-2 font-medium text-balance underline-offset-4 group-hover:underline">{product.title}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
