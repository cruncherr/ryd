'use client'

import { Minus, Plus, RotateCcw, RotateCw } from 'lucide-react'
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent, type Ref } from 'react'

import type { Model3D, Size3D } from '@/lib/models3d'
import type { FurnitureScene, Upholstery } from '@/lib/models3d/scene'
import { cn } from '@/lib/cn'

export type Model3DHandle = { download: (name: string) => Promise<void> }

type Props = {
  model: Model3D
  title: string
  size: Size3D
  upholstery: Upholstery | null
  className?: string
  /** Uchwyt do pobrania pliku z bieżącym wyglądem mebla. */
  handle?: Ref<Model3DHandle>
}

const STEP = 30

const TOOLS = [
  { label: 'Obróć w lewo', icon: RotateCw, turn: -STEP },
  { label: 'Obróć w prawo', icon: RotateCcw, turn: STEP },
  { label: 'Przybliż', icon: Plus, zoom: 0.8 },
  { label: 'Oddal', icon: Minus, zoom: 1.25 },
]

/**
 * Mebel w 3D: obraca się palcem lub myszą, przyciskami i strzałkami.
 * Biblioteka i pliki modelu pobierają się dopiero po otwarciu podglądu, więc strona produktu pozostaje lekka.
 */
export function Model3DView({ model, title, size, upholstery, className, handle }: Props) {
  const stage = useRef<HTMLDivElement>(null)
  const scene = useRef<FurnitureScene | null>(null)
  const latest = useRef({ size, upholstery })
  const [state, setState] = useState(0)
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [touched, setTouched] = useState(false)
  const wanted = useRef(0)

  const show = useCallback((index: number) => {
    wanted.current = index
    setState(index)
    if (!scene.current) return
    setStatus('loading')
    scene.current.show(index).then(
      (shown) => shown && setStatus('ready'),
      () => setStatus('failed'),
    )
  }, [])

  useEffect(() => {
    let closed = false
    const container = stage.current
    if (!container) return
    void import('@/lib/models3d/scene')
      .then(async ({ FurnitureScene: Furniture }) => {
        if (closed) return
        const created = new Furniture(container, model, latest.current.size)
        scene.current = created
        created.setUpholstery(latest.current.upholstery)
        if (await created.show(wanted.current)) setStatus('ready')
      })
      .catch(() => !closed && setStatus('failed'))
    return () => {
      closed = true
      scene.current?.dispose()
      scene.current = null
    }
  }, [model])

  useEffect(() => {
    latest.current = { size, upholstery }
    scene.current?.setSize(size)
    scene.current?.setUpholstery(upholstery)
  }, [size, upholstery])

  useImperativeHandle(handle, () => ({ download: async (name) => scene.current?.download(name) }), [])

  const onKeyDown = (event: KeyboardEvent) => {
    const actions: Record<string, () => void> = {
      ArrowLeft: () => scene.current?.turn(-STEP / 2),
      ArrowRight: () => scene.current?.turn(STEP / 2),
      '+': () => scene.current?.zoom(0.85),
      '-': () => scene.current?.zoom(1.18),
    }
    const action = actions[event.key]
    if (!action) return
    event.preventDefault()
    setTouched(true)
    action()
  }

  return (
    <div className={cn('stage aspect-[4/3]', className)}>
      <div
        aria-label={`Model 3D: ${title}. Strzałki w lewo i w prawo obracają, plus i minus zmieniają zbliżenie.`}
        className="absolute inset-0 cursor-grab outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink active:cursor-grabbing"
        data-model3d={status}
        onKeyDown={onKeyDown}
        onPointerDown={() => setTouched(true)}
        ref={stage}
        role="application"
        tabIndex={0}
      />

      {status !== 'ready' && (
        <p aria-live="polite" className="pointer-events-none absolute inset-0 grid place-items-center px-8 text-center text-sm text-ink-soft">
          {status === 'loading' ? 'Wczytuję model 3D…' : 'Ta przeglądarka nie pokaże modelu 3D. Zobacz mebel na zdjęciach.'}
        </p>
      )}

      {status === 'ready' && !touched && (
        <p className="pointer-events-none absolute bottom-3 left-3 flex h-11 items-center rounded-full bg-paper/90 px-3.5 text-xs text-ink-soft sm:text-sm"><span className="sm:hidden">Obróć palcem</span><span className="max-sm:hidden">Przesuń, żeby obrócić</span></p>
      )}

      {status !== 'failed' && (
        <>
          {model.states.length > 1 && (
            <div aria-label="Ustawienie mebla" className="absolute top-3 left-3 flex max-w-[calc(100%-1.5rem)] gap-1 overflow-x-auto rounded-full bg-paper/90 p-1 [scrollbar-width:none]" role="group">
              {model.states.map((item, index) => (
                <button
                  aria-pressed={index === state}
                  className={cn('pressable h-9 shrink-0 rounded-full px-3 text-sm font-medium transition-colors duration-150 ease-out', index === state ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink')}
                  key={item.file}
                  onClick={() => show(index)}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
          <div className="absolute right-3 bottom-3 flex gap-1">
            {TOOLS.map(({ label, icon: Icon, turn, zoom }) => (
              <button
                aria-label={label}
                className="icon-btn bg-paper/90"
                key={label}
                onClick={() => {
                  setTouched(true)
                  if (turn) scene.current?.turn(turn)
                  if (zoom) scene.current?.zoom(zoom)
                }}
                type="button"
              >
                <Icon aria-hidden="true" size={18} strokeWidth={1.75} />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
