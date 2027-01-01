import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { Photo } from '@/components/ui/Photo'
import { PrintButton } from '@/components/product/PrintButton'
import { DefinitionRows, FillingTable, Paragraphs, ProductDrawings, resolveManufacturer } from '@/components/product/ProductDetails'
import { RichText, hasRichText } from '@/components/ui/RichText'
import { availableVariants, primaryImage, productPath } from '@/lib/catalog'
import { configOptions } from '@/lib/configurator'
import { ESTIMATED_NOTE, dimensionRows, drawingSize, fillingRows, furnitureKind, isEstimated, paragraphs } from '@/lib/productInfo'
import { getProductBySlug, getProducts, getSettings } from '@/lib/queries'
import { absoluteUrl } from '@/lib/site'
import { noOrphans } from '@/lib/typography'

/**
 * Karta produktu: wszystko o meblu na jednej stronie, do wydruku albo zapisania jako PDF.
 * Powstaje z tych samych pól panelu co strona produktu — nie trzeba jej osobno uzupełniać.
 */

export async function generateStaticParams() {
  const products = await getProducts()
  return products.map((product) => ({ slug: product.slug }))
}

export async function generateMetadata({ params }: PageProps<'/produkt/[slug]/karta'>): Promise<Metadata> {
  const { slug } = await params
  const product = await getProductBySlug(slug)
  if (!product) return { title: 'Nie znaleziono produktu' }
  // Karta powtarza treść strony produktu, więc w wyszukiwarce ma być tylko ta druga.
  return { title: `Karta produktu — ${product.title}`, robots: { index: false, follow: true }, alternates: { canonical: productPath(product) } }
}

function Section({ title, children, wide = false }: { title: string; children: ReactNode; wide?: boolean }) {
  return (
    <section className={`break-inside-avoid border-t border-line pt-5 ${wide ? 'md:col-span-2 print:col-span-2' : ''}`}>
      <h2 className="display-4 mb-3">{title}</h2>
      {children}
    </section>
  )
}

export default async function ProductSheetPage({ params }: PageProps<'/produkt/[slug]/karta'>) {
  const { slug } = await params
  const [product, settings] = await Promise.all([getProductBySlug(slug), getSettings()])
  if (!product) notFound()

  const image = primaryImage(product)
  const dimensions = dimensionRows(product.dimensions, furnitureKind(product), product.sizes)
  const drawing = drawingSize(product)
  const fillings = fillingRows(product)
  const options = configOptions(product)
  const colors = availableVariants(product).map((variant) => [variant.name, variant.fabric].filter(Boolean).join(' · '))
  const specs = (product.specs ?? []).filter((spec) => spec.label && spec.value)
  const manufacturer = resolveManufacturer(product, settings)

  return (
    <article className="sheet shell pt-6 pb-20 md:pt-10 print:p-0">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link className="link-line text-sm font-medium" href={productPath(product)}>
          Wróć do produktu
        </Link>
        <PrintButton />
      </div>

      <header className="grid items-center gap-8 md:grid-cols-2 print:grid-cols-2 print:gap-6">
        <div>
          <p className="eyebrow">{settings.storeName?.trim() || 'VELURO'} · Karta produktu</p>
          <h1 className="display-2 mt-3 print:text-[2rem]">{noOrphans(product.title)}</h1>
          {product.shortDescription && <p className="mt-4 max-w-[46ch] text-ink-soft">{noOrphans(product.shortDescription)}</p>}
          <p className="mt-4 text-sm text-ink-soft">
            Aktualna cena i dostępność:
            <br />
            <span className="break-all text-ink">{absoluteUrl(productPath(product)).replace(/^https?:\/\//, '')}</span>
          </p>
        </div>
        {image?.url && (
          <div className="stage aspect-[4/3] print:bg-white">
            <Photo
              alt={image.alt?.trim() || product.title}
              className="packshot"
              fill
              loading="eager"
              quality={85}
              sizes="(min-width: 768px) 46vw, 92vw"
              src={image.url}
            />
          </div>
        )}
      </header>

      <div className="mt-10 grid gap-x-12 gap-y-9 md:grid-cols-2 print:mt-6 print:grid-cols-2 print:gap-x-8 print:gap-y-4">
        {dimensions.length > 0 && (
          <Section title="Wymiary">
            <DefinitionRows rows={dimensions} />
            {isEstimated(product) && !drawing && <p className="mt-3 text-sm text-ink-soft">{noOrphans(ESTIMATED_NOTE)}</p>}
          </Section>
        )}
        {drawing && (
          <Section title="Szkic z wymiarami">
            <ProductDrawings className="rounded-xl bg-stage/60 px-3 pt-2 pb-3 print:bg-transparent print:p-0" product={product} />
          </Section>
        )}

        {fillings.length > 0 && (
          <Section title="Wypełnienie" wide>
            <FillingTable rows={fillings} />
          </Section>
        )}
        {product.materials?.trim() && (
          <Section title="Materiały">
            <Paragraphs text={product.materials} />
          </Section>
        )}

        {specs.length > 0 && (
          <Section title="Dane techniczne">
            <DefinitionRows rows={specs.map((spec) => ({ label: spec.label, value: spec.value }))} />
          </Section>
        )}

        {(colors.length > 0 || options.fabrics.length > 0) && (
          <Section title="Kolory i tkaniny">
            <DefinitionRows
              rows={[
                ...(colors.length > 0 ? [{ label: colors.length > 1 ? 'Kolory ze zdjęć' : 'Kolor ze zdjęć', value: colors.join(', ') }] : []),
                ...(options.fabrics.length > 0 ? [{ label: 'Tkaniny do wyboru', value: options.fabrics.map((fabric) => fabric.name).join(', ') }] : []),
                ...(options.legs.length > 0 ? [{ label: 'Nóżki', value: options.legs.map((leg) => leg.name).join(', ') }] : []),
                ...(options.sideChoice ? [{ label: 'Szezlong', value: 'po lewej albo po prawej' }] : []),
              ]}
            />
          </Section>
        )}

        {hasRichText(product.description) && (
          <Section title="Opis" wide>
            <RichText data={product.description} />
          </Section>
        )}

        {paragraphs(product.care).length > 0 && (
          <Section title="Czyszczenie">
            <Paragraphs text={product.care ?? ''} />
          </Section>
        )}
        {paragraphs(product.usage).length > 0 && (
          <Section title="Użytkowanie">
            <Paragraphs text={product.usage ?? ''} />
          </Section>
        )}

        {(manufacturer || product.safetyInfo?.trim()) && (
          <Section title="Producent i bezpieczeństwo" wide>
            {manufacturer && (
              <p className="text-ink-soft">
                <span className="font-medium text-ink">{manufacturer.name}</span>
                {[manufacturer.address, manufacturer.email].filter(Boolean).map((line) => (
                  <span key={line}>, {line}</span>
                ))}
              </p>
            )}
            {product.safetyInfo?.trim() && (
              <div className="mt-3">
                <Paragraphs text={product.safetyInfo} />
              </div>
            )}
          </Section>
        )}
      </div>
    </article>
  )
}
