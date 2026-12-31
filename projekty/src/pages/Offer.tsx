import type { PageProps } from '@/lib/nav'
import Link from '@/lib/nav'
import { notFound } from '@/lib/nav'

import { PdfButton } from '@/ui/PdfButton'
import { Elevation } from '@/components/Elevation'
import { formatPLN } from '@/lib/money'
import { dateText } from '@/lib/dates'
import { addDays, today } from '@/lib/dates'
import { board } from '@/lib/catalog'
import { buildReport } from '@/lib/cutlist'
import { buildQuote, nestAll } from '@/lib/quote'
import { clientName, loadCompany, loadProject } from '@/lib/store'
import { WALLS } from '@/lib/types'


/** Oferta do wydruku lub PDF. Klient widzi zakres i cenę, nigdy koszty ani marżę. */
export default async function OfferPage({ params }: PageProps) {
  const project = await loadProject(Number((await params).id))
  if (!project) notFound()
  const { doc, design, catalog, pricing } = project
  const company = await loadCompany()
  const report = buildReport(design, catalog)
  const quote = buildQuote(report, nestAll(report, catalog), design, catalog, pricing)
  const day = today()
  // Suma bez wszystkich cen byłaby za niska, więc jej nie pokazujemy.
  const money = (value: number) => (quote.missing.length > 0 ? '—' : formatPLN(value))
  return (
    <article className="mx-auto max-w-3xl" id="dokument">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4" href={`/projekt/${doc.id}/wycena`}>
          Wróć do wyceny
        </Link>
        <PdfButton filename={`oferta-${doc.id}.pdf`} heading={[`Oferta nr ${doc.id}: ${doc.title}`]} />
      </div>
      {(quote.missing.length > 0 || quote.lines.length === 0) && (
        <p className="mb-6 rounded-[var(--radius-field)] bg-notice px-5 py-4 print:border print:border-line-strong">
          Oferta robocza — nie wysyłaj jej klientowi. {quote.lines.length === 0 ? 'Projekt nie ma jeszcze szafek.' : `Brakuje cen: ${quote.missing.join(', ')}.`}
        </p>
      )}
      <div className="grid gap-6 sm:grid-cols-2 print:grid-cols-2">
        <section>
          <h2 className="text-sm text-ink-soft">Wykonawca</h2>
          {company.name ? (
            <>
              <p className="mt-1 font-medium">{company.name}</p>
              <p>{company.street}</p>
              <p>
                {company.postalCode} {company.city}
              </p>
              {company.nip && <p>NIP {company.nip}</p>}
              {company.phone && <p>tel. {company.phone}</p>}
            </>
          ) : (
            <p className="mt-1"><Link className="underline underline-offset-4" href="/cennik">Wpisz dane swojej firmy</Link> na końcu cennika.</p>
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
          {design.accessories.map(({ id, quantity }) => {
            const item = catalog.accessories.find((accessory) => accessory.id === id)
            return item && (
              <li className="flex justify-between gap-4 py-2" key={id}>
                <span>{item.name}</span>
                <span className="shrink-0 text-ink-soft">{quantity} szt.</span>
              </li>
            )
          })}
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
