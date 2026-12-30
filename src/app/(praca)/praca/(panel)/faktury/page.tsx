import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'

import { DiscardButton, IssueInvoice, KsefNumber, PaidButton } from '@/components/office/Invoices'
import { OfficeNav } from '@/components/office/OfficeNav'
import { formatPLN } from '@/lib/money'
import { dateText, dayOf } from '@/lib/office/dates'
import { costState, documentOf, loadInvoiceBoard, missingForInvoice, type CostState } from '@/lib/office/invoices'
import { getPayloadClient } from '@/lib/payload'
import { today } from '@/lib/production/days'
import { requireOwner } from '@/lib/production/session'
import type { Invoice } from '@/payload-types'

export const metadata: Metadata = { title: 'Faktury' }

const SHOWN = 30

const STATE: Record<CostState, { label: string; style: string }> = {
  overdue: { label: 'Po terminie', style: 'bg-danger text-white' },
  soon: { label: 'W tym tygodniu', style: 'bg-notice' },
  later: { label: 'Później', style: 'border border-line-strong' },
  none: { label: 'Bez terminu', style: 'border border-line-strong' },
}

function Section({ title, hint, action, children }: { title: string; hint?: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 className="display-4">{title}</h2>
          {hint && <p className="mt-1 max-w-[62ch] text-ink-soft">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

const listClass = 'mt-4 divide-y divide-line border-y border-line'
const day = (value: string | null | undefined) => {
  const found = dayOf(value)
  return found ? dateText(found) : null
}

function Name({ invoice }: { invoice: Invoice }) {
  return (
    <p>
      {documentOf(invoice) ? (
        <Link className="font-medium underline underline-offset-4" href={`/praca/faktury/${invoice.id}`}>
          {invoice.number}
        </Link>
      ) : (
        <Link className="font-medium underline underline-offset-4" href={`/admin/collections/invoices/${invoice.id}`} prefetch={false}>
          {invoice.number}
        </Link>
      )}{' '}
      · {invoice.partner}
    </p>
  )
}

export default async function InvoicesPage() {
  await requireOwner()
  const payload = await getPayloadClient()
  const [settings, board] = await Promise.all([payload.findGlobal({ slug: 'settings', depth: 0 }), loadInvoiceBoard(payload)])
  const now = today()
  const missing = missingForInvoice(settings)
  const newest = [...board.sales].filter((invoice) => invoice.period === now.slice(0, 7)).sort((a, b) => (b.sequence ?? 0) - (a.sequence ?? 0))[0]

  return (
    <>
      <OfficeNav />
      <h1 className="display-3">Faktury</h1>
      {missing.length > 0 && (
        <p className="mt-5 rounded-[var(--radius-field)] bg-notice px-5 py-4">
          Zanim wystawisz pierwszą fakturę, uzupełnij: {missing.join(', ')}.{' '}
          <Link className="font-medium underline underline-offset-4" href="/admin/globals/settings" prefetch={false}>
            Otwórz ustawienia, zakładkę Firma
          </Link>
        </p>
      )}

      {board.toCorrect.length > 0 && (
        <Section hint="Zamówienie jest anulowane albo zwrócone, a faktura już wystawiona. Korektę wystaw z księgowością, a potem zaznacz to przy fakturze." title="Do korekty">
          <ul className={listClass}>
            {board.toCorrect.map((invoice) => (
              <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={invoice.id}>
                <Name invoice={invoice} />
                <Link className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href={`/admin/collections/invoices/${invoice.id}`} prefetch={false}>
                  Zaznacz korektę
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section hint="Zamówienia firmowe, które są już zapłacone albo wysłane." title="Do wystawienia">
        {board.toIssue.length === 0 ? (
          <p className="mt-3 text-ink-soft">Nic nie czeka.</p>
        ) : (
          <ul className={listClass}>
            {board.toIssue.map((order) => (
              <li className="flex flex-wrap items-end justify-between gap-4 py-4" key={order.id}>
                <div>
                  <p>
                    <Link className="font-medium underline underline-offset-4" href={`/admin/collections/orders/${order.id}`} prefetch={false}>
                      {order.orderNumber}
                    </Link>{' '}
                    · {order.invoice?.companyName}
                  </p>
                  <p className="tabular text-ink-soft">{formatPLN(order.total)}</p>
                </div>
                <IssueInvoice orderNumber={order.orderNumber} today={now} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {board.forKsef.length > 0 && (
        <Section
          hint="Pobierz plik, zaloguj się do Aplikacji Podatnika KSeF i wybierz Faktury → Wczytaj fakturę. Zrób to w dniu wystawienia. Potem wklej tu numer, który nada KSeF."
          title="Do wysłania do KSeF"
        >
          <ul className={listClass}>
            {board.forKsef.map((invoice) => (
              <li className="grid gap-4 py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:items-end" key={invoice.id}>
                <div>
                  <Name invoice={invoice} />
                  <p className="text-ink-soft">
                    {formatPLN(invoice.gross)} · z dnia {day(invoice.issueDate)}
                  </p>
                  <a className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" download href={`/praca/faktury/${invoice.id}/ksef`}>
                    Pobierz plik do KSeF
                  </a>
                </div>
                <KsefNumber invoiceId={invoice.id} number={invoice.number} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section
        action={
          <Link className="inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-sm font-medium hover:border-ink" href="/admin/collections/invoices/create" prefetch={false}>
            Dodaj fakturę
          </Link>
        }
        hint="Tkaniny, pianki, drewno, transport. Dodaj fakturę z terminem, a trafi do przypomnień."
        title="Zakupy do zapłacenia"
      >
        {board.costs.length === 0 ? (
          <p className="mt-3 text-ink-soft">Nic do zapłacenia.</p>
        ) : (
          <ul className={listClass}>
            {board.costs.map((invoice) => {
              const state = STATE[costState(invoice.dueDate, now)]
              return (
                <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3" key={invoice.id}>
                  <div className="min-w-0 flex-1 basis-60">
                    <Name invoice={invoice} />
                    <p className="text-ink-soft">
                      {formatPLN(invoice.gross)}
                      {invoice.dueDate && ` · termin ${day(invoice.dueDate)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`inline-flex h-7 items-center rounded-full px-3 text-[0.8125rem] font-medium ${state.style}`}>{state.label}</span>
                    <PaidButton invoiceId={invoice.id} number={invoice.number} />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Section>

      {board.unpaidSales.length > 0 && (
        <Section hint="Klient dostał fakturę, a pieniędzy jeszcze nie ma." title="Klient ma zapłacić">
          <ul className={listClass}>
            {board.unpaidSales.map((invoice) => {
              const state = STATE[costState(invoice.dueDate, now)]
              return (
                <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3" key={invoice.id}>
                  <div className="min-w-0 flex-1 basis-60">
                    <Name invoice={invoice} />
                    <p className="text-ink-soft">
                      {formatPLN(invoice.gross)}
                      {invoice.dueDate && ` · termin ${day(invoice.dueDate)}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`inline-flex h-7 items-center rounded-full px-3 text-[0.8125rem] font-medium ${state.style}`}>{state.label}</span>
                    <PaidButton invoiceId={invoice.id} number={invoice.number} />
                  </div>
                </li>
              )
            })}
          </ul>
        </Section>
      )}

      <Section hint="Klient prywatny poprosił o fakturę? Wpisz numer jego zamówienia." title="Faktura na prośbę klienta">
        <div className="mt-4">
          <IssueInvoice today={now} />
        </div>
      </Section>

      {board.sales.length > 0 && (
        <Section
          action={
            <Link className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" href="/admin/collections/invoices" prefetch={false}>
              Cały rejestr
            </Link>
          }
          title="Wystawione"
        >
          <ul className={listClass}>
            {board.sales.slice(0, SHOWN).map((invoice) => (
              <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3" key={invoice.id}>
                <div className="min-w-0 flex-1 basis-60">
                  <Name invoice={invoice} />
                  <p className="text-ink-soft">
                    {formatPLN(invoice.gross)} · {day(invoice.issueDate)}
                    {invoice.ksefNumber && ' · w KSeF'}
                  </p>
                </div>
                {invoice.id === newest?.id && !invoice.ksefNumber && dayOf(invoice.issueDate) === now && <DiscardButton invoiceId={invoice.id} number={invoice.number} />}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  )
}
