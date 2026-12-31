'use client'

import type { PDFDocumentProxy } from 'pdfjs-dist'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { Button, Spinner } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { plural } from '@/lib/production/format'

import { openPdf, renderPage } from './pdf'
import { PAGE_SIDE, send, toJpeg } from './upload'

const MAX_PAGES = 60

/** Wybór stron z PDF. Jeden plik architekta często obejmuje kilka mieszkań, więc do projektu trafiają tylko zaznaczone strony. */
export function PdfPages({ projectId, file, onClose }: { projectId: number; file: File; onClose: (added: boolean) => void }) {
  const [pages, setPages] = useState<Array<{ number: number; image: string }>>([])
  const [total, setTotal] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const [chosen, setChosen] = useState<number[]>([])
  const [progress, setProgress] = useState<number | null>(null)
  const pdf = useRef<PDFDocumentProxy | null>(null)

  useEffect(() => {
    let active = true
    let opened: PDFDocumentProxy | null = null
    void (async () => {
      try {
        opened = await openPdf(file)
        if (!active) return
        pdf.current = opened
        const count = Math.min(MAX_PAGES, opened.numPages)
        setTotal(count)
        for (let number = 1; number <= count && active; number += 1) {
          const image = (await renderPage(opened, number, 480)).toDataURL('image/jpeg', 0.8)
          if (active) setPages((list) => [...list, { number, image }])
        }
      } catch {
        if (active) setFailed(true)
      }
    })()
    return () => {
      active = false
      pdf.current = null
      void opened?.loadingTask.destroy()
    }
  }, [file])

  const add = async () => {
    const source = pdf.current
    if (!source) return
    let done = 0
    for (const number of chosen) {
      setProgress(done + 1)
      let problem: string | null
      try {
        problem = await send(projectId, await toJpeg(await renderPage(source, number, PAGE_SIDE)))
      } catch {
        problem = 'Nie udało się otworzyć tej strony.'
      }
      if (problem) toast.error(`Strona ${number}: ${problem}`)
      else done += 1
    }
    setProgress(null)
    onClose(done > 0)
  }

  if (failed) {
    return (
      <div className="mt-6 rounded-[var(--radius-field)] bg-notice px-5 py-4" role="alert">
        <p>Tego PDF nie da się otworzyć. Może jest zabezpieczony hasłem albo uszkodzony. Zapisz jego strony jako zdjęcia i dodaj je osobno.</p>
        <Button className="mt-3" onClick={() => onClose(false)} size="sm" variant="secondary">
          Zamknij
        </Button>
      </div>
    )
  }
  return (
    <section aria-label="Strony z pliku PDF" className="mt-8">
      <h2 className="display-4">Wybierz strony tego projektu</h2>
      <p className="mt-1 text-ink-soft">
        {file.name}
        {total !== null && ` · ${total} ${plural(total, 'strona', 'strony', 'stron')}`}
        {pages.length < (total ?? 1) && ' · wczytuję…'}
      </p>
      <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {pages.map(({ number, image }) => {
          const on = chosen.includes(number)
          return (
            <li key={number}>
              <label className={cn('block cursor-pointer rounded-[var(--radius-field)] border-2 bg-surface p-1.5 focus-within:outline-2 focus-within:outline-offset-2', on ? 'border-brand' : 'border-line')}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt={`Podgląd strony ${number}`} className="aspect-[1.414] w-full object-contain" src={image} />
                <span className="flex min-h-9 items-center gap-2 px-1 text-sm">
                  <input checked={on} className="size-5 accent-brand" onChange={() => setChosen(on ? chosen.filter((item) => item !== number) : [...chosen, number].sort((a, b) => a - b))} type="checkbox" />
                  Strona {number}
                </span>
              </label>
            </li>
          )
        })}
      </ul>
      {pages.length === 0 && <Spinner className="mt-4 size-6" />}
      <div className="mt-6 flex flex-wrap gap-3">
        <Button disabled={chosen.length === 0} loading={progress !== null} onClick={() => void add()} variant="brand">
          {progress !== null ? `Dodaję ${progress} z ${chosen.length}…` : chosen.length > 0 ? `Dodaj zaznaczone strony (${chosen.length})` : 'Zaznacz strony'}
        </Button>
        <Button disabled={progress !== null} onClick={() => onClose(false)} variant="secondary">
          Anuluj
        </Button>
      </div>
    </section>
  )
}
