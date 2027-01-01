import { ChevronLeft } from 'lucide-react'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { ModelEditor } from '@/components/office/ModelEditor'
import { asCategory, awaitsDimensions } from '@/lib/catalog'
import { fabricOption } from '@/lib/configurator'
import { model3dOf, modelSize } from '@/lib/models3d'
import { SLEEPING } from '@/lib/office/measures'
import { getPayloadClient } from '@/lib/payload'
import { isEstimated } from '@/lib/productInfo'
import { requireOwner } from '@/lib/production/session'

export const metadata: Metadata = { title: 'Model 3D' }

export default async function ModelPage({ params }: PageProps<'/praca/wymiary/[slug]'>) {
  await requireOwner()
  const { slug } = await params
  const model = model3dOf(slug)
  if (!model) notFound()
  const payload = await getPayloadClient()
  const [products, fabrics] = await Promise.all([
    payload.find({ collection: 'products', draft: true, depth: 1, limit: 1, where: { slug: { equals: slug } } }),
    payload.find({ collection: 'fabrics', depth: 1, pagination: false, sort: 'sortOrder', where: { active: { equals: true } } }),
  ])
  const product = products.docs[0]
  if (!product) notFound()
  const group = asCategory(product.category)?.slug ?? ''
  const { dimensions } = product
  return (
    <>
      <Link className="inline-flex items-center gap-1 text-sm text-ink-soft hover:text-ink" href="/praca/wymiary">
        <ChevronLeft aria-hidden="true" size={17} strokeWidth={1.75} />
        Modele 3D i wymiary
      </Link>
      <h1 className="display-3 mt-3">{product.title}</h1>
      <ModelEditor
        bed={group === 'lozka'}
        colors={(product.variants ?? []).map((variant, index) => ({ id: variant.id ?? String(index), name: variant.name, color: variant.swatchColor }))}
        fabrics={fabrics.docs.map(fabricOption).map(({ id, name, colors }) => ({ id, name, colors: colors.map((color) => ({ id: color.id, name: color.name, color: color.swatchColor, imageUrl: color.imageUrl })) }))}
        id={product.id}
        measured={!awaitsDimensions(product) && !isEstimated(product)}
        model={model}
        size={modelSize(model, dimensions)}
        sleep={{ width: dimensions?.sleepWidth ?? null, length: dimensions?.sleepLength ?? null }}
        sleeping={SLEEPING.includes(group)}
        slug={slug}
        title={product.title}
      />
    </>
  )
}
