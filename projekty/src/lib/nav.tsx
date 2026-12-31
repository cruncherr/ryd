import { useSyncExternalStore, type AnchorHTMLAttributes } from 'react'

/** Nawigacja. Ścieżkę, np. „/projekt/1/rozpiska”, zapisujemy w adresie jako „#projekt-1-rozpiska”, żeby działał przycisk Wstecz. */

export type PageProps = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>>; children?: React.ReactNode }

const toHash = (path: string): string => path.split('/').filter(Boolean).join('-') || 'projekty'
const fromHash = (hash: string): string => {
  const [name, id, part] = hash.replace(/^#/, '').split('-')
  if (name === 'projekt' && id) return `/projekt/${id}${part ? `/${part}` : ''}`
  return name === 'nowy' || name === 'cennik' || name === 'kreator' ? `/${name}` : '/'
}

let current = { path: fromHash(location.hash), query: '', version: 0 }
const listeners = new Set<() => void>()
const emit = (next: Partial<typeof current>) => {
  current = { ...current, ...next, version: current.version + 1 }
  listeners.forEach((listener) => listener())
}
export const navigate = (href: string) => {
  const [path = '/', query = ''] = href.split('?')
  if (path === current.path && query === current.query) return
  const moved = path !== current.path
  emit({ path, query })
  if (moved) {
    location.hash = toHash(path)
    window.scrollTo(0, 0)
  }
}
addEventListener('hashchange', () => {
  const path = fromHash(location.hash)
  if (path !== current.path) emit({ path, query: '' })
})
/** Ta sama strona z nowymi danymi. */
export const refresh = () => emit({})

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const useLocation = () => useSyncExternalStore(subscribe, () => current)
export const usePathname = (): string => useLocation().path
const router = { push: navigate, refresh }
export const useRouter = () => router

export class NotFound extends Error {}
export function notFound(): never {
  throw new NotFound()
}

export default function Link({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <a
      {...rest}
      href={`#${toHash(href.split('?')[0]!)}`}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey) return
        event.preventDefault()
        navigate(href)
      }}
    />
  )
}
