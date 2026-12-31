import { capability, inClaude } from './claude'

/** Własny zapis aplikacji. W Claude dane leżą w bazie tej strony, więc widać je na każdym urządzeniu właściciela; poza Claude — w przeglądarce. */

export type Collection = 'projects' | 'designs' | 'files' | 'cabinets' | 'settings'
type Row = Record<string, unknown>
type Engine = {
  get: (name: Collection, id: number | string) => Promise<Row | null>
  list: (name: Collection) => Promise<Row[]>
  put: (name: Collection, id: number | string, row: Row) => Promise<void>
  remove: (name: Collection, id: number | string) => Promise<void>
  saveImage: (blob: Blob) => Promise<string>
  /** Adres, pod którym przeglądarka pokaże obraz. */
  image: (key: string) => Promise<string>
  removeImage: (key: string) => Promise<void>
}

/** Błąd, którego treść jest przeznaczona dla użytkownika. */
export class PlainError extends Error {}

// ─── Baza strony w Claude ───────────────────────────────────────────────────

type Snapshot = { exists: boolean; data: () => Row | undefined }
type Database = {
  doc: (path: string) => { get: () => Promise<Snapshot>; set: (row: Row) => Promise<void>; delete: () => Promise<void> }
  collection: (path: string) => { limit: (count: number) => { get: () => Promise<{ docs: Snapshot[] }> } }
}
type Assets = { upload: (blob: Blob) => Promise<{ id: string }>; delete: (id: string) => Promise<unknown> }

const PROBLEMS: Record<string, string> = {
  quota_exceeded: 'Brakuje miejsca w bazie. Usuń stare projekty i spróbuj ponownie.',
  quota_or_state: 'Brakuje miejsca na zdjęcia. Usuń niepotrzebne i spróbuj ponownie.',
  resource_exhausted: 'Za dużo zapisów naraz. Odczekaj chwilę i spróbuj ponownie.',
  rate_limited: 'Za dużo zapisów naraz. Odczekaj chwilę i spróbuj ponownie.',
  revoked: 'Strona straciła połączenie z bazą. Odśwież ją.',
}

async function call<T>(work: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await work()
    } catch (error) {
      const { code = '' } = error as { code?: string }
      if (attempt === 0 && (code === 'unavailable' || code === 'store_unavailable')) {
        await new Promise((resolve) => setTimeout(resolve, 400 + Math.random() * 600))
        continue
      }
      throw PROBLEMS[code] ? new PlainError(PROBLEMS[code]) : error
    }
  }
}

async function cloud(): Promise<Engine> {
  const db = await capability<Database>('db')
  if (!db) throw new PlainError('Baza projektów nie odpowiada. Sprawdź, czy jesteś w Claude na swoim koncie, i odśwież stronę.')
  const assets = capability<Assets>('assets')
  const files = async () => {
    const found = await assets
    if (!found) throw new PlainError('Zdjęcia może dodawać tylko właściciel strony.')
    return found
  }
  return {
    get: (name, id) => call(async () => {
      const found = await db.doc(`${name}/${id}`).get()
      return found.exists ? structuredClone(found.data()!) : null
    }),
    list: (name) => call(async () => (await db.collection(name).limit(1000).get()).docs.map((item) => structuredClone(item.data()!))),
    put: (name, id, row) => call(() => db.doc(`${name}/${id}`).set(row)),
    remove: (name, id) => call(() => db.doc(`${name}/${id}`).delete()),
    saveImage: async (blob) => (await call(async () => (await files()).upload(blob))).id,
    image: async (key) => `/_blob/${key}`,
    removeImage: async (key) => void (await call(async () => (await files()).delete(key))),
  }
}

// ─── Pamięć przeglądarki ────────────────────────────────────────────────────

const STORES = ['projects', 'designs', 'files', 'cabinets', 'settings', 'images']
const open = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open('projekty-na-wymiar', 1)
    request.onupgradeneeded = () => STORES.forEach((name) => request.result.createObjectStore(name))
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

async function local(): Promise<Engine> {
  const base = await open()
  const run = <T>(name: string, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> =>
    new Promise((resolve, reject) => {
      const transaction = base.transaction(name, mode)
      const request = work(transaction.objectStore(name))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onerror = transaction.onabort = () => reject(transaction.error)
    })
  return {
    get: async (name, id) => (await run<Row | undefined>(name, 'readonly', (store) => store.get(String(id)))) ?? null,
    list: (name) => run<Row[]>(name, 'readonly', (store) => store.getAll()),
    put: async (name, id, row) => void (await run(name, 'readwrite', (store) => store.put(row, String(id)))),
    remove: async (name, id) => void (await run(name, 'readwrite', (store) => store.delete(String(id)))),
    saveImage: async (blob) => {
      const key = crypto.randomUUID()
      await run('images', 'readwrite', (store) => store.put(blob, key))
      return key
    },
    image: async (key) => {
      const blob = await run<Blob | undefined>('images', 'readonly', (store) => store.get(key))
      if (!blob) throw new Error(`Brak obrazu ${key}`)
      return URL.createObjectURL(blob)
    },
    removeImage: async (key) => void (await run('images', 'readwrite', (store) => store.delete(key))),
  }
}

let engine: Promise<Engine> | null = null
export const storage = (): Promise<Engine> => (engine ??= inClaude() ? cloud() : local())
