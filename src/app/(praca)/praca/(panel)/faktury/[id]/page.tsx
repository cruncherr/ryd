import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { PrintButton } from '@/components/office/PrintButton'
import { formatPLN } from '@/lib/money'
import { formatAccount } from '@/lib/office/account'
import { dateText } from '@/lib/office/dates'
import { documentOf, waitsForKsef } from '@/lib/office/invoices'
import { getPayloadClient } from '@/lib/payload'
import { requireOwner } from '@/lib/production/session'

export async function generateMetadata({ params }: PageProps<'/praca/faktury/[id]'>): Promise<Metadata> {
  return { title: `Faktura ${(await params).id}` }
}

const METHODS = { online: 'płatność online', transfer: 'przelew', cod: 'przy odbiorze' } as const

/** Faktura do wydruku lub zapisania jako PDF. Treść pochodzi z zapisu z dnia wystawienia. */
export default async function InvoicePage({ params }: PageProps<'/praca/faktury/[id]'>) {
  await requireOwner()
  const id = Number((await params).id)
  const payload = await getPayloadClient()
  const invoice = Number.isInteger(id) ? await payload.findByID({ collection: 'invoices', id, depth: 0, disableErrors: true }) : null
  const data = invoice && documentOf(invoice)
  if (!data) notFound()
  const money = (value: number) => `${value.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}`
  const rate = data.rate === 'zw' ? 'zw.' : `${data.rate}%`

  return (
    <article className="mx-auto max-w-3xl">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <Link className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4" href="/praca/faktury">
          Wszystkie faktury
        </Link>
        <PrintButton />
      </div>
      {waitsForKsef(invoice) && (
        <p className="mb-6 rounded-[var(--radius-field)] bg-notice px-5 py-4 print:border print:border-line-strong">
          Podgląd. Faktura dla firmy jest ważna dopiero po przyjęciu przez KSeF.
        </p>
      )}

      <header className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <h1 className="display-4">Faktura nr {data.number}</h1>
          {invoice.ksefNumber && <p className="mt-1 text-sm">Numer KSeF: {invoice.ksefNumber}</p>}
        </div>
        <dl className="grid grid-cols-[auto_auto] gap-x-4 gap-y-1 text-sm">
          <dt className="text-ink-soft">Data wystawienia</dt>
          <dd className="tabular text-right">{dateText(data.issueDate)}</dd>
          <dt className="text-ink-soft">Data dostawy lub zapłaty</dt>
          <dd className="tabular text-right">{dateText(data.saleDate)}</dd>
          <dt className="text-ink-soft">Zamówienie</dt>
          <dd className="tabular text-right">{data.orderNumber}</dd>
        </dl>
      </header>

      <div className="mt-8 grid gap-6 sm:grid-cols-2 print:grid-cols-2">
        <section>
          <h2 className="text-sm text-ink-soft">Sprzedawca</h2>
          <p className="mt-1 font-medium">{data.seller.name}</p>
          <p>{data.seller.street}</p>
          <p>{data.seller.city}</p>
          <p>NIP {data.seller.nip}</p>
        </section>
        <section>
          <h2 className="text-sm text-ink-soft">Nabywca</h2>
          <p className="mt-1 font-medium">{data.buyer.name}</p>
          {data.buyer.address.map((line) => (
            <p key={line}>{line}</p>
          ))}
          {data.buyer.nip && <p>NIP {data.buyer.nip}</p>}
        </section>
      </div>

      <div className="mt-8 overflow-x-auto print:overflow-visible">
        <table className="w-full min-w-[34rem] text-sm print:min-w-0">
          <thead>
            <tr className="border-b border-ink text-left">
              <th className="py-2 pr-3 font-medium">Nazwa</th>
              <th className="py-2 pr-3 text-right font-medium">Ilość</th>
              <th className="py-2 pr-3 text-right font-medium">Cena brutto</th>
              <th className="py-2 pr-3 text-right font-medium">Rabat</th>
              <th className="py-2 pr-3 text-right font-medium">VAT</th>
              <th className="py-2 text-right font-medium">Wartość brutto</th>
            </tr>
          </thead>
          <tbody>
            {data.lines.map((line, index) => (
              <tr className="border-b border-line align-top" key={index}>
                <td className="py-2.5 pr-3">{line.name}</td>
                <td className="tabular py-2.5 pr-3 text-right whitespace-nowrap">{line.quantity} szt.</td>
                <td className="tabular py-2.5 pr-3 text-right whitespace-nowrap">{money(line.unitGross)}</td>
                <td className="tabular py-2.5 pr-3 text-right whitespace-nowrap">{line.discount > 0 ? money(line.discount) : '—'}</td>
                <td className="tabular py-2.5 pr-3 text-right whitespace-nowrap">{rate}</td>
                <td className="tabular py-2.5 text-right whitespace-nowrap">{money(line.gross)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <dl className="mt-6 ml-auto grid max-w-xs grid-cols-[1fr_auto] gap-y-1.5">
        <dt className="text-ink-soft">Netto</dt>
        <dd className="tabular text-right">{money(data.net)} zł</dd>
        <dt className="text-ink-soft">VAT {rate}</dt>
        <dd className="tabular text-right">{money(data.vat)} zł</dd>
        <dt className="border-t border-ink pt-2 font-medium">Razem</dt>
        <dd className="tabular border-t border-ink pt-2 text-right text-xl font-medium">{money(data.gross)} zł</dd>
      </dl>

      <div className="mt-8 grid gap-1 border-t border-line pt-5 text-sm">
        <p>
          Sposób zapłaty: {METHODS[data.payment.method]}. {data.payment.paid ? `Zapłacono w całości (${formatPLN(data.gross)}).` : `Do zapłaty: ${formatPLN(data.gross)}.`}
          {data.payment.dueDate && ` Termin: ${dateText(data.payment.dueDate)}.`}
        </p>
        {data.payment.account && !data.payment.paid && <p className="tabular">Numer konta: {formatAccount(data.payment.account)}</p>}
        {data.exemption && <p>Zwolnienie z VAT: {data.exemption}.</p>}
      </div>
    </article>
  )
}
