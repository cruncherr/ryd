import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { PricingForm, RefreshCatalog } from '@/components/projects/PricingForm'
import { ButtonLink } from '@/components/ui/Button'
import { formatPLN } from '@/lib/money'
import { requireOwner } from '@/lib/production/session'
import { buildReport } from '@/lib/projects/cutlist'
import { buildQuote, nestAll } from '@/lib/projects/quote'
import { loadProject } from '@/lib/projects/store'

export const metadata: Metadata = { title: 'Wycena projektu' }

export default async function ProjectQuotePage({ params }: PageProps<'/praca/projekty/[id]/wycena'>) {
  await requireOwner()
  const project = await loadProject(Number((await params).id))
  if (!project) notFound()
  const { doc, design, catalog, pricing } = project
  const report = buildReport(design, catalog)
  const quote = buildQuote(report, nestAll(report, catalog), design, catalog, pricing)
  const summary: Array<[string, number]> = [
    ['Koszt własny', quote.cost],
    ['Marża', quote.margin],
    ['Dodatkowe pozycje', quote.extras],
    ['Rabat', -quote.discount],
    ['Netto', quote.net],
    [`VAT ${quote.vatRate}%`, quote.vat],
  ]
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
      <section className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="display-4">Koszty netto</h2>
          <RefreshCatalog id={doc.id} />
        </div>
        {quote.missing.length > 0 && (
          <div className="mt-4 rounded-[var(--radius-field)] bg-notice px-5 py-4">
            <p className="font-medium">Wycena jest niepełna. Brakuje cen:</p>
            <p className="mt-1 text-[0.9375rem]">{quote.missing.join(', ')}.</p>
            <p className="mt-2 text-sm">
              Uzupełnij je w{' '}
              <Link className="font-medium underline underline-offset-4" href="/praca/projekty/cennik">
                cenniku
              </Link>
              , a potem wybierz „Pobierz aktualny cennik”.
            </p>
          </div>
        )}
        {quote.lines.length === 0 ? (
          <p className="mt-4 text-ink-soft">Wstaw szafki na stronie „Projekt 3D”, a koszty policzą się same.</p>
        ) : (
          (['Materiały', 'Okucia', 'Praca'] as const).map((group) => (
            <div className="mt-6" key={group}>
              <h3 className="flex justify-between gap-4 border-b border-ink pb-2 font-medium">
                {group} <span className="tabular">{formatPLN(quote.groups[group])}</span>
              </h3>
              <ul className="tabular divide-y divide-line text-[0.9375rem]">
                {quote.lines.filter((line) => line.group === group).map((line) => (
                  <li className="flex justify-between gap-4 py-2" key={line.name}>
                    <span className="min-w-0">
                      {line.name}{' '}
                      <span className="text-ink-soft">
                        · {String(line.quantity).replace('.', ',')} {line.unit}
                        {line.price !== null && ` × ${formatPLN(line.price)}`}
                      </span>
                    </span>
                    <span className="shrink-0">{line.price === null ? <span className="font-medium text-danger">brak ceny</span> : formatPLN(line.total)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>
      <section className="min-w-0 rounded-[var(--radius-panel)] border border-line bg-surface p-5 sm:p-6">
        <h2 className="display-4">Cena dla klienta</h2>
        <dl className="tabular mt-4 grid grid-cols-[1fr_auto] gap-y-2">
          {summary.map(([label, value]) => (
            <div className="contents" key={label}>
              <dt className="text-ink-soft">{label}</dt>
              <dd className="text-right">{formatPLN(value)}</dd>
            </div>
          ))}
          <dt className="border-t border-ink pt-3 font-medium">Brutto</dt>
          <dd className="border-t border-ink pt-3 text-right text-xl font-medium">{formatPLN(quote.gross)}</dd>
        </dl>
        <div className="mt-6 border-t border-line pt-6">
          <PricingForm defaults={{ margin: catalog.margin, vat: catalog.vat }} id={doc.id} pricing={pricing} />
        </div>
        <ButtonLink className="mt-6 w-full" href={`/praca/projekty/${doc.id}/oferta`} variant="secondary">
          Oferta dla klienta
        </ButtonLink>
      </section>
    </div>
  )
}
