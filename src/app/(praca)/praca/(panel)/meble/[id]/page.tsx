import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { DimensionDrawing, FrontDrawing } from '@/components/product/DimensionDrawing'
import { PrintButton } from '@/components/product/PrintButton'
import { DefinitionRows, FillingTable, Paragraphs } from '@/components/product/ProductDetails'
import { BoxDrawing } from '@/components/production/BoxDrawing'
import { AddWork } from '@/components/production/Work'
import type { Side } from '@/lib/constants'
import { formatPLN } from '@/lib/money'
import { getPayloadClient } from '@/lib/payload'
import { loadWorkCards } from '@/lib/production/board'
import { dayLabel, isDay, isEditableDay, today } from '@/lib/production/days'
import { SEGMENTS, type PartKind, type Segment } from '@/lib/production/parts'
import { requireViewer } from '@/lib/production/session'
import { dimensionRows, drawingSize, fillingRows, furnitureKind, hasFrontView, isEstimated } from '@/lib/productInfo'

export const metadata: Metadata = { title: 'Rysunek warsztatowy' }

const segmentLabel = (value: Segment) => SEGMENTS.find((item) => item.value === value)?.label ?? value

const lines = (text: string | null | undefined) =>
  (text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

export default async function CardPage({ params, searchParams }: PageProps<'/praca/meble/[id]'>) {
  const viewer = await requireViewer()
  const id = Number((await params).id)
  const { dzien, szezlong } = await searchParams
  if (!Number.isInteger(id)) notFound()
  const payload = await getPayloadClient()
  const [cards, raw, production] = await Promise.all([
    loadWorkCards(payload, [id]),
    payload.findByID({ collection: 'workshop-cards', id, depth: 1, disableErrors: true }),
    payload.findGlobal({ slug: 'production', depth: 0 }),
  ])
  const card = cards[0]
  if (!card || !raw) notFound()
  const product = card.productId
    ? await payload.findByID({
        collection: 'products',
        id: card.productId,
        depth: 1,
        disableErrors: true,
        select: { dimensions: true, sideChoice: true, category: true, fillings: true, materials: true, specs: true },
      })
    : null

  const date = isDay(dzien) && isEditableDay(dzien) ? dzien : today()
  const side: Side = szezlong === 'lewy' ? 'left' : szezlong === 'prawy' ? 'right' : card.side
  const mine: Segment[] = viewer.role === 'employee' ? viewer.segments : SEGMENTS.map((segment) => segment.value)
  const drawing = product ? drawingSize(product) : null
  const kind = product ? furnitureKind(product) : 'other'
  const bed = kind === 'bed'
  const marks: Partial<Record<PartKind, string>> = {}
  for (const part of card.parts) marks[part.kind] = [marks[part.kind], part.number].filter(Boolean).join(', ')
  const fillings = product ? fillingRows(product) : []
  const dimensions = product ? dimensionRows(product.dimensions, kind) : []
  const files = (raw.drawings ?? []).flatMap((item) => {
    const file = typeof item.file === 'object' ? item.file : null
    if (!file || (item.segments?.length && !item.segments.some((segment) => mine.includes(segment)))) return []
    return [{ id: file.id, title: file.title || file.filename || 'Rysunek', image: file.mimeType?.startsWith('image/') ?? false }]
  })
  const cardHref = `/praca/meble/${card.id}`

  return (
    <article className="sheet">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4" href="/praca/meble">
          Wszystkie meble
        </Link>
        <div className="flex flex-wrap items-center gap-4">
          {viewer.role === 'owner' && (
            <Link className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4" href={`/admin/collections/workshop-cards/${card.id}`} prefetch={false}>
              Popraw kartę
            </Link>
          )}
          <PrintButton />
        </div>
      </div>

      <header>
        <p className="text-ink-soft">Rysunek warsztatowy · {card.category}</p>
        <h1 className="display-2 mt-2 print:text-[1.75rem]">{card.title}</h1>
        {!card.verified && (
          <p className="mt-4 rounded-[var(--radius-field)] bg-notice px-5 py-3.5 font-medium">
            Projekt. Sprawdź wymiary przed cięciem.{' '}
            <span className="font-normal">
              {viewer.role === 'owner' ? 'Gdy wymiary będą pewne, zaznacz w karcie „Wymiary sprawdzone”.' : 'Właściciel nie potwierdził jeszcze tych wymiarów.'}
            </span>
          </p>
        )}
      </header>

      <div className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-2 print:mt-5 print:grid-cols-2 print:gap-6">
        <section aria-labelledby="calosc">
          <h2 className="display-4 mb-3" id="calosc">
            Cały mebel
          </h2>
          {drawing ? (
            <div className="rounded-xl bg-stage/60 px-3 pt-2 pb-3 print:bg-transparent print:p-0">
              <DimensionDrawing bed={bed} corner={card.corner} marks={marks} side={side} size={drawing} />
              {!bed && hasFrontView(drawing) && <FrontDrawing corner={card.corner} side={side} size={drawing} />}
            </div>
          ) : card.size ? (
            <div className="rounded-xl bg-stage/60 p-4 print:bg-transparent print:p-0">
              <BoxDrawing
                className="mx-auto w-full max-w-sm"
                name={card.title}
                size={{ width: card.size.width, depth: card.size.depth, height: card.size.height ?? null, estimated: false }}
              />
            </div>
          ) : (
            <p className="text-ink-soft">Wymiary mebla nie są jeszcze wpisane w panelu sklepu.</p>
          )}
          {card.corner && (
            <p className="mt-3 text-sm print:hidden">
              Szezlong:{' '}
              {(['right', 'left'] as const).map((value) => (
                <Link
                  aria-current={side === value ? 'true' : undefined}
                  className="mr-1 inline-flex min-h-9 items-center rounded-full border border-line-strong px-3.5 font-medium aria-[current]:border-ink aria-[current]:bg-ink aria-[current]:text-paper"
                  href={`${cardHref}?szezlong=${value === 'left' ? 'lewy' : 'prawy'}${date === today() ? '' : `&dzien=${date}`}`}
                  key={value}
                  replace
                  scroll={false}
                >
                  {value === 'left' ? 'po lewej' : 'po prawej'}
                </Link>
              ))}
            </p>
          )}
        </section>
        <section aria-labelledby="wymiary">
          <h2 className="display-4 mb-3" id="wymiary">
            Wymiary całości
          </h2>
          {product && isEstimated(product) && (
            <p className="mb-3 rounded-[var(--radius-field)] bg-notice px-4 py-3">
              <strong className="font-medium">Nie tnij według tych wymiarów.</strong> Są orientacyjne. Zapytaj szefa o dokładne.
            </p>
          )}
          {dimensions.length > 0 ? <DefinitionRows rows={dimensions} /> : <p className="text-ink-soft">Do uzupełnienia.</p>}
        </section>
      </div>

      <section aria-labelledby="elementy" className="mt-10 print:mt-6">
        <h2 className="display-4" id="elementy">
          Elementy
        </h2>
        <p className="mt-1 text-sm text-ink-soft">Szerokość × głębokość × wysokość w cm. „Ok.” oznacza wymiar wyliczony z całości, a „?” brakujący.</p>
        {viewer.role === 'employee' && (
          <p className="mt-3 text-sm print:hidden">
            Pracę bez zamówienia wpisujesz na dzień: <strong className="font-medium">{dayLabel(date)}</strong>. Elementy z zamówień wpisuj w{' '}
            <Link className="underline underline-offset-4" href={`/praca/zadania${date === today() ? '' : `?dzien=${date}`}`}>
              Zadaniach
            </Link>
            .
          </p>
        )}
        <ol className="mt-5 grid items-start gap-5 md:grid-cols-2 print:mt-3 print:grid-cols-3 print:gap-2.5">
          {card.parts.map((part) => (
            <li className="break-inside-avoid rounded-[var(--radius-panel)] border border-line bg-surface p-5 print:p-2.5" key={part.id}>
              <div className="flex items-baseline gap-3">
                <span className="tabular grid h-7 min-w-7 shrink-0 place-items-center self-center rounded-full bg-brand px-1.5 text-sm font-medium text-paper">{part.number}</span>
                <h3 className="text-lg font-medium print:text-sm">{part.name}</h3>
                <span className="tabular ml-auto text-ink-soft">{part.quantity} szt.</span>
              </div>
              {part.sizeLabel && <p className="tabular mt-2 font-medium">{part.sizeLabel}</p>}
              <BoxDrawing className="mx-auto mt-2 w-full max-w-72 print:max-w-52" name={part.name} size={part.size} />
              {part.materials && <p className="mt-2 text-[0.9375rem] whitespace-pre-line">{part.materials}</p>}
              {part.segments.some((segment) => mine.includes(segment)) && (
                <ul className="mt-4 divide-y divide-line border-t border-line print:mt-2">
                  {part.segments
                    .filter((segment) => mine.includes(segment))
                    .map((segment) => {
                      const rate = part.rates[segment]
                      const label = segmentLabel(segment)
                      return (
                        <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5 print:py-1" key={segment}>
                          <span className="font-medium">
                            {label}
                            <span className="tabular block text-sm font-normal text-ink-soft">{rate === null ? 'stawka do ustalenia' : `${formatPLN(rate)} za szt.`}</span>
                          </span>
                          {viewer.role === 'employee' && <AddWork cardId={card.id} date={date} label={`${part.name}, ${label}`} partId={part.id} segment={segment} />}
                        </li>
                      )
                    })}
                </ul>
              )}
              {part.segments.some((segment) => !mine.includes(segment)) && (
                <p className="mt-3 border-t border-line pt-3 text-sm text-ink-soft print:mt-1 print:pt-1">
                  Inne działy:{' '}
                  {part.segments
                    .filter((segment) => !mine.includes(segment))
                    .map((segment) => segmentLabel(segment).toLowerCase())
                    .join(', ')}
                </p>
              )}
            </li>
          ))}
        </ol>
      </section>

      {(fillings.length > 0 || product?.materials?.trim()) && (
        <section aria-labelledby="materialy" className="mt-10 print:mt-6">
          <h2 className="display-4 mb-3" id="materialy">
            Wypełnienie i materiały
          </h2>
          {fillings.length > 0 && <FillingTable rows={fillings} />}
          {product?.materials?.trim() && <Paragraphs text={product.materials} />}
        </section>
      )}

      <section aria-labelledby="zasady" className="mt-10 print:mt-6">
        <h2 className="display-4" id="zasady">
          Na co uważać
        </h2>
        <div className="mt-4 grid gap-x-10 gap-y-6 sm:grid-cols-2 print:grid-cols-2">
          {SEGMENTS.filter((segment) => mine.includes(segment.value) && card.parts.some((part) => part.segments.includes(segment.value))).map((segment) => {
            const rules = [...lines(raw.instructions?.[segment.value]), ...lines(production.rules?.[segment.value])]
            if (rules.length === 0) return null
            return (
              <div className="break-inside-avoid" key={segment.value}>
                <h3 className="font-medium">{segment.label}</h3>
                <ul className="mt-2 grid list-disc gap-1.5 pl-5 text-[0.9375rem] marker:text-ink-faint">
                  {rules.map((rule, index) => (
                    <li key={index}>{rule}</li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </section>

      {files.length > 0 && (
        <section aria-labelledby="pliki" className="mt-10">
          <h2 className="display-4" id="pliki">
            Rysunki z warsztatu
          </h2>
          <ul className="mt-4 grid gap-5 sm:grid-cols-2">
            {files.map((file) => (
              <li key={file.id}>
                <a className="block font-medium underline underline-offset-4" href={`/praca/plik/${file.id}`} rel="noreferrer" target="_blank">
                  {/* Plik nie jest publiczny, więc nie przechodzi przez optymalizację zdjęć sklepu. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {file.image && <img alt="" className="mb-2 w-full rounded-lg border border-line bg-surface" loading="lazy" src={`/praca/plik/${file.id}`} />}
                  {file.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  )
}
