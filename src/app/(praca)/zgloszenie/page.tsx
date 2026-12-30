import type { Metadata } from 'next'

import { Logo } from '@/components/brand/Logo'
import { ReportForm, ReportReader } from '@/components/office/Reports'
import { REPORT_MAX, REPORT_STATUSES, REPORT_TOPICS } from '@/lib/office/reports'

export const metadata: Metadata = { title: { absolute: 'Anonimowe zgłoszenie' }, referrer: 'no-referrer' }

/** Poza /praca, żeby przeglądarka nie wysyłała tu ciasteczka zalogowanego pracownika. */
export default function ReportPage() {
  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-5 py-12">
      <Logo className="h-4 w-auto text-brand" name="VELURO" />
      <h1 className="display-3 mt-8">Zgłoś coś anonimowo</h1>
      <p className="mt-3 text-ink-soft">
        Bezpieczeństwo, wypłata, atmosfera, jakość albo pomysł. Zgłoszenie przeczyta właściciel. Zapisujemy tylko temat, treść i dzień — bez imienia, konta i adresu IP.
      </p>
      <p className="mt-3 text-ink-soft">W małym zespole mogą Cię zdradzić szczegóły, więc pisz tylko to, co chcesz ujawnić. Gdy grozi niebezpieczeństwo, dzwoń pod 112.</p>
      <ReportForm max={REPORT_MAX} topics={REPORT_TOPICS.map(({ value, label }) => ({ value, label }))} />
      <section aria-labelledby="odpowiedz" className="mt-14 border-t border-line pt-8">
        <h2 className="display-4" id="odpowiedz">
          Masz już kod?
        </h2>
        <ReportReader statuses={REPORT_STATUSES.map(({ value, label }) => ({ value, label }))} />
      </section>
    </main>
  )
}
