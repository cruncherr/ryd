/**
 * Edytor zapisuje z krótkim opóźnieniem. Zanim przejdziemy na inną stronę projektu, czekamy na zapis,
 * żeby rozpiska i wycena nigdy nie pokazały starszej wersji.
 */
let flush: (() => Promise<boolean>) | null = null

export const registerSave = (save: () => Promise<boolean>): (() => void) => {
  flush = save
  return () => {
    if (flush === save) flush = null
  }
}

/** Zwraca `false`, gdy zapis się nie udał i lepiej zostać na stronie. */
export const flushSave = (): Promise<boolean> => (flush ? flush() : Promise.resolve(true))
