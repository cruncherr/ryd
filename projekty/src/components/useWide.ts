import { useSyncExternalStore } from 'react'

const query = matchMedia('(min-width: 80rem)')
const subscribe = (listener: () => void) => {
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}
/** Czy ekran mieści bibliotekę obok widoku. */
export const useWide = (): boolean => useSyncExternalStore(subscribe, () => query.matches)
