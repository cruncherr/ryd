'use client'

import { useId, useState, type FormEvent } from 'react'

import { useAction } from '@/components/production/Work'
import { Button } from '@/components/ui/Button'
import { saveMeasures } from '@/lib/office/decisions'
type Measures = { width?: number | null; depth?: number | null; height?: number | null; sleepWidth?: number | null; sleepLength?: number | null }

const SIZE = [
  { name: 'width', label: 'Szerokość' },
  { name: 'depth', label: 'Głębokość' },
  { name: 'height', label: 'Wysokość' },
] as const
const SLEEP = [
  { name: 'sleepWidth', label: 'Spanie: szer.' },
  { name: 'sleepLength', label: 'Spanie: dł.' },
] as const

type Name = (typeof SIZE)[number]['name'] | (typeof SLEEP)[number]['name']

const initial = (known: Measures | null | undefined): Partial<Record<Name, string>> =>
  Object.fromEntries([...SIZE, ...SLEEP].flatMap(({ name }) => (known?.[name] ? [[name, String(known[name])]] : [])))

/** Trzy liczby i zapis. Spanie jest osobno, bo nie każdy mebel się rozkłada. Znane już liczby od razu wypełniają pola. */
export function MeasuresForm({ id, title, sleeping, bed, known, basis }: { id: number; title: string; sleeping: boolean; bed: boolean; known?: Measures | null; basis?: string }) {
  const { pending, run } = useAction()
  const [values, setValues] = useState(() => initial(known))
  const prefix = useId()
  const number = (name: Name) => {
    const value = Number(values[name])
    return Number.isFinite(value) && value > 0 ? Math.round(value) : null
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    run(() => saveMeasures({ id, width: number('width'), depth: number('depth'), height: number('height'), sleepWidth: number('sleepWidth'), sleepLength: number('sleepLength') }))
  }
  const field = ({ name, label }: { name: Name; label: string }) => (
    <div className="min-w-0" key={name}>
      <label className="text-sm text-ink-soft" htmlFor={`${prefix}${name}`}>
        {bed && name === 'depth' ? 'Długość' : label}
      </label>
      <input
        autoComplete="off"
        className="field-input tabular mt-1"
        id={`${prefix}${name}`}
        inputMode="numeric"
        onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value.replace(/\D/g, '').slice(0, 3) }))}
        placeholder="cm"
        value={values[name] ?? ''}
      />
    </div>
  )
  return (
    <form aria-label={title} className="mt-4" onSubmit={submit}>
      {basis && <p className="mb-3 text-sm text-ink-soft">{basis}</p>}
      <div className="grid grid-cols-3 gap-2.5">{SIZE.map(field)}</div>
      <div className="mt-2.5 grid grid-cols-3 items-end gap-2.5">
        {sleeping && SLEEP.map(field)}
        <Button aria-label={`Zapisz wymiary: ${title}`} className={sleeping ? '' : 'col-start-3'} disabled={!number('width') || !number('depth') || !number('height')} loading={pending} type="submit" variant="brand">
          Zapisz
        </Button>
      </div>
    </form>
  )
}
