import { defaultCatalog, emptyDesign } from '@/lib/projects/catalog'
import { template } from '@/lib/projects/library'
import { DEFAULT_TASKS, emptyPricing, type Cabinet, type Catalog } from '@/lib/projects/types'

/** Baza wersji próbnej: pamięć przeglądarki (IndexedDB), a gdy jest zablokowana — pamięć do zamknięcia strony. */

type Doc = Record<string, unknown> & { id: number }
type Data = { next: number; docs: Record<string, Doc[]>; catalog: Catalog | null }

const open = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open('projekty-proba', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('dane')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
const run = async <T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const base = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = work(base.transaction('dane', mode).objectStore('dane'))
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
  } finally {
    base.close()
  }
}

/** Kuchnia pokazowa. Klient i ceny są zmyślone. */
function sample(): Data {
  const catalog = defaultCatalog()
  const prices: Record<string, number> = { board: 260, back: 70, worktop: 380 }
  catalog.boards.forEach((item) => (item.price = prices[item.use]!))
  catalog.edges.forEach((item) => (item.price = 3))
  Object.assign(catalog.hardware, { hinge: 9, slide: 75, handle: 14, leg: 3, hanger: 6, shelfPin: 0.3, confirmat: 0.2, dowel: 0.1, rail: 25 })
  catalog.rates = { cutPerSheet: 60, edgingPerMeter: 5, perCabinet: 120, perDrawer: 45, assemblyPerCabinet: 90, transport: 250 }
  catalog.margin = 30
  let number = 0
  const place = (key: string, wall: Cabinet['wall'], offset: number, data: Partial<Cabinet> = {}): Cabinet => ({ ...template(key)!.shape, id: `p${++number}`, wall, offset, gap: 0, ...data })
  const design = {
    ...emptyDesign(catalog),
    room: { width: 3400, depth: 2800, height: 2600 },
    openings: [{ id: 'okno', kind: 'window' as const, wall: 'B' as const, offset: 900, elevation: 950, width: 1200, height: 1300, depth: 0 }],
    cabinets: [
      place('slupek-lodowka', 'A', 0),
      place('dolna-szuflady', 'A', 600),
      place('dolna-zlew', 'A', 1200),
      place('front-zmywarka', 'A', 2000),
      place('dolna-2d', 'A', 2600),
      place('gorna-1d', 'A', 600, { width: 600 }),
      place('gorna-2d', 'A', 1200),
      place('gorna-okap', 'A', 2000, { height: 720, elevation: 1400, name: 'Górna z pochłaniaczem' }),
      place('gorna-2d', 'A', 2600),
    ],
  }
  const now = new Date().toISOString()
  const client = { title: 'Kuchnia pokazowa', firstName: 'Anna', lastName: 'Przykładowa', street: 'Klonowa 5', postalCode: '00-000', city: 'Miasto', phone: '', email: '' }
  return {
    next: 2,
    catalog: null,
    docs: {
      projects: [{ id: 1, ...client, status: 'quote', design, catalog, pricing: { ...emptyPricing(), note: 'Ceny w tym projekcie są zmyślone i służą tylko do pokazu.' }, tasks: DEFAULT_TASKS.map((title, index) => ({ id: `z${index}`, title, done: index < 2, due: null })), revision: 1, createdAt: now, updatedAt: now }],
      'project-files': [],
      'project-cabinets': [],
    },
  }
}

let ready: Promise<Data> | null = null
const load = (): Promise<Data> => (ready ??= run<Data | undefined>('readonly', (store) => store.get('baza')).then((found) => found ?? sample(), () => sample()))
const save = async (data: Data) => {
  // Brak miejsca albo tryb prywatny: praca trwa dalej, tylko nic nie zostanie po zamknięciu strony.
  await run('readwrite', (store) => store.put(data, 'baza')).catch(() => undefined)
}
export const startOver = async () => {
  await run('readwrite', (store) => store.delete('baza')).catch(() => undefined)
  ready = null
}

type Where = { and?: Where[]; or?: Where[] } & Record<string, unknown>
const matches = (doc: Doc, where: Where = {}): boolean =>
  Object.entries(where).every(([key, rule]) => {
    if (key === 'and') return (rule as Where[]).every((item) => matches(doc, item))
    if (key === 'or') return (rule as Where[]).some((item) => matches(doc, item))
    const { equals, like } = rule as { equals?: unknown; like?: string }
    return like === undefined ? doc[key] === equals : String(doc[key] ?? '').toLowerCase().includes(like.toLowerCase())
  })

type Query = { collection: string; id?: number; where?: Where; data?: Record<string, unknown>; sort?: string; limit?: number; page?: number }

const payload = {
  logger: { error: (details: unknown, message: string) => console.error(message, details) },
  async findByID({ collection, id }: Query) {
    return structuredClone((await load()).docs[collection]!.find((doc) => doc.id === id) ?? null)
  },
  async find({ collection, where, sort = 'id', limit = 0, page = 1 }: Query) {
    const key = sort.replace('-', '')
    const sign = sort.startsWith('-') ? -1 : 1
    const all = (await load()).docs[collection]!.filter((doc) => matches(doc, where)).sort((a, b) => sign * String(a[key]).localeCompare(String(b[key]), 'pl', { numeric: true }))
    const totalPages = limit ? Math.max(1, Math.ceil(all.length / limit)) : 1
    return { docs: structuredClone(limit ? all.slice((page - 1) * limit, page * limit) : all), page, totalPages, hasPrevPage: page > 1, hasNextPage: page < totalPages }
  },
  async create({ collection, data: input }: Query) {
    const data = await load()
    const now = new Date().toISOString()
    const doc = { ...input, id: data.next++, createdAt: now, updatedAt: now } as Doc
    data.docs[collection]!.push(doc)
    await save(data)
    return structuredClone(doc)
  },
  async update({ collection, id, where, data: input }: Query) {
    const data = await load()
    data.docs[collection] = data.docs[collection]!.map((doc) => (id === undefined ? matches(doc, where) : doc.id === id) ? { ...doc, ...input, updatedAt: new Date().toISOString() } : doc)
    await save(data)
  },
  async delete({ collection, id, where }: Query) {
    const data = await load()
    data.docs[collection] = data.docs[collection]!.filter((doc) => !(id === undefined ? matches(doc, where) : doc.id === id))
    if (collection === 'projects') data.docs['project-files'] = data.docs['project-files']!.filter((doc) => doc.project !== id)
    await save(data)
  },
  async findGlobal() {
    return { catalog: (await load()).catalog }
  },
  async updateGlobal({ data: input }: { data: { catalog: Catalog } }) {
    const data = await load()
    data.catalog = input.catalog
    await save(data)
  },
}
export const getPayloadClient = async () => payload

export const getSettings = async () => ({ company: null })

const owner = { role: 'owner' as const, id: 1, name: 'Wersja próbna', token: '' }
export const getOwner = async () => owner
export const requireOwner = getOwner

export class WorkError extends Error {}
/** Zmiany idą jedna po drugiej, tak jak pod blokadą w prawdziwej bazie. */
let queue: Promise<unknown> = Promise.resolve()
export function inTransaction<T>(_payload: unknown, work: (req: object, lock: () => Promise<void>) => Promise<T>): Promise<T> {
  const result = queue.then(() => work({}, async () => undefined))
  queue = result.catch(() => undefined)
  return result
}
