import type { Metadata } from 'next'
import Link from 'next/link'

import { CopyButton } from '@/components/office/CopyButton'
import { OfficeNav } from '@/components/office/OfficeNav'
import { AnswerForm } from '@/components/office/Reports'
import { EmptyState } from '@/components/production/Work'
import { dateText } from '@/lib/office/dates'
import { REPORT_STATUSES, REPORT_TOPICS } from '@/lib/office/reports'
import { getPayloadClient } from '@/lib/payload'
import { requireOwner } from '@/lib/production/session'
import { getSiteUrl } from '@/lib/site'

export const metadata: Metadata = { title: 'Zgłoszenia' }

export default async function ReportsPage() {
  await requireOwner()
  const payload = await getPayloadClient()
  const found = await payload.find({ collection: 'reports', depth: 0, limit: 100, sort: '-id' })
  const open = found.docs.filter((report) => report.status !== 'closed')
  const closed = found.docs.filter((report) => report.status === 'closed')
  const address = `${getSiteUrl()}/zgloszenie`
  const label = (list: ReadonlyArray<{ value: string; label: string }>, value: string) => list.find((item) => item.value === value)?.label

  const card = (report: (typeof found.docs)[number]) => (
    <li className="rounded-[var(--radius-panel)] border border-line bg-surface p-5 sm:p-6" key={report.id}>
      <p className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="font-medium">{label(REPORT_TOPICS, report.topic)}</span>
        <span className="text-sm text-ink-soft">
          {dateText(report.day)} · {label(REPORT_STATUSES, report.status)}
        </span>
      </p>
      <p className="mt-3 max-w-[70ch] break-words whitespace-pre-line">{report.message}</p>
      <AnswerForm closed={report.status === 'closed'} key={report.status} reply={report.reply ?? ''} reportId={report.id} />
    </li>
  )

  return (
    <>
      <OfficeNav />
      <h1 className="display-3">Zgłoszenia anonimowe</h1>
      <div className="mt-3 max-w-[64ch] text-ink-soft">
        <p>Zgłosić może każdy, kto zna adres, bez logowania. Nie wiesz, kto pisał: sklep zapisuje tylko temat, treść i dzień. Autor odczyta odpowiedź kodem.</p>
        <p className="mt-2 flex flex-wrap items-center gap-x-1 text-ink">
          <Link className="font-medium break-all underline underline-offset-4" href="/zgloszenie">
            {address.replace(/^https?:\/\//, '')}
          </Link>
          <CopyButton label="adres strony zgłoszeń" value={address} />
        </p>
      </div>
      {open.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="Nie ma nowych zgłoszeń" />
        </div>
      ) : (
        <ul className="mt-8 grid gap-5">{open.map(card)}</ul>
      )}
      {closed.length > 0 && (
        <details className="mt-10 border-t border-line pt-2">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium">Zakończone ({closed.length})</summary>
          <ul className="mt-3 grid gap-5">{closed.map(card)}</ul>
        </details>
      )}
    </>
  )
}
