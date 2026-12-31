import { useSyncExternalStore, type AnchorHTMLAttributes } from 'react'

/** Nawigacja wersji próbnej. Adresy panelu zapisujemy w kotwicy, np. „#projekt-1-rozpiska”, żeby działał przycisk Wstecz. */

const HOME = '/praca/projekty'
const toHash = (path: string): string => {
  const [, first = '', second = ''] = /^\/praca\/projekty(?:\/([^/]+))?(?:\/([^/]+))?/.exec(path) ?? []
  if (!first) return 'projekty'
  return /^\d+$/.test(first) ? ['projekt', first, second].filter(Boolean).join('-') : first
}
const fromHash = (hash: string): string => {
  const [name, id, part] = hash.replace(/^#/, '').split('-')
  if (name === 'projekt' && id) return `${HOME}/${id}${part ? `/${part}` : ''}`
  return name === 'nowy' || name === 'cennik' ? `${HOME}/${name}` : HOME
}

let current = { path: fromHash(location.hash), query: '', version: 0 }
const listeners = new Set<() => void>()
const emit = (next: Partial<typeof current>) => {
  current = { ...current, ...next, version: current.version + 1 }
  listeners.forEach((listener) => listener())
}
export const navigate = (href: string) => {
  const [path = HOME, query = ''] = href.split('?')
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
const router = { push: navigate, replace: navigate, refresh, back: () => history.back(), prefetch: () => undefined }
export const useRouter = () => router
export const notFound = (): never => {
  throw new Error('NOT_FOUND')
}
export const redirect = (href: string): never => {
  navigate(href)
  throw new Error('REDIRECT')
}

export default function Link({ href, prefetch: _prefetch, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean }) {
  return (
    <a
      {...rest}
      href={`#${toHash(href)}`}
      onClick={(event) => {
        onClick?.(event)
        if (event.defaultPrevented) return
        event.preventDefault()
        navigate(href)
      }}
    />
  )
}
