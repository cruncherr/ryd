'use client'

import { Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/Button'
import { saveDesign } from '@/lib/projects/actions'
import { LIBRARY } from '@/lib/projects/library'
import { applyProposal, type Proposal, type ProposalCabinet, type ProposalOpening } from '@/lib/projects/proposal'
import { OPENING_KINDS, WALLS, type Design, type Wall } from '@/lib/projects/types'

import { Check, Select } from './CabinetPanel'
import { NumberField } from './NumberField'

const walls = WALLS.map((wall) => <option key={wall} value={wall}>{wall}</option>)
const Remove = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button aria-label={`Usuń: ${label}`} className="icon-btn shrink-0 self-end text-ink-soft" onClick={onClick} type="button"><Trash2 aria-hidden="true" size={17} strokeWidth={1.7} /></button>
)

/** Sprawdzenie odczytu obok zdjęcia. Nic nie trafia do projektu, dopóki właściciel tego nie zatwierdzi. */
export function ProposalReview({ id, revision, design, proposal, image, onCancel }: { id: number; revision: number; design: Design; proposal: Proposal; image: string; onCancel: () => void }) {
  const router = useRouter()
  const [draft, setDraft] = useState(proposal)
  const [replace, setReplace] = useState(false)
  const [pending, start] = useTransition()
  const { room } = draft
  const cabinetAt = (key: string, change: Partial<ProposalCabinet>) => setDraft((current) => ({ ...current, cabinets: current.cabinets.map((item) => (item.id === key ? { ...item, ...change } : item)) }))
  const openingAt = (key: string, change: Partial<ProposalOpening>) => setDraft((current) => ({ ...current, openings: current.openings.map((item) => (item.id === key ? { ...item, ...change } : item)) }))
  const roomField = (label: string, key: 'width' | 'depth' | 'height', min: number, max: number) => <NumberField empty label={label} max={max} min={min} onChange={(value) => setDraft({ ...draft, room: { ...room, [key]: value } })} placeholder={`zostanie ${design.room[key]}`} uncertain={!room.sure || room[key] === null} value={room[key]} />

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]" data-wide="">
      <div className="lg:sticky lg:top-4 lg:self-start">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="Odczytywane zdjęcie lub rysunek" className="max-h-[80svh] w-full rounded-[var(--radius-panel)] bg-stage object-contain" src={image} />
      </div>
      <div className="min-w-0">
        <h2 className="display-4">Sprawdź odczyt</h2>
        <p className="mt-2 text-ink-soft">Porównaj liczby ze zdjęciem. Żółte pola są niepewne albo puste. Puste wymiary szafek przyjmą wartość z biblioteki.</p>
        {draft.notes.length > 0 && (
          <ul className="mt-4 list-disc rounded-[var(--radius-field)] bg-notice py-3 pr-4 pl-9 text-[0.9375rem]">{draft.notes.map((note, index) => <li key={index}>{note}</li>)}</ul>
        )}
        <h3 className="mt-6 mb-3 font-medium">Pomieszczenie</h3>
        <div className="grid grid-cols-3 gap-3">
          {roomField('Ściana A', 'width', 300, 20000)}
          {roomField('Ściana B', 'depth', 300, 20000)}
          {roomField('Wysokość', 'height', 1000, 6000)}
        </div>
        <div className="mt-3 max-w-56">
          <NumberField empty label="Takich samych kompletów" max={100} min={1} onChange={(copies) => setDraft({ ...draft, copies })} placeholder={`zostanie ${design.copies}`} unit="szt." value={draft.copies} />
        </div>
        {draft.openings.length > 0 && <h3 className="mt-6 font-medium">Okna, drzwi i przeszkody</h3>}
        <ul>
          {draft.openings.map((item) => {
            const field = (label: string, key: 'offset' | 'width' | 'height' | 'elevation', min: number, max: number) => <NumberField empty label={label} max={max} min={min} onChange={(value) => openingAt(item.id, { [key]: value })} uncertain={!item.sure || item[key] === null} unit="" value={item[key]} />
            return (
              <li className="border-b border-line py-3" key={item.id}>
                <div className="flex gap-2">
                  <Select className="min-w-0 flex-1" label="Co" onChange={(kind) => openingAt(item.id, { kind: kind as ProposalOpening['kind'] })} value={item.kind}>{OPENING_KINDS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}</Select>
                  <Select className="w-20" label="Ściana" onChange={(wall) => openingAt(item.id, { wall: wall as Wall })} value={item.wall}>{walls}</Select>
                  <Remove label="otwór" onClick={() => setDraft({ ...draft, openings: draft.openings.filter((entry) => entry.id !== item.id) })} />
                </div>
                <div className="mt-2 grid grid-cols-4 gap-2">{field('Od lewej', 'offset', 0, 20000)}{field('Szerokość', 'width', 10, 10000)}{field('Wysokość', 'height', 10, 5000)}{field('Od podłogi', 'elevation', 0, 5000)}</div>
              </li>
            )
          })}
        </ul>
        <h3 className="mt-6 font-medium">Szafki</h3>
        {draft.cabinets.length === 0 && <p className="mt-2 text-ink-soft">Na zdjęciu nie ma narysowanych szafek. Dodasz je z biblioteki w projekcie 3D.</p>}
        <ul>
          {draft.cabinets.map((item, index) => {
            const field = (label: string, key: 'offset' | 'width' | 'height' | 'depth', min: number, max: number) => <NumberField empty label={label} max={max} min={min} onChange={(value) => cabinetAt(item.id, { [key]: value })} uncertain={!item.sure || item[key] === null} unit="" value={item[key]} />
            return (
              <li className="border-b border-line py-3" key={item.id}>
                <div className="flex gap-2">
                  <Select className="min-w-0 flex-1" label={`Szafka ${index + 1}${item.name ? `: ${item.name}` : ''}`} onChange={(template) => cabinetAt(item.id, { template, name: '' })} value={item.template}>{LIBRARY.map(({ key, shape }) => <option key={key} value={key}>{shape.name}</option>)}</Select>
                  <Select className="w-20" label="Ściana" onChange={(wall) => cabinetAt(item.id, { wall: wall as Wall })} value={item.wall}>{walls}</Select>
                  <Remove label={`szafka ${index + 1}`} onClick={() => setDraft({ ...draft, cabinets: draft.cabinets.filter((entry) => entry.id !== item.id) })} />
                </div>
                <div className="mt-2 grid grid-cols-4 gap-2">{field('Od lewej', 'offset', 0, 20000)}{field('Szerokość', 'width', 10, 4000)}{field('Wysokość', 'height', 10, 3000)}{field('Głębokość', 'depth', 10, 1200)}</div>
              </li>
            )
          })}
        </ul>
        {design.cabinets.length + design.openings.length > 0 && <div className="mt-4"><Check checked={replace} label="Zastąp dotychczasowe szafki i otwory" onChange={setReplace} /></div>}
        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            loading={pending}
            onClick={() =>
              start(async () => {
                try {
                  const result = await saveDesign(id, revision, applyProposal(draft, design, replace, () => crypto.randomUUID()))
                  if (result.ok) router.push(`/praca/projekty/${id}`)
                  else toast.error(result.message)
                } catch {
                  toast.error('Nie udało się zapisać. Sprawdź internet i spróbuj ponownie.')
                }
              })
            }
            variant="brand"
          >
            Zatwierdź i otwórz projekt
          </Button>
          <Button onClick={onCancel} variant="secondary">Odrzuć odczyt</Button>
        </div>
      </div>
    </div>
  )
}
