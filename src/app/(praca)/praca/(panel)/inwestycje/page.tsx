import { ChevronDown } from 'lucide-react'
import type { Metadata } from 'next'

import { ProposalDecision } from '@/components/office/Decisions'
import { EmptyState } from '@/components/production/Work'
import { formatPLN } from '@/lib/money'
import { dateText, dayOf } from '@/lib/office/dates'
import { acceptedCosts, linesOf } from '@/lib/office/investments'
import { getPayloadClient } from '@/lib/payload'
import { requireOwner } from '@/lib/production/session'
import type { Proposal } from '@/payload-types'

export const metadata: Metadata = { title: 'Inwestycje' }

const GROUPS: Array<{ status: Proposal['status']; label: string }> = [
  { status: 'open', label: 'Do decyzji' },
  { status: 'accepted', label: 'Zaakceptowane, do opłacenia' },
  { status: 'done', label: 'Działa' },
  { status: 'rejected', label: 'Odłożone' },
]

const cost = ({ oneOff, monthly }: Proposal): string =>
  [oneOff ? `${formatPLN(oneOff)} jednorazowo` : '', monthly ? `${formatPLN(monthly)} miesięcznie` : ''].filter(Boolean).join(' + ') || 'Bez opłat stałych'

export default async function InvestmentsPage() {
  await requireOwner()
  const payload = await getPayloadClient()
  const { docs } = await payload.find({ collection: 'proposals', depth: 0, pagination: false, sort: 'priority' })
  const total = acceptedCosts(docs)

  return (
    <>
      <h1 className="display-3">Inwestycje</h1>
      <p className="mt-3 max-w-[62ch] text-ink-soft">
        Każdy koszt sklepu trafia najpierw tutaj, z wyliczeniem korzyści. Bez Twojej zgody nic nie jest kupowane, a kartę i umowy zawsze podajesz tylko Ty.
      </p>
      {total.count > 0 && (
        <p className="mt-4 font-medium">
          Zaakceptowano: {formatPLN(total.oneOff)} jednorazowo i {formatPLN(total.monthly)} miesięcznie.
        </p>
      )}
      {docs.length === 0 && (
        <div className="mt-8">
          <EmptyState title="Nie ma propozycji">Nowe koszty do akceptacji pojawią się w tym miejscu.</EmptyState>
        </div>
      )}
      {GROUPS.map(({ status, label }) => {
        const items = docs.filter((item) => item.status === status)
        if (items.length === 0) return null
        return (
          <section className="mt-10" key={status}>
            <h2 className="display-4">{label}</h2>
            <ul className="mt-4 grid gap-4">
              {items.map((item) => (
                <li className="rounded-[var(--radius-panel)] border border-line bg-surface p-5 sm:p-6" key={item.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                    <h3 className="text-lg font-medium text-balance">{item.title}</h3>
                    <p className="tabular font-medium">{cost(item)}</p>
                  </div>
                  {item.costNote && <p className="mt-1 text-sm text-ink-soft">{item.costNote}</p>}
                  <p className="mt-3 max-w-[70ch]">{item.summary}</p>
                  <div className="mt-4 grid gap-x-10 gap-y-4 md:grid-cols-2">
                    <div>
                      <h4 className="text-sm font-medium">Co z tego masz</h4>
                      <ul className="mt-1.5 grid list-disc gap-1 pl-5">
                        {linesOf(item.benefits).map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="grid content-start gap-4">
                      {item.calculation && (
                        <div>
                          <h4 className="text-sm font-medium">Rachunek</h4>
                          <p className="mt-1.5">{item.calculation}</p>
                        </div>
                      )}
                      {item.risk && (
                        <div>
                          <h4 className="text-sm font-medium">Na co uważać</h4>
                          <p className="mt-1.5">{item.risk}</p>
                        </div>
                      )}
                    </div>
                  </div>
                  <details className="group mt-4" open={status === 'accepted'}>
                    <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-medium [&::-webkit-details-marker]:hidden">
                      Co dzieje się po akceptacji
                      <ChevronDown aria-hidden="true" className="transition-transform duration-200 ease-out group-open:rotate-180" size={17} strokeWidth={1.75} />
                    </summary>
                    <ol className="grid list-decimal gap-1 pb-2 pl-5">
                      {linesOf(item.steps).map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ol>
                    {(item.sources ?? []).length > 0 && (
                      <p className="pb-2 text-sm text-ink-soft">
                        Skąd ceny:{' '}
                        {(item.sources ?? []).map((source, index) => (
                          <span key={source.id ?? source.url}>
                            {index > 0 && ', '}
                            <a className="underline underline-offset-4" href={source.url} rel="noreferrer" target="_blank">
                              {source.label}
                            </a>
                          </span>
                        ))}
                      </p>
                    )}
                  </details>
                  {item.note && <p className="mb-4 text-sm">Twoja uwaga: {item.note}</p>}
                  {item.decidedAt && <p className="mb-4 text-sm text-ink-soft">Decyzja: {dateText(dayOf(item.decidedAt) ?? '')}</p>}
                  <ProposalDecision id={item.id} status={item.status} title={item.title} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </>
  )
}
