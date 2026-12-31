'use client'

import { useState } from 'react'

import { useAction } from '@/components/production/Work'
import { Button } from '@/components/ui/Button'
import { decideProposal, toggleArticle, toggleCampaign } from '@/lib/office/decisions'

export function ProposalDecision({ id, title, status }: { id: number; title: string; status: 'open' | 'accepted' | 'rejected' | 'done' }) {
  const { pending, run } = useAction()
  const [note, setNote] = useState('')
  const decide = (decision: 'open' | 'accepted' | 'rejected' | 'done') => run(() => decideProposal(id, decision, note), () => setNote(''))
  if (status !== 'open') {
    return (
      <div className="flex flex-wrap gap-2">
        {status === 'accepted' && (
          <Button aria-label={`Opłacone i wdrożone: ${title}`} loading={pending} onClick={() => decide('done')} variant="brand">
            Opłacone i działa
          </Button>
        )}
        <Button aria-label={`Zmień decyzję: ${title}`} disabled={pending} onClick={() => decide('open')} variant="secondary">
          Zmień decyzję
        </Button>
      </div>
    )
  }
  return (
    <div className="grid gap-3">
      <input aria-label={`Uwaga: ${title}`} className="field-input max-w-lg" maxLength={500} onChange={(event) => setNote(event.target.value)} placeholder="Uwaga, np. „do 500 zł” (niekonieczna)" value={note} />
      <div className="flex flex-wrap gap-2">
        <Button aria-label={`Akceptuję: ${title}`} loading={pending} onClick={() => decide('accepted')} variant="brand">
          Akceptuję
        </Button>
        <Button aria-label={`Nie teraz: ${title}`} disabled={pending} onClick={() => decide('rejected')} variant="secondary">
          Nie teraz
        </Button>
      </div>
    </div>
  )
}

const link = 'min-h-11 text-sm font-medium underline underline-offset-4 disabled:opacity-50'

export function CampaignSwitch({ id, name, active }: { id: number; name: string; active: boolean }) {
  const { pending, run } = useAction()
  return (
    <button aria-label={`${active ? 'Odwołaj' : 'Włącz'} kampanię: ${name}`} className={link} disabled={pending} onClick={() => run(() => toggleCampaign(id, !active))} type="button">
      {active ? 'Odwołaj' : 'Włącz'}
    </button>
  )
}

export function ArticleSwitch({ id, title, active }: { id: number; title: string; active: boolean }) {
  const { pending, run } = useAction()
  return (
    <button aria-label={`${active ? 'Ukryj' : 'Pokaż'} wpis: ${title}`} className={link} disabled={pending} onClick={() => run(() => toggleArticle(id, !active))} type="button">
      {active ? 'Ukryj' : 'Pokaż'}
    </button>
  )
}
