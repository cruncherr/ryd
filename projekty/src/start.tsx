import { useEffect, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'

import Link, { NotFound, useLocation, type PageProps } from '@/lib/nav'
import { PlainError } from '@/lib/storage'
import CatalogPage from '@/pages/Catalog'
import ClientPage from '@/pages/Client'
import EditorPage from '@/pages/EditorPage'
import KitchenPage from '@/pages/Kitchen'
import NewPage from '@/pages/New'
import OfferPage from '@/pages/Offer'
import PartsPage from '@/pages/Parts'
import PhotosPage from '@/pages/PhotosPage'
import ProjectLayout from '@/pages/ProjectLayout'
import ProjectsPage from '@/pages/Projects'
import QuotePage from '@/pages/Quote'
import TasksPage from '@/pages/TasksPage'
import { EmptyState } from '@/ui/action'
import { Toaster } from '@/ui/Toaster'

/** Strony są funkcjami: wczytują dane i zwracają gotowy widok. */
type Page = (props: PageProps) => Promise<ReactNode> | ReactNode
const PROJECT: Record<string, Page> = { '': EditorPage, zdjecia: PhotosPage, rozpiska: PartsPage, wycena: QuotePage, oferta: OfferPage, zadania: TasksPage, klient: ClientPage }
const SINGLE: Record<string, Page> = { '': ProjectsPage, nowy: NewPage, cennik: CatalogPage, kreator: KitchenPage }

async function render(path: string, query: string): Promise<ReactNode> {
  const [first = '', id = '', part = ''] = path.split('/').slice(1)
  const props = { params: Promise.resolve({ id }), searchParams: Promise.resolve(Object.fromEntries(new URLSearchParams(query))) }
  if (first !== 'projekt') return (SINGLE[first] ?? ProjectsPage)(props)
  return ProjectLayout({ ...props, children: await (PROJECT[part] ?? EditorPage)(props) })
}

function problem(error: unknown): ReactNode {
  if (error instanceof NotFound) return <EmptyState title="Nie ma takiego projektu"><Link className="underline underline-offset-4" href="/">Wróć do listy</Link></EmptyState>
  if (!(error instanceof PlainError)) console.error(error)
  return <EmptyState title="Nie udało się otworzyć tej strony">{error instanceof PlainError ? error.message : 'Sprawdź internet i odśwież stronę.'}</EmptyState>
}

function App() {
  const { path, query, version } = useLocation()
  const [view, setView] = useState<{ key: string; node: ReactNode } | null>(null)
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    let live = true
    const timer = setTimeout(() => setSlow(true), 10_000)
    void render(path, query).catch(problem).then((node) => {
      clearTimeout(timer)
      if (!live) return
      setSlow(false)
      setView({ key: path + query, node })
    })
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [path, query, version])
  return (
    <>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-2">
          <Link className="flex min-h-11 items-center font-display text-lg text-brand" href="/">Projekty na wymiar</Link>
          <Link className="inline-flex min-h-11 items-center text-sm underline underline-offset-4" href="/cennik">Cennik i producenci</Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pt-7 pb-16 has-[[data-wide]]:max-w-[110rem] md:pt-10">
        {view ? <div key={view.key}>{view.node}</div> : <p className="text-ink-soft" role="status">{slow ? 'Wczytywanie trwa dłużej niż zwykle. Jeśli nic się nie zmieni, odśwież stronę.' : 'Wczytuję…'}</p>}
      </main>
      <Toaster />
    </>
  )
}

createRoot(document.getElementById('app')!).render(<App />)
