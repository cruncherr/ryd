import { z } from 'zod'

import type { ActionResult } from '@/ui/action'

import { readImage } from './ask'
import { emptyDesign, rebind } from './catalog'
import { isDay } from './dates'
import { marksSchema, parseMarks } from './marks'
import { refresh } from './nav'
import type { Proposal } from './proposal'
import { sampleProject } from './sample'
import { PlainError, storage } from './storage'
import { imageUrl, listProjects, loadCatalog, projectFiles, type Project, type ProjectFile, type SavedCabinet } from './store'
import { cabinetShape, catalogSchema, clientSchema, companySchema, DEFAULT_TASKS, designSchema, emptyPricing, pricingSchema, PROJECT_STATUSES, tasksSchema, type Catalog, type Client, type Design, type Pricing, type ProjectStatus, type ProjectTask } from './types'

const STALE = 'Odśwież stronę i spróbuj ponownie.'
const GONE = 'Tego projektu już nie ma.'
const fail = (message: string): { ok: false; message: string } => ({ ok: false, message })
const firstIssue = (error: z.ZodError): string => error.issues[0]?.message ?? STALE

type Base = Awaited<ReturnType<typeof storage>>
/** Zmiany idą jedna po drugiej, więc żadna nie nadpisze poprzedniej. */
let queue: Promise<unknown> = Promise.resolve()

async function change<T extends object = object>(run: (base: Base) => Promise<T | void>): Promise<({ ok: true } & T) | { ok: false; message: string }> {
  const work = queue.then(async () => run(await storage()))
  queue = work.catch(() => undefined)
  try {
    return { ok: true, ...((await work) ?? ({} as T)) }
  } catch (error) {
    if (error instanceof PlainError) return fail(error.message)
    console.error(error)
    return fail('Nie udało się zapisać. Sprawdź internet i spróbuj ponownie.')
  }
}

async function patch(base: Base, id: number, data: Partial<Project>): Promise<void> {
  const project = await base.get('projects', id)
  if (!project) throw new PlainError(GONE)
  await base.put('projects', id, { ...project, ...data, updatedAt: new Date().toISOString() })
}

// ─── Projekt i klient ───────────────────────────────────────────────────────

export type CreateResult = { ok: true; id: number } | { ok: false; message: string }
type Start = { client: Client; status: ProjectStatus; design: Design; catalog: Catalog; pricing: Pricing; tasks: ProjectTask[] }

async function insert(base: Base, { client, status, design, catalog, pricing, tasks }: Start): Promise<number> {
  const id = Math.max(0, ...(await listProjects()).map((item) => item.id)) + 1
  const now = new Date().toISOString()
  // Najpierw szafki: karta projektu bez nich nie dałaby się otworzyć.
  await base.put('designs', id, { design, catalog, revision: 1 })
  await base.put('projects', id, { id, ...client, status, pricing, tasks, createdAt: now, updatedAt: now })
  return id
}

export async function createProject(input: unknown, start?: Design): Promise<CreateResult> {
  const parsed = clientSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  const ready = start && designSchema.safeParse(start)
  if (ready && !ready.success) return fail('Tej kuchni nie da się zapisać. Zmień wymiary i spróbuj ponownie.')
  return change(async (base) => {
    const catalog = await loadCatalog()
    return { id: await insert(base, { client: parsed.data, status: 'measure', design: ready ? rebind(ready.data, catalog) : emptyDesign(catalog), catalog, pricing: emptyPricing(), tasks: DEFAULT_TASKS.map((title) => ({ id: crypto.randomUUID(), title, done: false, due: null })) }) }
  })
}

export const addSample = (): Promise<CreateResult> => change(async (base) => ({ id: await insert(base, sampleProject()) }))

/** Po zapisie pokazujemy stronę z nowymi danymi. */
async function andRefresh(result: Promise<ActionResult>): Promise<ActionResult> {
  const done = await result
  if (done.ok) refresh()
  return done
}

export async function updateClient(id: number, input: unknown): Promise<ActionResult> {
  const parsed = clientSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  return andRefresh(change(async (base) => {
    await patch(base, id, parsed.data)
    return { message: 'Zapisano dane klienta.' }
  }))
}

export async function setStatus(id: number, status: string): Promise<ActionResult> {
  const found = PROJECT_STATUSES.find(({ value }) => value === status)
  if (!found) return fail(STALE)
  return andRefresh(change(async (base) => {
    await patch(base, id, { status: found.value })
    return { message: `Etap: ${found.label}.` }
  }))
}

export const deleteProject = (id: number): Promise<ActionResult> =>
  change(async (base) => {
    for (const file of await projectFiles(id)) {
      await base.remove('files', file.id)
      await base.removeImage(file.image)
    }
    await base.remove('projects', id)
    await base.remove('designs', id)
  })

// ─── Szafki ─────────────────────────────────────────────────────────────────

export type SaveResult = { ok: true; revision: number } | { ok: false; message: string }

const same = (a: Design, b: Design): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Zapis edytora. `revision` pilnuje, żeby drugie otwarte okno nie nadpisało nowszej wersji. */
export async function saveDesign(id: number, revision: number, input: unknown): Promise<SaveResult> {
  const parsed = designSchema.safeParse(input)
  if (!parsed.success) return fail('Sprawdź wymiary: któryś jest poza dozwolonym zakresem.')
  return change(async (base) => {
    const work = await base.get('designs', id)
    if (!work) throw new PlainError(GONE)
    // Zapis doszedł, ale odpowiedź zginęła po drodze: to samo okno próbuje drugi raz.
    if (work.revision === revision + 1 && same(designSchema.parse(work.design), parsed.data)) return { revision: revision + 1 }
    if (work.revision !== revision) throw new PlainError('Ten projekt zmieniono w innym oknie lub na innym urządzeniu. Odśwież stronę, żeby zobaczyć nowszą wersję.')
    await base.put('designs', id, { ...work, design: parsed.data, revision: revision + 1 })
    return { revision: revision + 1 }
  })
}

export async function saveCabinet(input: unknown): Promise<{ ok: true; cabinet: SavedCabinet } | { ok: false; message: string }> {
  const parsed = cabinetShape.safeParse(input)
  if (!parsed.success) return fail('Sprawdź nazwę i wymiary szafki.')
  // Materiały należą do projektu, a nie do szafki w bibliotece.
  const cabinet: SavedCabinet = { id: Date.now(), name: parsed.data.name, shape: { ...parsed.data, carcass: null, front: null } }
  return change(async (base) => {
    await base.put('cabinets', cabinet.id, cabinet)
    return { cabinet }
  })
}

export const deleteCabinet = (id: number): Promise<ActionResult> => change((base) => base.remove('cabinets', id))

// ─── Wycena, cennik i dane firmy ────────────────────────────────────────────

export async function savePricing(id: number, input: unknown): Promise<ActionResult> {
  const parsed = pricingSchema.safeParse(input)
  if (!parsed.success) return fail('Sprawdź kwoty: marża i rabat to liczby nieujemne, a rabat najwyżej 100%.')
  return andRefresh(change(async (base) => {
    await patch(base, id, { pricing: parsed.data })
    return { message: 'Zapisano wycenę.' }
  }))
}

export const refreshCatalog = (id: number): Promise<ActionResult> =>
  andRefresh(change(async (base) => {
    const work = await base.get('designs', id)
    if (!work) throw new PlainError(GONE)
    const catalog = await loadCatalog()
    await base.put('designs', id, { catalog, design: rebind(designSchema.parse(work.design), catalog), revision: Number(work.revision) + 1 })
    return { message: 'Projekt korzysta teraz z aktualnego cennika.' }
  }))

export async function saveCatalog(input: unknown): Promise<ActionResult> {
  const parsed = catalogSchema.safeParse(input)
  if (!parsed.success) return fail('Sprawdź cennik: każda pozycja potrzebuje nazwy i dodatnich wymiarów.')
  if (!(['board', 'back', 'worktop'] as const).every((use) => parsed.data.boards.some((item) => item.use === use))) return fail('Cennik potrzebuje co najmniej jednej płyty, jednych pleców i jednego blatu.')
  return change(async (base) => {
    await base.put('settings', 'catalog', { catalog: parsed.data })
    return { message: 'Zapisano cennik. Nowe projekty będą z niego korzystać.' }
  })
}

export async function saveCompany(input: unknown): Promise<ActionResult> {
  const parsed = companySchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  return change(async (base) => {
    await base.put('settings', 'company', parsed.data)
    return { message: 'Zapisano dane firmy.' }
  })
}

// ─── Zadania ────────────────────────────────────────────────────────────────

const changeTasks = (id: number, run: (tasks: ProjectTask[]) => ProjectTask[]): Promise<ActionResult> =>
  andRefresh(change(async (base) => {
    const project = await base.get('projects', id)
    if (!project) throw new PlainError(GONE)
    const tasks = tasksSchema.safeParse(run(tasksSchema.parse(project.tasks)))
    if (!tasks.success) throw new PlainError('Wpisz treść zadania (do 200 znaków).')
    await patch(base, id, { tasks: tasks.data })
  }))

export const addTask = (id: number, title: string, due: string | null): Promise<ActionResult> => changeTasks(id, (tasks) => [...tasks, { id: crypto.randomUUID(), title, done: false, due: isDay(due) ? due : null }])

export async function updateTask(id: number, taskId: string, input: { done?: boolean; due?: string | null }): Promise<ActionResult> {
  if (input.due && !isDay(input.due)) return fail('Sprawdź datę zadania.')
  return changeTasks(id, (tasks) => tasks.map((task) => (task.id === taskId ? { ...task, ...input } : task)))
}

export const removeTask = (id: number, taskId: string): Promise<ActionResult> => changeTasks(id, (tasks) => tasks.filter((task) => task.id !== taskId))

// ─── Zdjęcia ────────────────────────────────────────────────────────────────

/** Zwraca komunikat błędu albo `null`, gdy zdjęcie jest już w projekcie. */
export async function addPhoto(project: number, blob: Blob): Promise<string | null> {
  let size: { width: number; height: number }
  try {
    const bitmap = await createImageBitmap(blob)
    size = { width: bitmap.width, height: bitmap.height }
    bitmap.close()
  } catch {
    return 'Tego pliku nie da się otworzyć. Użyj zdjęcia JPG lub PNG albo pliku PDF.'
  }
  const result = await change(async (base) => {
    const image = await base.saveImage(blob)
    void imageUrl(image, blob)
    const last = Math.max(0, ...(await projectFiles(project)).map(({ id }) => id))
    const file: ProjectFile = { id: Math.max(Date.now(), last + 1), project, image, ...size, marks: [] }
    await base.put('files', file.id, file)
  })
  return result.ok ? null : result.message
}

export async function saveMarks(fileId: number, input: unknown): Promise<ActionResult> {
  const parsed = marksSchema.safeParse(input)
  if (!parsed.success) return fail('Sprawdź wymiary na zdjęciu: podaj pełne milimetry.')
  return andRefresh(change(async (base) => {
    const file = await base.get('files', fileId)
    if (!file) throw new PlainError('Tego zdjęcia już nie ma.')
    await base.put('files', fileId, { ...file, marks: parsed.data })
  }))
}

export const deletePhoto = (fileId: number): Promise<ActionResult> =>
  andRefresh(change(async (base) => {
    const file = await base.get('files', fileId)
    if (!file) return
    await base.remove('files', fileId)
    await base.removeImage(String(file.image))
  }))

export async function readPhoto(fileId: number): Promise<{ ok: true; proposal: Proposal } | { ok: false; message: string }> {
  try {
    const file = (await (await storage()).get('files', fileId)) as ProjectFile | null
    if (!file) return fail('Tego zdjęcia już nie ma.')
    return { ok: true, proposal: await readImage(await imageUrl(file.image), file, parseMarks(file.marks)) }
  } catch (error) {
    if (error instanceof PlainError) return fail(error.message)
    console.error(error)
    return fail('Nie udało się odczytać tego zdjęcia. Zrób wyraźniejsze albo wpisz wymiary ręcznie.')
  }
}
