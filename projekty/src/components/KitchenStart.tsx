import { useRef, useState } from 'react'

import type { Catalog, Design } from '@/lib/types'

import { ClientForm } from './ClientForm'
import { Planner } from './Planner'

/** Najpierw kuchnia, na końcu dane klienta: bez nich projektu nie da się zapisać. */
export function KitchenStart({ catalog }: { catalog: Catalog }) {
  const [design, setDesign] = useState<Design | null>(null)
  const form = useRef<HTMLDivElement>(null)
  const accept = (next: Design) => {
    setDesign(next)
    requestAnimationFrame(() => {
      form.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    })
  }
  return (
    <>
      <div className={design ? 'hidden' : undefined}>
        <Planner acceptLabel="Zapisz jako projekt" catalog={catalog} onAccept={accept} />
      </div>
      {design && (
        <div className="max-w-2xl" ref={form}>
          <h2 className="display-4">Dane klienta</h2>
          <p className="mt-2 mb-6 text-ink-soft">Projekt będzie podpisany tymi danymi. Potem otworzy się w edytorze, gdzie zmienisz każdą szafkę.</p>
          <ClientForm design={design} />
          <button className="mt-5 min-h-11 underline underline-offset-4" onClick={() => setDesign(null)} type="button">Wróć do kuchni</button>
        </div>
      )}
    </>
  )
}
