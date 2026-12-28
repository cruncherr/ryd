import Link from 'next/link'

import { Accordion, type AccordionItem } from '@/components/ui/Accordion'
import { RichText, hasRichText } from '@/components/ui/RichText'
import { LEGAL_SLUGS } from '@/lib/constants'
import { asCategory } from '@/lib/catalog'
import { isMattress } from '@/lib/matching'
import { formatPLN } from '@/lib/money'
import { noOrphans } from '@/lib/typography'
import type { Product, Setting, ShippingMethod } from '@/payload-types'

import { DimensionDrawing, type DrawingSize } from './DimensionDrawing'

const cm = (value: number) => `${String(value).replace('.', ',')} cm`

function DefinitionRows({ rows }: { rows: Array<{ label: string; value: string }> }) {
  return (
    <dl className="max-w-xl">
      {rows.map((row) => (
        <div className="flex justify-between gap-6 border-b border-line py-3 last:border-b-0" key={row.label}>
          <dt className="text-ink-soft">{row.label}</dt>
          <dd className="tabular text-right font-medium">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function Paragraphs({ text }: { text: string }) {
  return (
    <div className="grid max-w-[66ch] gap-3 text-ink-soft">
      {text
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, index) => (
          <p key={index}>{noOrphans(line)}</p>
        ))}
    </div>
  )
}

/** Łóżko: rama jest tylko trochę większa od materaca i nie ma szezlonga — po tym je poznajemy, bez osobnego pola w panelu. */
export function isBed(product: Pick<Product, 'dimensions' | 'sideChoice'>): boolean {
  const size = product.dimensions
  if (!size?.width || !size.depth || !size.sleepWidth || !size.sleepLength || isMattress(product)) return false
  if (size.bodyDepth || size.chaiseWidth || product.sideChoice) return false
  const fits = (outer: number, mattress: number) => outer >= mattress && outer - mattress <= 60
  return fits(size.width, size.sleepWidth) && fits(size.depth, size.sleepLength)
}

/** Rzut z góry rysujemy dla sof, narożników i łóżek — krzesło czy stolik wyglądałyby na nim jak sofa. */
function drawingSize(product: Product): DrawingSize | null {
  const { dimensions } = product
  if (!dimensions?.width || !dimensions.depth || isMattress(product)) return null
  const slug = asCategory(product.category)?.slug ?? ''
  const drawable = Boolean(dimensions.sleepWidth || dimensions.bodyDepth || product.sideChoice) || ['sofy', 'narozniki', 'lozka'].includes(slug)
  if (!drawable) return null
  return { width: dimensions.width, depth: dimensions.depth, bodyDepth: dimensions.bodyDepth, chaiseWidth: dimensions.chaiseWidth }
}

/** Najważniejsze wymiary przy cenie: gabaryty i miejsce do spania. */
export function keyDimensions(product: Pick<Product, 'dimensions' | 'sideChoice'>): Array<{ label: string; value: string }> {
  const size = product.dimensions
  if (!size?.width || !size.depth) return []
  const join = (...values: number[]) => `${values.map((value) => String(value).replace('.', ',')).join(' × ')} cm`
  const lying = isBed(product) || isMattress(product)
  const rows = [{ label: lying ? 'Szer. × dł. × wys.' : 'Szer. × gł. × wys.', value: join(size.width, size.depth, ...(size.height ? [size.height] : [])) }]
  if (!size.height) rows[0]!.label = lying ? 'Szer. × dł.' : 'Szer. × gł.'
  if (size.sleepWidth && size.sleepLength && !isMattress(product)) {
    rows.push({ label: isBed(product) ? 'Materac' : 'Miejsce do spania', value: join(size.sleepWidth, size.sleepLength) })
  }
  return rows
}

export function dimensionRows(dimensions: Product['dimensions'], kind: 'bed' | 'mattress' | 'other' = 'other'): Array<{ label: string; value: string }> {
  if (!dimensions) return []
  const bed = kind === 'bed'
  const rows: Array<{ label: string; value: string }> = []
  const add = (label: string, value: number | null | undefined) => {
    if (typeof value === 'number' && value > 0) rows.push({ label, value: cm(value) })
  }
  add('Szerokość', dimensions.width)
  add(kind === 'other' ? 'Głębokość' : 'Długość', dimensions.depth)
  add(bed ? 'Wysokość zagłówka' : 'Wysokość', dimensions.height)
  add('Wysokość siedziska', dimensions.seatHeight)
  add('Głębokość siedziska', dimensions.seatDepth)
  if (dimensions.sleepWidth && dimensions.sleepLength && kind !== 'mattress') {
    rows.push({
      label: bed ? 'Rozmiar materaca' : 'Powierzchnia spania',
      value: `${String(dimensions.sleepWidth).replace('.', ',')} × ${cm(dimensions.sleepLength)}`,
    })
  }
  return rows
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

  const dimensions = dimensionRows(product.dimensions, isMattress(product) ? 'mattress' : isBed(product) ? 'bed' : 'other')
  const drawing = drawingSize(product)
  if (dimensions.length > 0) {
    items.push({
      value: 'wymiary',
      title: 'Wymiary',
      content: (
        <div className={drawing ? 'grid items-center gap-8 md:grid-cols-2' : undefined}>
          <DefinitionRows rows={dimensions} />
          {drawing && (
            <div className="rounded-xl bg-stage/60 px-3 pt-2 pb-3 max-md:order-first">
              <DimensionDrawing
                bed={isBed(product)}
                corner={Boolean(product.sideChoice)}
                side={product.defaultSide === 'left' ? 'left' : 'right'}
                size={drawing}
              />
            </div>
          )}
        </div>
      ),
    })
    open.push('wymiary')
  }

  const specs = (product.specs ?? []).filter((spec) => spec.label && spec.value)
  if (specs.length > 0) {
    items.push({
      value: 'dane',
      title: 'Dane techniczne',
      content: <DefinitionRows rows={specs.map((spec) => ({ label: spec.label, value: spec.value }))} />,
    })
  }

  if (product.materials?.trim()) {
    items.push({ value: 'materialy', title: 'Materiały i wypełnienie', content: <Paragraphs text={product.materials} /> })
  }

  if (product.care?.trim()) {
    items.push({ value: 'pielegnacja', title: 'Pielęgnacja', content: <Paragraphs text={product.care} /> })
  }

  items.push({
    value: 'dostawa',
    title: 'Dostawa i zwroty',
    content: (
      <div className="grid max-w-[66ch] gap-4 text-ink-soft">
        {shippingMethods.length > 0 && (
          <ul className="grid gap-2">
            {shippingMethods.map((method) => (
              <li className="flex flex-wrap justify-between gap-x-6 text-ink" key={method.id}>
                <span>
                  {method.name}
                  {method.deliveryTime ? <span className="text-ink-soft"> · {method.deliveryTime}</span> : null}
                </span>
                <span className="tabular font-medium">{method.price > 0 ? formatPLN(method.price) : 'bezpłatnie'}
                  {method.price > 0 && method.freeFrom ? <span className="block text-right text-sm font-normal text-ink-soft">od {formatPLN(method.freeFrom)} bezpłatnie</span> : null}</span>
              </li>
            ))}
          </ul>
        )}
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
