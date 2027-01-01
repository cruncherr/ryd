'use client'

import { Download } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'

import { useAction } from '@/components/production/Work'
import { Model3DView, type Model3DHandle } from '@/components/product/Model3DView'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import type { Model3D, Size3D } from '@/lib/models3d'
import { saveMeasures } from '@/lib/office/decisions'

type Shade = { id: string; name: string; color: string; imageUrl?: string | null }

type Props = {
  id: number
  slug: string
  title: string
  model: Model3D
  size: Size3D
  measured: boolean
  sleeping: boolean
  bed: boolean
  sleep: { width: number | null; length: number | null }
  colors: Shade[]
  fabrics: Array<{ id: number; name: string; colors: Shade[] }>
}

type Name = 'width' | 'depth' | 'height' | 'sleepWidth' | 'sleepLength'
const LIMIT = 600

/** Edytor modelu: wpisany wymiar od razu zmienia bryłę, a zapis trafia do sklepu. */
export function ModelEditor({ id, slug, title, model, size, measured, sleeping, bed, sleep, colors, fabrics }: Props) {
  const { pending, run } = useAction()
  const viewer = useRef<Model3DHandle>(null)
  const [values, setValues] = useState<Record<Name, string>>({
    width: String(size.width),
    depth: String(size.depth),
    height: String(size.height),
    sleepWidth: sleep.width ? String(sleep.width) : '',
    sleepLength: sleep.length ? String(sleep.length) : '',
  })
  const [fabric, setFabric] = useState('')
  const [shade, setShade] = useState<Shade | null>(colors[0] ?? null)

  const { width, depth, height } = values
  const current = useMemo<Size3D>(() => {
    // W trakcie pisania liczba bywa jeszcze za mała: wtedy bryła czeka na resztę cyfr.
    const side = (value: string, fallback: number) => (Number(value) >= 30 && Number(value) <= LIMIT ? Number(value) : fallback)
    return { width: side(width, size.width), depth: side(depth, size.depth), height: side(height, size.height) }
  }, [width, depth, height, size])
  const upholstery = useMemo(() => (shade ? { color: shade.color, imageUrl: shade.imageUrl } : null), [shade])
  const shades = fabrics.find((item) => String(item.id) === fabric)?.colors ?? colors

  const number = (name: Name) => (Number(values[name]) > 0 ? Number(values[name]) : null)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    run(() => saveMeasures({ id, width: number('width'), depth: number('depth'), height: number('height'), sleepWidth: number('sleepWidth'), sleepLength: number('sleepLength') }))
  }

  const field = (name: Name, label: string) => (
    <div className="min-w-0" key={name}>
      <label className="text-sm text-ink-soft" htmlFor={`model-${name}`}>
        {label}
      </label>
      <div className="relative mt-1">
        <input
          autoComplete="off"
          className="field-input tabular pr-10"
          id={`model-${name}`}
          inputMode="numeric"
          onChange={(event) => {
            const { value } = event.target
            setValues((before) => ({ ...before, [name]: value.replace(/\D/g, '').slice(0, 3) }))
          }}
          value={values[name]}
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-4 grid place-items-center text-sm text-ink-faint">
          cm
        </span>
      </div>
    </div>
  )

  return (
    <div className="mt-6 grid gap-x-10 gap-y-8 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-7">
        <Model3DView handle={viewer} model={model} size={current} title={title} upholstery={upholstery} />
        <p className="mt-3 max-w-[62ch] text-sm text-ink-soft">
          {measured
            ? 'Model ma wymiary ze sklepu, więc jest w skali 1:1. Zmiana wymiaru poszerza siedzisko, a boki i oparcie zachowują kształt.'
            : 'Kształt jest odtworzony ze zdjęć, a wymiary poniżej to szacunek. Zmierz mebel i popraw liczby, a model będzie w skali 1:1.'}
        </p>
      </div>

      <div className="min-w-0 lg:col-span-5">
        <form aria-label="Wymiary modelu" onSubmit={submit}>
          <h2 className="display-4">Wymiary</h2>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            {field('width', 'Szerokość')}
            {field('depth', bed ? 'Długość' : 'Głębokość')}
            {field('height', 'Wysokość')}
          </div>
          {sleeping && (
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              {field('sleepWidth', 'Spanie: szerokość')}
              {field('sleepLength', 'Spanie: długość')}
            </div>
          )}
          <Button className="mt-4 w-full" disabled={!number('width') || !number('depth') || !number('height')} loading={pending} type="submit" variant="brand">
            {measured ? 'Zapisz wymiary' : 'Zapisz i włącz sprzedaż'}
          </Button>
        </form>

        <section aria-labelledby="tkanina" className="mt-8">
          <h2 className="display-4" id="tkanina">
            Tkanina
          </h2>
          <label className="mt-3 block text-sm text-ink-soft" htmlFor="model-tkanina">
            Kolekcja
          </label>
          <select
            className="field-input mt-1"
            id="model-tkanina"
            onChange={(event) => {
              const { value } = event.target
              setFabric(value)
              setShade((fabrics.find((item) => String(item.id) === value)?.colors ?? colors)[0] ?? null)
            }}
            value={fabric}
          >
            <option value="">Kolor ze zdjęć</option>
            {fabrics.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <div aria-label="Kolor" className="mt-3 flex flex-wrap gap-2" role="group">
            {shades.map((item) => (
              <button
                aria-label={item.name}
                aria-pressed={item.id === shade?.id}
                className={cn('pressable size-10 rounded-full bg-cover ring-1 ring-black/10 ring-offset-2 ring-offset-paper', item.id === shade?.id && 'ring-2 ring-ink')}
                key={item.id}
                onClick={() => setShade(item)}
                style={{ backgroundColor: item.color, backgroundImage: item.imageUrl ? `url("${item.imageUrl}")` : undefined }}
                title={item.name}
                type="button"
              />
            ))}
          </div>
          {shade && <p className="mt-2 text-sm text-ink-soft">Wybrany: {shade.name}</p>}
        </section>

        <section aria-labelledby="plik" className="mt-8 border-t border-line pt-6">
          <h2 className="display-4" id="plik">
            Plik do edycji
          </h2>
          <p className="mt-2 text-sm text-ink-soft">Zapisze mebel z tym rozmiarem, tkaniną i ustawieniem. Plik GLB otworzy Blender, SketchUp, Windows i telefon.</p>
          <Button className="mt-3" onClick={() => void viewer.current?.download(`${slug}-${current.width}x${current.depth}x${current.height}`)} variant="secondary">
            <Download aria-hidden="true" size={17} strokeWidth={1.75} />
            Pobierz model 3D
          </Button>
        </section>
      </div>
    </div>
  )
}
