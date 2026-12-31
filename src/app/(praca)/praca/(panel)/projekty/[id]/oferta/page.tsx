import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { PrintButton } from '@/components/office/PrintButton'
import { Elevation } from '@/components/projects/Elevation'
import { formatPLN } from '@/lib/money'
import { dateText } from '@/lib/office/dates'
import { addDays, today } from '@/lib/production/days'
import { requireOwner } from '@/lib/production/session'
import { getSettings } from '@/lib/queries'
import { board } from '@/lib/projects/catalog'
import { buildReport } from '@/lib/projects/cutlist'
import { buildQuote, nestAll } from '@/lib/projects/quote'
import { clientName, loadProject } from '@/lib/projects/store'
import { WALLS } from '@/lib/projects/types'

export const metadata: Metadata = { title: 'Oferta' }

/** Oferta do wydruku lub PDF. Klient widzi zakres i cenę, nigdy koszty ani marżę. */
export default async function OfferPage({ params }: PageProps<'/praca/projekty/[id]/oferta'>) {
  await requireOwner()
  const project = await loadProject(Number((await params).id))
  if (!project) notFound()
  const { doc, design, catalog, pricing } = project
  const { company } = await getSettings()
  const report = buildReport(design, catalog)
  const quote = buildQuote(report, nestAll(report, catalog), design, catalog, pricing)
  const day = today()
  // Suma bez wszystkich cen byłaby za niska, więc jej nie pokazujemy.
  const money = (value: number) => (quote.missing.length > 0 ? '—' : formatPLN(value))
  return (
    <article className="mx-auto max-w-3xl">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4" href={`/praca/projekty/${doc.id}/wycena`}>
          Wróć do wyceny
        </Link>
        <PrintButton />
      </div>
      {(quote.missing.length > 0 || quote.lines.length === 0) && (
        <p className="mb-6 rounded-[var(--radius-field)] bg-notice px-5 py-4 print:border print:border-line-strong">
          Oferta robocza — nie wysyłaj jej klientowi. {quote.lines.length === 0 ? 'Projekt nie ma jeszcze szafek.' : `Brakuje cen: ${quote.missing.join(', ')}.`}
        </p>
      )}
      <div className="grid gap-6 sm:grid-cols-2 print:grid-cols-2">
        <section>
          <h2 className="text-sm text-ink-soft">Wykonawca</h2>
          {company?.legalName ? (
            <>
              <p className="mt-1 font-medium">{company.legalName}</p>
              <p>{company.street}</p>
              <p>
                {company.postalCode} {company.city}
              </p>
              {company.nip && <p>NIP {company.nip}</p>}
            </>
          ) : (
            <p className="mt-1">Uzupełnij dane firmy w panelu sklepu, w Ustawieniach.</p>
          )}
        </section>
        <section>
          <h2 className="text-sm text-ink-soft">Zamawiający</h2>
          <p className="mt-1 font-medium">{clientName(doc)}</p>
          <p>{doc.street}</p>
          <p>
            {doc.postalCode} {doc.city}
          </p>
        </section>
      </div>
      <p className="tabular mt-6 text-sm text-ink-soft">
        Oferta z dnia {dateText(day)}, ważna do {dateText(addDays(day, pricing.validDays))}.
      </p>

      <section className="mt-8">
        <h2 className="display-4">Zakres</h2>
        {design.copies > 1 && <p className="mt-1">Liczba takich samych kompletów: {design.copies}. Cena obejmuje wszystkie. Lista opisuje jeden.</p>}
        <ul className="tabular mt-3 divide-y divide-line border-y border-line">
          {design.cabinets.map((cabinet, index) => (
            <li className="flex justify-between gap-4 py-2" key={cabinet.id}>
              <span>
                {index + 1}. {cabinet.name}
              </span>
              <span className="shrink-0 text-ink-soft">
                {cabinet.width} × {cabinet.height} × {cabinet.depth} mm
              </span>
            </li>
          ))}
          {report.worktops.map((item, index) => (
            <li className="flex justify-between gap-4 py-2" key={`blat-${index}`}>
              <span>{board(catalog, design.materials.worktop, 'worktop').name}</span>
              <span className="shrink-0 text-ink-soft">{item.length} mm</span>
            </li>
          ))}
          {pricing.extras.map((item) => (
            <li className="py-2" key={item.id}>
              {item.name}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm">
          Korpusy: {board(catalog, design.materials.carcass).name}. Fronty: {board(catalog, design.materials.front).name}.
        </p>
      </section>

      <div className="mt-8 grid gap-6 print:grid-cols-2">
        {WALLS.filter((wall) => design.cabinets.some((cabinet) => cabinet.wall === wall)).map((wall) => (
          <div className="break-inside-avoid" key={wall}>
            <Elevation catalog={catalog} design={design} wall={wall} />
          </div>
        ))}
      </div>

      <dl className="tabular mt-8 ml-auto grid max-w-xs break-inside-avoid grid-cols-[1fr_auto] gap-y-1.5">
        <dt className="text-ink-soft">Netto</dt>
        <dd className="text-right">{money(quote.net)}</dd>
        <dt className="text-ink-soft">VAT {quote.vatRate}%</dt>
        <dd className="text-right">{money(quote.vat)}</dd>
        <dt className="border-t border-ink pt-2 font-medium">Razem brutto</dt>
        <dd className="border-t border-ink pt-2 text-right text-xl font-medium">{money(quote.gross)}</dd>
      </dl>
      {pricing.note && <p className="mt-8 whitespace-pre-line">{pricing.note}</p>}
    </article>
  )
}
