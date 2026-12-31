import { useEffect, useState, type ComponentType, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { toast } from 'sonner'

import CatalogPage from '@/app/(praca)/praca/(panel)/projekty/cennik/page'
import NewPage from '@/app/(praca)/praca/(panel)/projekty/nowy/page'
import ListPage from '@/app/(praca)/praca/(panel)/projekty/page'
import ProjectLayout from '@/app/(praca)/praca/(panel)/projekty/[id]/layout'
import EditorPage from '@/app/(praca)/praca/(panel)/projekty/[id]/page'
import ClientPage from '@/app/(praca)/praca/(panel)/projekty/[id]/klient/page'
import OfferPage from '@/app/(praca)/praca/(panel)/projekty/[id]/oferta/page'
import PartsPage from '@/app/(praca)/praca/(panel)/projekty/[id]/rozpiska/page'
import QuotePage from '@/app/(praca)/praca/(panel)/projekty/[id]/wycena/page'
import TasksPage from '@/app/(praca)/praca/(panel)/projekty/[id]/zadania/page'
import PhotosPage from '@/app/(praca)/praca/(panel)/projekty/[id]/zdjecia/page'
import { Logo } from '@/components/brand/Logo'
import { Toaster } from '@/components/layout/Toaster'
import { buildReport } from '@/lib/projects/cutlist'
import { cutlistCsv, machineZip } from '@/lib/projects/mpr'
import { loadProject } from '@/lib/projects/store'

import { startOver } from './baza'
import Link, { navigate, refresh, useLocation } from './next'
import { addPhoto, preparePhotos } from './zdjecia'

/** Strony panelu są funkcjami serwera; tutaj wywołujemy je w przeglądarce i pokazujemy wynik. */
type Page = (props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) => Promise<ReactNode> | ReactNode
const PROJECT = { '': EditorPage, zdjecia: PhotosPage, rozpiska: PartsPage, wycena: QuotePage, oferta: OfferPage, zadania: TasksPage, klient: ClientPage } as unknown as Record<string, Page>
const SINGLE = { '': ListPage, nowy: NewPage, cennik: CatalogPage } as unknown as Record<string, Page>

async function render(path: string, query: string): Promise<ReactNode> {
  const [first = '', second = ''] = path.split('/').slice(3)
  const params = Promise.resolve({ id: first })
  const props = { params, searchParams: Promise.resolve(Object.fromEntries(new URLSearchParams(query))) }
  if (!/^\d+$/.test(first)) return (SINGLE[first] ?? SINGLE['']!)(props)
  await preparePhotos(Number(first))
  const Layout = ProjectLayout as unknown as (props: object) => Promise<ReactNode>
  return Layout({ params, children: await (PROJECT[second] ?? PROJECT['']!)(props) })
}

function App() {
  const { path, query, version } = useLocation()
  const [view, setView] = useState<{ key: string; node: ReactNode } | null>(null)
  useEffect(() => {
    let live = true
    render(path, query).then(
      (node) => live && setView({ key: path + query, node }),
      (error: Error) => {
        if (!live) return
        if (error.message !== 'NOT_FOUND') console.error(error)
        setView({ key: path, node: <p>Nie ma takiego projektu. <Link className="underline underline-offset-4" href="/praca/projekty">Wróć do listy</Link></p> })
      },
    )
    return () => {
      live = false
    }
  }, [path, query, version])
  return (
    <>
      <p className="bg-notice px-5 py-2.5 text-center text-sm">
        Wersja próbna. Projekty zostają tylko w tej przeglądarce i nie trafiają do sklepu.{' '}
        <button
          className="font-medium underline underline-offset-4"
          onClick={async () => {
            if (!window.confirm('To usunie wszystkie projekty z wersji próbnej.')) return
            await startOver()
            navigate('/praca/projekty')
            refresh()
            toast('Wersja próbna zaczyna od nowa.')
          }}
          type="button"
        >
          Zacznij od nowa
        </button>
      </p>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
          <Link aria-label="Projekty VELURO" className="flex min-h-11 items-center" href="/praca/projekty">
            <Logo className="h-3.5 w-auto text-brand" name="VELURO" />
          </Link>
          <span className="text-sm text-ink-soft">Projekty na wymiar</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pt-7 pb-16 has-[[data-wide]]:max-w-[110rem] md:pt-10">
        {view && <div key={view.key}>{view.node}</div>}
      </main>
      <Toaster />
    </>
  )
}

// Ramka strony nie pokazuje okien przeglądarki, więc usuwanie potwierdza drugie kliknięcie.
let asked = { text: '', at: 0 }
window.confirm = (text = '') => {
  const sure = asked.text === text && Date.now() - asked.at < 8000
  asked = sure ? { text: '', at: 0 } : { text, at: Date.now() }
  if (!sure) toast(`${text} Kliknij jeszcze raz, żeby potwierdzić.`, { duration: 8000, position: 'top-center' })
  return sure
}

// Zdjęcia wysyłane do serwera panelu trafiają tutaj do pamięci przeglądarki.
const network = window.fetch.bind(window)
window.fetch = async (input, init) => {
  const found = typeof input === 'string' ? /^\/praca\/projekty\/(\d+)\/zdjecia-pliki$/.exec(input) : null
  if (!found) return network(input, init)
  const saved = await addPhoto(Number(found[1]), init?.body as Blob)
  return saved ? Response.json({ ok: true }) : Response.json({ message: 'Tego pliku nie da się otworzyć. Użyj zdjęcia JPG lub PNG albo pliku PDF.' }, { status: 400 })
}

type Downloads = { save: (file: { filename: string; data: string | Blob }) => Promise<unknown> }
const host = window as unknown as { claude?: { use: (name: string) => Promise<unknown> } }
const downloads = host.claude?.use('downloads') as Promise<Downloads | null> | undefined

document.addEventListener('click', async (event) => {
  const link = (event.target as Element).closest?.('a[href*="/pliki/"]')
  const [, id, kind] = /projekty\/(\d+)\/pliki\/(\w+)/.exec(link?.getAttribute('href') ?? '') ?? []
  if (!id) return
  event.preventDefault()
  const project = await loadProject(Number(id))
  if (!project) return
  const report = buildReport(project.design, project.catalog)
  const file = kind === 'formatki' ? { filename: `projekt-${id}-formatki.csv`, data: cutlistCsv(report, project.catalog) } : { filename: `projekt-${id}-homag.zip`, data: new Blob([machineZip(report, project.catalog, `Projekt ${id}`) as BlobPart]) }
  const store = await downloads
  if (!store) return void toast.error('Pobieranie działa po otwarciu tej strony na claude.ai albo w aplikacji Claude.')
  await store.save(file).catch((error: { code?: string }) => error.code !== 'declined' && toast.error('Nie udało się pobrać pliku. Spróbuj na komputerze.'))
})

// Wyszukiwarka listy projektów to zwykły formularz strony serwera.
document.addEventListener('submit', (event) => {
  const form = event.target as HTMLFormElement
  if (form.getAttribute('role') !== 'search') return
  event.preventDefault()
  navigate(`/praca/projekty?${new URLSearchParams(new FormData(form) as unknown as Record<string, string>)}`)
})

const Root: ComponentType = App
createRoot(document.getElementById('app')!).render(<Root />)
