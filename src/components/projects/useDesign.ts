'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { saveDesign } from '@/lib/projects/actions'
import type { Design } from '@/lib/projects/types'

import { registerSave } from './saveGate'

const HISTORY = 100
const DELAY = 700

export type SaveState = { kind: 'saved' | 'saving' } | { kind: 'error'; message: string }

/** Projekt w edytorze: cofanie, ponawianie i samoczynny zapis w kolejności zmian. */
export function useDesign(id: number, initial: Design, initialRevision: number) {
  const [design, setDesign] = useState(initial)
  const [past, setPast] = useState<Design[]>([])
  const [future, setFuture] = useState<Design[]>([])
  const [state, setState] = useState<SaveState>({ kind: 'saved' })
  const latest = useRef(initial)
  const saved = useRef(initial)
  const revision = useRef(initialRevision)
  const running = useRef<Promise<boolean> | null>(null)

  const save = useCallback((): Promise<boolean> => {
    if (running.current) return running.current
    if (latest.current === saved.current) return Promise.resolve(true)
    const work = (async () => {
      setState({ kind: 'saving' })
      while (latest.current !== saved.current) {
        const sending = latest.current
        try {
          const result = await saveDesign(id, revision.current, sending)
          if (!result.ok) {
            setState({ kind: 'error', message: result.message })
            return false
          }
          revision.current = result.revision
          saved.current = sending
        } catch {
          setState({ kind: 'error', message: 'Brak połączenia. Zmiany nie są jeszcze zapisane.' })
          return false
        }
      }
      setState({ kind: 'saved' })
      return true
    })()
    running.current = work
    void work.finally(() => (running.current = null))
    return work
  }, [id])

  useEffect(() => {
    latest.current = design
    if (design === saved.current) return
    const timer = setTimeout(() => void save(), DELAY)
    return () => clearTimeout(timer)
  }, [design, save])

  useEffect(() => registerSave(save), [save])
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (latest.current !== saved.current) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      // Wyjście innym odnośnikiem niż menu projektu: ostatnia zmiana też ma się zapisać.
      void save()
    }
  }, [save])

  /** Zmiana do historii. `from` podaje stan sprzed przeciągania, żeby całe przesunięcie cofało się naraz. */
  const commit = (next: Design, from: Design = design) => {
    if (next === from) return
    setPast((list) => [...list.slice(1 - HISTORY), from])
    setFuture([])
    setDesign(next)
  }
  const undo = () => {
    const previous = past[past.length - 1]
    if (!previous) return
    setPast(past.slice(0, -1))
    setFuture([design, ...future])
    setDesign(previous)
  }
  const redo = () => {
    const [next, ...rest] = future
    if (!next) return
    setFuture(rest)
    setPast([...past, design])
    setDesign(next)
  }
  return { design, preview: setDesign, commit, undo, redo, canUndo: past.length > 0, canRedo: future.length > 0, state, save }
}
