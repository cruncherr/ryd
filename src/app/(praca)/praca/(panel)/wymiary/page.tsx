import { Rotate3d } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { MeasuresForm } from '@/components/office/MeasuresForm'
import { EmptyState } from '@/components/production/Work'
import { ProductImage } from '@/components/ui/ProductImage'
import { asCategory, primaryImage } from '@/lib/catalog'
import { model3dOf } from '@/lib/models3d'
import { loadModelled, loadUnmeasured, SLEEPING } from '@/lib/office/measures'
import { proposedMeasures } from '@/lib/office/proposedMeasures'
import { getPayloadClient } from '@/lib/payload'
import { requireOwner } from '@/lib/production/session'

export const metadata: Metadata = { title: 'Modele 3D i wymiary' }

export default async function MeasuresPage() {
  await requireOwner()
  const payload = await getPayloadClient()
  const [products, models] = await Promise.all([loadUnmeasured(payload), loadModelled(payload)])
  return (
    <>
      <h1 className="display-3">Modele 3D i wymiary</h1>
      <h2 className="display-4 mt-8">Do zatwierdzenia</h2>
      <p className="mt-2 max-w-[62ch] text-ink-soft">
        Te modele są już w sklepie z ceną i zdjęciami, ale klient nie może ich jeszcze zamówić. Propozycje wymiarów są wpisane: część z Twoich dokumentów, część z podobnych mebli. Sprawdź je z miarką, popraw, jeśli trzeba, i zatwierdź, a od razu będzie można kupić mebel.
      </p>
      {products.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="Komplet">Każdy mebel w sklepie ma wymiary.</EmptyState>
        </div>
      ) : (
        <ul className="mt-8 grid gap-4 lg:grid-cols-2">
          {products.map((product) => {
            const slug = asCategory(product.category)?.slug ?? ''
            return (
              <li className="rounded-[var(--radius-panel)] border border-line bg-surface p-4 sm:p-5" key={product.id}>
                <div className="flex items-center gap-4">
                  <div className="stage aspect-[4/3] w-32 shrink-0 sm:w-40">
                    <ProductImage alt="" media={primaryImage(product)} sizes="160px" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-lg font-medium text-balance">{product.title}</h3>
                    {model3dOf(product.slug) && (
                      <Link className="mt-1.5 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline" href={`/praca/wymiary/${product.slug}`}>
                        <Rotate3d aria-hidden="true" size={17} strokeWidth={1.75} />
                        Otwórz model 3D
                      </Link>
                    )}
                  </div>
                </div>
                <MeasuresForm bed={slug === 'lozka'} id={product.id} proposed={proposedMeasures(product.slug)} sleeping={SLEEPING.includes(slug)} title={product.title} />
              </li>
            )
          })}
        </ul>
      )}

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
