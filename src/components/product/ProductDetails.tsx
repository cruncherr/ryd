import Link from 'next/link'

import { Accordion, type AccordionItem } from '@/components/ui/Accordion'
import { RichText, hasRichText } from '@/components/ui/RichText'
import { shippingCostFor } from '@/lib/cart/totals'
import { deliverySizeOf } from '@/lib/catalog'
import { LEGAL_SLUGS } from '@/lib/constants'
import { formatPLN } from '@/lib/money'
import { ESTIMATED_NOTE, dimensionRows, drawingSize, fillingRows, furnitureKind, hasFrontView, paragraphs, type FillingRow, type InfoRow } from '@/lib/productInfo'
import { noOrphans } from '@/lib/typography'
import type { Product, Setting, ShippingMethod } from '@/payload-types'

import { DimensionDrawing, FrontDrawing } from './DimensionDrawing'

export function DefinitionRows({ rows }: { rows: InfoRow[] }) {
  return (
    <dl className="max-w-xl">
      {rows.map((row) => (
        <div className="flex justify-between gap-6 border-b border-line py-3 last:border-b-0" key={row.label}>
          <dt className="text-ink-soft">{row.label}</dt>
          <dd className="tabular text-right font-medium">{noOrphans(row.value)}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Paragraphs({ text }: { text: string }) {
  return (
    <div className="grid max-w-[66ch] gap-3 text-ink-soft">
      {paragraphs(text).map((line, index) => (
        <p key={index}>{noOrphans(line)}</p>
      ))}
    </div>
  )
}

/** Wypełnienie poszczególnych elementów: rodzaj pianki lub sprężyn i gęstość. */
export function FillingTable({ rows }: { rows: FillingRow[] }) {
  const withDensity = rows.some((row) => row.density)
  return (
    <table className="w-full max-w-xl border-collapse text-left">
      <thead>
        <tr className="border-b border-line text-sm text-ink-soft">
          <th className="py-2 pr-4 font-normal" scope="col">Element</th>
          <th className="py-2 pr-4 font-normal" scope="col">Wypełnienie</th>
          {withDensity && <th className="py-2 text-right font-normal" scope="col">Gęstość</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr className="border-b border-line align-baseline last:border-b-0" key={index}>
            <th className="py-3 pr-4 font-normal text-ink-soft" scope="row">{row.part}</th>
            <td className="py-3 pr-4 font-medium">{noOrphans(row.material)}</td>
            {withDensity && <td className="tabular py-3 text-right font-medium whitespace-nowrap">{row.density ?? '—'}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** Szkice z wymiarami: rzut z góry, a gdy znamy wysokości elementów — także widok z przodu. */
export function ProductDrawings({ product, className }: { product: Product; className?: string }) {
  const size = drawingSize(product)
  if (!size) return null
  const bed = furnitureKind(product) === 'bed'
  const corner = Boolean(product.sideChoice || size.chaiseWidth || size.bodyDepth)
  const side = product.defaultSide === 'left' ? 'left' : 'right'
  return (
    <div className={className}>
      <DimensionDrawing bed={bed} corner={corner} side={side} size={size} />
      {!bed && hasFrontView(size) && <FrontDrawing corner={corner} side={side} size={size} />}
      {(size.approximate || size.estimated) && (
        <p className="mt-1 px-2 text-center text-[0.8125rem] text-ink-soft">{noOrphans(size.estimated ? ESTIMATED_NOTE : 'Wymiary z „ok.” są orientacyjne i mogą różnić się o kilka centymetrów.')}</p>
      )}
    </div>
  )
}

/** Producent do informacji wymaganej przez przepisy o bezpieczeństwie produktów (GPSR). */
export function resolveManufacturer(
  product: Product,
  settings: Setting,
): { name: string; address?: string | null; email?: string | null } | null {
  if (product.manufacturer?.name) {
    return {
      name: product.manufacturer.name,
      address: product.manufacturer.address,
      email: product.manufacturer.email,
    }
  }

  const manufacturer = settings.manufacturer
  if (manufacturer?.sameAsSeller) {
    const company = settings.company
    if (!company?.legalName) return null
    const cityLine = [company.postalCode, company.city].filter(Boolean).join(' ')
    return {
      name: company.legalName,
      address: [company.street, cityLine].filter(Boolean).join(', '),
      email: settings.contact?.email,
    }
  }

  if (manufacturer?.name) {
    return { name: manufacturer.name, address: manufacturer.address, email: manufacturer.email }
  }
  return null
}

type Props = {
  product: Product
  settings: Setting
  shippingMethods: ShippingMethod[]
}

export function ProductDetails({ product, settings, shippingMethods }: Props) {
  const items: AccordionItem[] = []
  const open: string[] = []

  if (hasRichText(product.description)) {
    items.push({ value: 'opis', title: 'Opis', content: <RichText data={product.description} /> })
    open.push('opis')
  }

  // Przy materacu najważniejsze są warstwy i twardość, a rozmiar klient wybrał już wyżej.
  const mattress = Boolean(product.sizes?.length)
  const dimensions = dimensionRows(product.dimensions, furnitureKind(product), product.sizes)
  const drawing = drawingSize(product)
  if (dimensions.length > 0) {
    items.push({
      value: 'wymiary',
      title: 'Wymiary',
      content: (
        <div className={drawing ? 'grid items-start gap-8 md:grid-cols-2' : undefined}>
          <DefinitionRows rows={dimensions} />
          {drawing && <ProductDrawings className="rounded-xl bg-stage/60 px-3 pt-2 pb-3 max-md:order-first" product={product} />}
        </div>
      ),
    })
    if (!mattress) open.push('wymiary')
  }

  const specs = (product.specs ?? []).filter((spec) => spec.label && spec.value)
  if (specs.length > 0) {
    items.push({
      value: 'dane',
      title: 'Dane techniczne',
      content: <DefinitionRows rows={specs.map((spec) => ({ label: spec.label, value: spec.value }))} />,
    })
    if (mattress) open.push('dane')
  }

  const fillings = fillingRows(product)
  if (fillings.length > 0 || product.materials?.trim()) {
    items.push({
      value: 'materialy',
      title: fillings.length > 0 ? 'Wypełnienie i materiały' : 'Materiały',
      content: (
        <div className="grid gap-6">
          {fillings.length > 0 && <FillingTable rows={fillings} />}
          {product.materials?.trim() && <Paragraphs text={product.materials} />}
        </div>
      ),
    })
    if (mattress) open.push('materialy')
  }

  if (product.care?.trim() || product.usage?.trim()) {
    items.push({
      value: 'pielegnacja',
      title: product.usage?.trim() ? 'Czyszczenie i użytkowanie' : 'Czyszczenie',
      content: (
        <div className="grid gap-6 md:grid-cols-2 md:gap-10">
          {[
            { title: 'Czyszczenie', text: product.care },
            { title: 'Użytkowanie', text: product.usage },
          ].map(
            (part) =>
              part.text?.trim() && (
                <div key={part.title}>
                  <h3 className="mb-2 font-medium">{part.title}</h3>
                  <Paragraphs text={part.text} />
                </div>
              ),
          )}
        </div>
      ),
    })
  }

  const deliveries = shippingMethods.flatMap((method) => {
    const cost = shippingCostFor(method, deliverySizeOf(product))
    return cost === null ? [] : [{ method, cost }]
  })
  items.push({
    value: 'dostawa',
    title: 'Dostawa i zwroty',
    content: (
      <div className="grid max-w-[66ch] gap-4 text-ink-soft">
        {deliveries.length > 0 && (
          <ul className="grid gap-2">
            {deliveries.map(({ method, cost }) => (
              <li className="flex flex-wrap justify-between gap-x-6 text-ink" key={method.id}>
                <span>
                  {method.name}
                  {method.deliveryTime ? <span className="text-ink-soft"> · {method.deliveryTime}</span> : null}
                </span>
                <span className="tabular font-medium">{cost > 0 ? formatPLN(cost) : 'bezpłatnie'}</span>
              </li>
            ))}
          </ul>
        )}
        {deliveries.length > 0 && <p>{noOrphans('To cena jednego transportu za całe zamówienie, bez względu na liczbę produktów. Nie jest wliczona w cenę produktu.')}</p>}
        <p>
          {noOrphans('Szczegóły znajdziesz na stronach ')}
          <Link className="text-ink underline decoration-1 underline-offset-[3px]" href={`/${LEGAL_SLUGS.delivery}`}>
            Dostawa i płatności
          </Link>
          {' oraz '}
          <Link className="text-ink underline decoration-1 underline-offset-[3px]" href={`/${LEGAL_SLUGS.returns}`}>
            Zwroty i reklamacje
          </Link>
          .
        </p>
      </div>
    ),
  })

  if (mattress) {
    const order = ['opis', 'materialy', 'dane', 'wymiary']
    const rank = (item: AccordionItem) => (order.includes(item.value) ? order.indexOf(item.value) : order.length)
    items.sort((a, b) => rank(a) - rank(b))
  }

  const manufacturer = resolveManufacturer(product, settings)
  if (manufacturer || product.safetyInfo?.trim()) {
    items.push({
      value: 'producent',
      title: 'Producent i bezpieczeństwo',
      content: (
        <div className="grid max-w-[66ch] gap-4 text-ink-soft">
          {manufacturer && (
            <p>
              <span className="font-medium text-ink">{manufacturer.name}</span>
              {manufacturer.address ? (
                <>
                  <br />
                  {manufacturer.address}
                </>
              ) : null}
              {manufacturer.email ? (
                <>
                  <br />
                  <a className="underline decoration-1 underline-offset-[3px]" href={`mailto:${manufacturer.email}`}>
                    {manufacturer.email}
                  </a>
                </>
              ) : null}
            </p>
          )}
          {product.safetyInfo?.trim() && <Paragraphs text={product.safetyInfo} />}
        </div>
      ),
    })
  }

  return <Accordion defaultOpen={open} items={items} />
}
