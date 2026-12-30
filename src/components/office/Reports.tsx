'use client'

import { useActionState, useState } from 'react'

import { useAction } from '@/components/production/Work'
import { Button } from '@/components/ui/Button'
import { answerReport } from '@/lib/office/actions'
import { readReport, sendReport } from '@/lib/office/publicActions'

import { CopyButton } from './CopyButton'

type Topic = { value: string; label: string }

export function ReportForm({ topics, max }: { topics: Topic[]; max: number }) {
  const [state, action, pending] = useActionState(sendReport, null)
  if (state?.code) {
    return (
      <div className="mt-8 rounded-[var(--radius-panel)] border border-line bg-surface p-6" role="status">
        <h2 className="display-4">Zgłoszenie wysłane</h2>
        <p className="mt-3">Zapisz ten kod. Tylko z nim odczytasz odpowiedź, a odzyskać się go nie da:</p>
        <p className="mt-4 flex items-center gap-2">
          <strong className="tabular text-xl font-medium tracking-wide break-all">{state.code}</strong>
          <CopyButton label="kod zgłoszenia" value={state.code} />
        </p>
      </div>
    )
  }
  return (
    <form action={action} className="mt-8 grid gap-5">
      <div>
        <label className="field-label" htmlFor="topic">
          Temat
        </label>
        <select className="field-input" defaultValue={state?.draft?.topic ?? ''} id="topic" key={state?.draft?.topic} name="topic" required>
          <option disabled value="">
            Wybierz
          </option>
          {topics.map((topic) => (
            <option key={topic.value} value={topic.value}>
              {topic.label}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="field-label" htmlFor="text">
          Co się dzieje?
        </label>
        <textarea className="field-input min-h-44" defaultValue={state?.draft?.text} id="text" maxLength={max} name="text" required />
      </div>
      {state?.message && (
        <p className="text-danger" role="alert">
          {state.message}
        </p>
      )}
      <Button className="justify-self-start" loading={pending} size="lg" type="submit" variant="brand">
        Wyślij anonimowo
      </Button>
    </form>
  )
}

export function ReportReader({ statuses }: { statuses: Topic[] }) {
  const [state, action, pending] = useActionState(readReport, null)
  const report = state?.report
  return (
    <>
      <form action={action} className="mt-4 flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 basis-64">
          <span className="field-label">Kod zgłoszenia</span>
          <input autoCapitalize="characters" autoComplete="off" className="field-input" maxLength={30} name="code" required spellCheck={false} />
        </label>
        <Button loading={pending} type="submit" variant="secondary">
          Sprawdź odpowiedź
        </Button>
      </form>
      {state?.message && (
        <p className="mt-3 text-danger" role="alert">
          {state.message}
        </p>
      )}
      {report && (
        <div className="mt-5 rounded-[var(--radius-panel)] border border-line bg-surface p-6" role="status">
          <p className="font-medium">
            {report.topic} · {statuses.find((item) => item.value === report.status)?.label}
          </p>
          <p className="mt-2 whitespace-pre-line text-ink-soft">{report.text}</p>
          <p className="mt-4 border-t border-line pt-4 whitespace-pre-line">{report.reply ? report.reply : 'Nie ma jeszcze odpowiedzi. Zajrzyj tu za kilka dni.'}</p>
        </div>
      )}
    </>
  )
}

export function AnswerForm({ reportId, reply, closed }: { reportId: number; reply: string; closed: boolean }) {
  const { pending, run } = useAction()
  const [text, setText] = useState(reply)
  return (
    <div className="mt-4 grid gap-3">
      <label>
        <span className="field-label">Odpowiedź</span>
        <textarea className="field-input min-h-24" maxLength={4000} onChange={(event) => setText(event.target.value)} value={text} />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button loading={pending} onClick={() => run(() => answerReport(reportId, text, 'open'))} variant={closed ? 'secondary' : 'brand'}>
          {closed ? 'Zapisz i otwórz ponownie' : 'Zapisz odpowiedź'}
        </Button>
        {!closed && (
          <Button loading={pending} onClick={() => run(() => answerReport(reportId, text, 'closed'))} variant="secondary">
            Zapisz i zakończ
          </Button>
        )}
      </div>
    </div>
  )
}
