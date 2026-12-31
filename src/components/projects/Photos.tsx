'use client'

import { Camera, Crop, ImagePlus, Ruler, Trash2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useRef, useState, useTransition, type PointerEvent } from 'react'
import { toast } from 'sonner'

import { EmptyState, useAction } from '@/components/production/Work'
import { Button, ButtonLink, Spinner } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { deletePhoto, readPhoto, saveMarks } from '@/lib/projects/actions'
import type { Mark } from '@/lib/projects/marks'
import type { Proposal } from '@/lib/projects/proposal'
import type { Photo } from '@/lib/projects/store'
import type { Design } from '@/lib/projects/types'

import { PdfPages } from './PdfPages'
import { ProposalReview } from './ProposalReview'
import { draw, PAGE_SIDE, send, shrink, toJpeg } from './upload'

/** Zdjęcie, na którym dwa dotknięcia zaznaczają wymiar albo fragment do wycięcia. */
function Annotated({ projectId, photo, busy, canRead, onRead, onAdded }: { projectId: number; photo: Photo; busy: boolean; canRead: boolean; onRead: () => void; onAdded: () => void }) {
  const { pending, run } = useAction()
  const [marks, setMarks] = useState(photo.marks)
  const [points, setPoints] = useState<Array<{ x: number; y: number }>>([])
  const [length, setLength] = useState('')
  const [cutting, setCutting] = useState(false)
  const [saving, setSaving] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const picture = useRef<HTMLImageElement>(null)
  const { width, height } = photo
  const unit = Math.max(width, height) / 100

  const store = (next: Mark[]) => {
    const previous = marks
    setMarks(next)
    run(async () => {
      const result = await saveMarks(photo.id, next)
      if (!result.ok) setMarks(previous)
      return result
    })
  }
  const tap = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const clamp = (value: number) => Math.min(1, Math.max(0, value))
    const point = { x: clamp((event.clientX - box.left) / box.width), y: clamp((event.clientY - box.top) / box.height) }
    const next = points.length >= 2 ? [point] : [...points, point]
    setPoints(next)
    if (next.length === 2 && !cutting) requestAnimationFrame(() => input.current?.focus())
  }
  const [a, b] = points
  const area = a && b ? { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) } : null
  const cut = async () => {
    if (!area || !picture.current) return
    if (area.width < 0.03 || area.height < 0.03) return void toast.error('Zaznacz większy fragment: dotknij dwóch przeciwległych rogów.')
    setSaving(true)
    let problem: string | null
    try {
      problem = await send(projectId, await toJpeg(draw(picture.current, photo, PAGE_SIDE, area)))
    } catch {
      problem = 'Nie udało się wyciąć fragmentu.'
    }
    setSaving(false)
    if (problem) return void toast.error(problem)
    setPoints([])
    setCutting(false)
    toast('Fragment jest na końcu listy.')
    onAdded()
  }
  const line = (x1: number, y1: number, x2: number, y2: number) => <line stroke="#e11900" strokeWidth={unit * 0.4} x1={x1 * width} x2={x2 * width} y1={y1 * height} y2={y2 * height} />
  const dot = (x: number, y: number, key: string) => <circle cx={x * width} cy={y * height} fill="#e11900" key={key} r={unit * 0.8} stroke="#fff" strokeWidth={unit * 0.2} />

  return (
    <li className="grid gap-5 border-t border-line pt-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <div className="relative overflow-hidden rounded-[var(--radius-panel)] bg-stage">
        {/* Prywatny plik za logowaniem: bez pośrednika, który trzymałby jego kopię. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt="Pomieszczenie lub rysunek klienta" className="block h-auto w-full" height={height} ref={picture} src={`/praca/projekty/${projectId}/zdjecia-pliki/${photo.id}`} width={width} />
        <svg aria-hidden="true" className="absolute inset-0 size-full cursor-crosshair" onPointerUp={tap} viewBox={`0 0 ${width} ${height}`}>
          {marks.map((mark) => (
            <g key={mark.id}>
              {line(mark.x1, mark.y1, mark.x2, mark.y2)}
              {dot(mark.x1, mark.y1, 'a')}
              {dot(mark.x2, mark.y2, 'b')}
              <text fill="#111" fontSize={unit * 3} fontWeight="600" paintOrder="stroke" stroke="#fff" strokeWidth={unit * 0.8} textAnchor="middle" x={((mark.x1 + mark.x2) / 2) * width} y={((mark.y1 + mark.y2) / 2) * height}>
                {mark.length}
              </text>
            </g>
          ))}
          {a && b && !cutting && line(a.x, a.y, b.x, b.y)}
          {area && cutting && <rect fill="#e11900" fillOpacity={0.12} height={area.height * height} stroke="#e11900" strokeWidth={unit * 0.4} width={area.width * width} x={area.x * width} y={area.y * height} />}
          {points.map((point, index) => dot(point.x, point.y, String(index)))}
        </svg>
      </div>
      <div className="min-w-0">
        <div aria-label="Co zaznaczasz" className="flex gap-2" role="group">
          {([[false, 'Wymiar', Ruler], [true, 'Fragment', Crop]] as const).map(([value, label, Icon]) => (
            <button aria-pressed={cutting === value} className={cn('btn h-11 border px-4 text-sm', cutting === value ? 'border-ink bg-ink text-paper' : 'border-line-strong')} key={label} onClick={() => { setCutting(value); setPoints([]) }} type="button">
              <Icon aria-hidden="true" size={16} strokeWidth={1.75} /> {label}
            </button>
          ))}
        </div>
        {cutting ? (
          <div className="mt-3">
            <p className="text-ink-soft">{points.length === 0 ? 'Na stronie jest kilka rysunków? Dotknij rogu tego, który chcesz wyciąć.' : points.length === 1 ? 'Dotknij przeciwległego rogu.' : 'Fragment będzie osobnym rysunkiem do odczytu.'}</p>
            {area && <Button className="mt-3" loading={saving} onClick={() => void cut()} variant="secondary">Wytnij fragment</Button>}
          </div>
        ) : points.length === 2 ? (
          <form
            className="mt-3 flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              const value = Number(length)
              if (!a || !b || !Number.isInteger(value) || value < 1 || value > 30000) return void toast.error('Podaj wymiar w pełnych milimetrach, np. 2450.')
              store([...marks, { id: crypto.randomUUID(), x1: a.x, y1: a.y, x2: b.x, y2: b.y, length: value }])
              setPoints([])
              setLength('')
            }}
          >
            <label className="min-w-0 flex-1">
              <span className="field-label">Długość odcinka (mm)</span>
              <input autoComplete="off" className="field-input tabular" inputMode="numeric" onChange={(event) => setLength(event.target.value.replace(/\D/g, ''))} ref={input} required value={length} />
            </label>
            <Button className="h-13" loading={pending} type="submit" variant="secondary">
              Zapisz
            </Button>
          </form>
        ) : (
          <p className="mt-2 text-ink-soft">{points.length === 1 ? 'Dotknij drugiego końca odcinka.' : 'Dotknij na zdjęciu początku i końca odcinka, a potem wpisz jego długość. Na rysunku z wymiarami możesz to pominąć.'}</p>
        )}
        {marks.length > 0 && (
          <ul className="tabular mt-4 divide-y divide-line border-y border-line">
            {marks.map((mark, index) => (
              <li className="flex items-center justify-between" key={mark.id}>
                {index + 1}. {mark.length} mm
                <button aria-label={`Usuń wymiar ${mark.length} mm`} className="icon-btn text-ink-soft" disabled={pending} onClick={() => store(marks.filter(({ id }) => id !== mark.id))} type="button">
                  <Trash2 aria-hidden="true" size={16} strokeWidth={1.7} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 flex flex-wrap gap-3">
          <Button disabled={!canRead || busy} loading={busy} onClick={onRead} variant="brand">
            {busy ? 'Odczytuję…' : 'Odczytaj i zrób projekt'}
          </Button>
          <Button loading={pending} onClick={() => window.confirm('Usunąć to zdjęcie z projektu?') && run(() => deletePhoto(photo.id))} variant="secondary">
            Usuń zdjęcie
          </Button>
        </div>
      </div>
    </li>
  )
}

export function Photos({ id, photos, design, revision, canRead }: { id: number; photos: Photo[]; design: Design; revision: number; canRead: boolean }) {
  const router = useRouter()
  const [uploading, startUpload] = useTransition()
  const [pdf, setPdf] = useState<File | null>(null)
  const [reading, setReading] = useState<number | null>(null)
  const [proposal, setProposal] = useState<{ photo: Photo; data: Proposal } | null>(null)

  const upload = (files: FileList | null) => {
    const list = [...(files ?? [])]
    const document = list.find((file) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name))
    if (document) return setPdf(document)
    if (list.length === 0) return
    startUpload(async () => {
      for (const file of list) {
        const problem = await shrink(file).then((image) => send(id, image), () => 'Tego zdjęcia nie da się przygotować do wysłania.')
        if (problem) toast.error(problem)
      }
      router.refresh()
    })
  }
  const read = async (photo: Photo) => {
    setReading(photo.id)
    try {
      const result = await readPhoto(photo.id)
      if (result.ok) setProposal({ photo, data: result.proposal })
      else toast.error(result.message)
    } catch {
      toast.error('Odczyt został przerwany. Spróbuj ponownie.')
    } finally {
      setReading(null)
    }
  }

  if (proposal) return <ProposalReview design={design} id={id} image={`/praca/projekty/${id}/zdjecia-pliki/${proposal.photo.id}`} onCancel={() => setProposal(null)} proposal={proposal.data} revision={revision} />

  const picker = 'btn h-12 cursor-pointer px-6 text-[0.9375rem] focus-within:outline-2 focus-within:outline-offset-3'
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <label className={`${picker} bg-brand text-paper`}>
          <Camera aria-hidden="true" size={18} strokeWidth={1.7} /> Zrób zdjęcie
          <input accept="image/*" capture="environment" className="sr-only" disabled={uploading} onChange={(event) => { upload(event.target.files); event.target.value = '' }} type="file" />
        </label>
        <label className={`${picker} border border-line-strong`}>
          <ImagePlus aria-hidden="true" size={18} strokeWidth={1.7} /> Wybierz zdjęcie lub PDF
          <input accept="image/*,application/pdf" className="sr-only" disabled={uploading} multiple onChange={(event) => { upload(event.target.files); event.target.value = '' }} type="file" />
        </label>
        <ButtonLink href={`/praca/projekty/${id}`} variant="secondary">Przejdź do projektu 3D</ButtonLink>
        {uploading && <span className="flex items-center gap-2 text-sm text-ink-soft"><Spinner /> Dodaję zdjęcie…</span>}
      </div>
      <p className="mt-4 max-w-[65ch] text-sm text-ink-soft">
        {canRead ? 'Przy odczycie zdjęcie i zaznaczone wymiary trafiają do zewnętrznej usługi AI. Nazwiska i adresu z karty klienta nie wysyłamy, więc nie pisz ich też na rysunku.' : 'Odczyt zdjęć nie jest jeszcze włączony: w ustawieniach hostingu brakuje modelu AI. Zdjęcia, wymiary i ręczne projektowanie działają bez niego.'}
      </p>
      {pdf ? (
        <PdfPages file={pdf} key={`${pdf.name}${pdf.size}`} onClose={(added) => { setPdf(null); if (added) router.refresh() }} projectId={id} />
      ) : photos.length === 0 ? (
        <div className="mt-8"><EmptyState title="Nie ma jeszcze zdjęć">Dodaj zdjęcie pomieszczenia albo kartki z rysunkiem i wymiarami. Możesz też wczytać PDF od architekta.</EmptyState></div>
      ) : (
        <ul className="mt-8 grid gap-8">
          {photos.map((photo) => <Annotated busy={reading === photo.id} canRead={canRead && reading === null || reading === photo.id} key={photo.id} onAdded={() => router.refresh()} onRead={() => void read(photo)} photo={photo} projectId={id} />)}
        </ul>
      )}
    </>
  )
}
