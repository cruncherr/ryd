'use server'

import { randomUUID } from 'crypto'
import { isDeepStrictEqual } from 'util'
import { refresh } from 'next/cache'
import type { Payload, PayloadRequest } from 'payload'
import { z } from 'zod'

import { getPayloadClient } from '@/lib/payload'
import type { ActionResult } from '@/lib/production/actions'
import { isDay } from '@/lib/production/days'
import { inTransaction, WorkError } from '@/lib/production/lock'
import { getOwner } from '@/lib/production/session'
import type { Project } from '@/payload-types'

import { emptyDesign, rebind } from './catalog'
import { marksSchema, parseMarks } from './marks'
import { photoForReading } from './photos'
import type { Proposal } from './proposal'
import { loadCatalog, type SavedCabinet } from './store'
import { cabinetShape, catalogSchema, clientSchema, DEFAULT_TASKS, designSchema, emptyPricing, pricingSchema, PROJECT_STATUSES, tasksSchema, type ProjectTask } from './types'

const EXPIRED = 'Sesja wygasła. Zaloguj się ponownie w panelu sklepu.'
const STALE = 'Odśwież stronę i spróbuj ponownie.'
const FAILED = 'Nie udało się zapisać. Sprawdź internet i spróbuj ponownie.'
const fail = (message: string): { ok: false; message: string } => ({ ok: false, message })
const isId = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 2_147_483_647
const firstIssue = (error: z.ZodError): string => error.issues[0]?.message ?? STALE

/** Wspólna droga każdej zmiany: tylko właściciel, jedna transakcja, zrozumiały komunikat. */
async function change<T extends object = object>(what: string, run: (payload: Payload, req: PayloadRequest, lock: (name: string) => Promise<void>) => Promise<T | void>): Promise<({ ok: true } & T) | { ok: false; message: string }> {
  if (!(await getOwner())) return fail(EXPIRED)
  const payload = await getPayloadClient()
  try {
    const result = await inTransaction(payload, run.bind(null, payload))
    return { ok: true, ...(result ?? ({} as T)) }
  } catch (error) {
    if (error instanceof WorkError) return fail(error.message)
    payload.logger.error({ err: error }, `Błąd: ${what}`)
    return fail(FAILED)
  }
}

async function projectFor(payload: Payload, req: PayloadRequest, lock: (name: string) => Promise<void>, id: number): Promise<Project> {
  await lock(`projekt:${id}`)
  const project = await payload.findByID({ collection: 'projects', id, depth: 0, disableErrors: true, req })
  if (!project) throw new WorkError('Tego projektu już nie ma.')
  return project
}

// ─── Projekt i klient ───────────────────────────────────────────────────────

export type CreateResult = { ok: true; id: number } | { ok: false; message: string }

export async function createProject(input: unknown): Promise<CreateResult> {
  const parsed = clientSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  return change('nowy projekt', async (payload, req) => {
    const catalog = await loadCatalog(payload)
    const project = await payload.create({
      collection: 'projects',
      data: { ...parsed.data, status: 'measure', design: emptyDesign(catalog), catalog, pricing: emptyPricing(), tasks: DEFAULT_TASKS.map((title) => ({ id: randomUUID(), title, done: false, due: null })), revision: 1 },
      depth: 0,
      req,
    })
    return { id: project.id }
  })
}

export async function updateClient(id: unknown, input: unknown): Promise<ActionResult> {
  const parsed = clientSchema.safeParse(input)
  if (!parsed.success) return fail(firstIssue(parsed.error))
  if (!isId(id)) return fail(STALE)
  const result = await change('dane klienta', async (payload, req, lock) => {
    await projectFor(payload, req, lock, id)
    await payload.update({ collection: 'projects', id, data: parsed.data, depth: 0, req })
    return { message: 'Zapisano dane klienta.' }
  })
  if (result.ok) refresh()
  return result
}

export async function setStatus(id: unknown, status: unknown): Promise<ActionResult> {
  const found = PROJECT_STATUSES.find(({ value }) => value === status)
  if (!isId(id) || !found) return fail(STALE)
  const result = await change('etap projektu', async (payload, req, lock) => {
    await projectFor(payload, req, lock, id)
    await payload.update({ collection: 'projects', id, data: { status: found.value }, depth: 0, req })
    return { message: `Etap: ${found.label}.` }
  })
  if (result.ok) refresh()
  return result
}

export async function deleteProject(id: unknown): Promise<ActionResult> {
  if (!isId(id)) return fail(STALE)
  return change('usunięcie projektu', async (payload, req, lock) => {
    await projectFor(payload, req, lock, id)
    await payload.delete({ collection: 'projects', id, depth: 0, req })
  })
}

// ─── Szafki ─────────────────────────────────────────────────────────────────

export type SaveResult = { ok: true; revision: number } | { ok: false; message: string }

/** Zapis edytora. `revision` pilnuje, żeby drugie otwarte okno nie nadpisało nowszej wersji. */
export async function saveDesign(id: unknown, revision: unknown, input: unknown): Promise<SaveResult> {
  const parsed = designSchema.safeParse(input)
  if (!isId(id) || typeof revision !== 'number') return fail(STALE)
  if (!parsed.success) return fail('Sprawdź wymiary: któryś jest poza dozwolonym zakresem.')
  return change('zapis projektu', async (payload, req, lock) => {
    const project = await projectFor(payload, req, lock, id)
    // Zapis doszedł, ale odpowiedź zginęła po drodze: to samo okno próbuje drugi raz.
    if (project.revision === revision + 1 && isDeepStrictEqual(designSchema.parse(project.design), parsed.data)) return { revision: revision + 1 }
    if (project.revision !== revision) throw new WorkError('Ten projekt zmieniono w innym oknie lub na innym urządzeniu. Odśwież stronę, żeby zobaczyć nowszą wersję.')
    await payload.update({ collection: 'projects', id, data: { design: parsed.data, revision: revision + 1 }, depth: 0, req })
    return { revision: revision + 1 }
  })
}

export async function saveCabinet(input: unknown): Promise<{ ok: true; cabinet: SavedCabinet } | { ok: false; message: string }> {
  const parsed = cabinetShape.safeParse(input)
  if (!parsed.success) return fail('Sprawdź nazwę i wymiary szafki.')
  // Materiały należą do projektu, a nie do szafki w bibliotece.
  const shape = { ...parsed.data, carcass: null, front: null }
  return change('własna szafka', async (payload, req) => {
    const doc = await payload.create({ collection: 'project-cabinets', data: { name: shape.name, shape }, depth: 0, req })
    return { cabinet: { id: doc.id, name: doc.name, shape } }
  })
}

export async function deleteCabinet(id: unknown): Promise<ActionResult> {
  if (!isId(id)) return fail(STALE)
  return change('usunięcie własnej szafki', async (payload, req) => {
    await payload.delete({ collection: 'project-cabinets', where: { id: { equals: id } }, depth: 0, req })
  })
}

// ─── Wycena i cennik ────────────────────────────────────────────────────────

export async function savePricing(id: unknown, input: unknown): Promise<ActionResult> {
  const parsed = pricingSchema.safeParse(input)
  if (!isId(id)) return fail(STALE)
  if (!parsed.success) return fail('Sprawdź kwoty: marża i rabat to liczby nieujemne, a rabat najwyżej 100%.')
  const result = await change('wycena', async (payload, req, lock) => {
    await projectFor(payload, req, lock, id)
    await payload.update({ collection: 'projects', id, data: { pricing: parsed.data }, depth: 0, req })
    return { message: 'Zapisano wycenę.' }
  })
  if (result.ok) refresh()
  return result
}

export async function refreshCatalog(id: unknown): Promise<ActionResult> {
  if (!isId(id)) return fail(STALE)
  const result = await change('aktualizacja cennika projektu', async (payload, req, lock) => {
    const project = await projectFor(payload, req, lock, id)
    const catalog = await loadCatalog(payload)
    await payload.update({ collection: 'projects', id, data: { catalog, design: rebind(designSchema.parse(project.design), catalog), revision: project.revision + 1 }, depth: 0, req })
    return { message: 'Projekt korzysta teraz z aktualnego cennika.' }
  })
  if (result.ok) refresh()
  return result
}

export async function saveCatalog(input: unknown): Promise<ActionResult> {
  const parsed = catalogSchema.safeParse(input)
  if (!parsed.success) return fail('Sprawdź cennik: każda pozycja potrzebuje nazwy i dodatnich wymiarów.')
  if (!(['board', 'back', 'worktop'] as const).every((use) => parsed.data.boards.some((item) => item.use === use))) return fail('Cennik potrzebuje co najmniej jednej płyty, jednych pleców i jednego blatu.')
  return change('cennik mebli na wymiar', async (payload, req) => {
    await payload.updateGlobal({ slug: 'project-settings', data: { catalog: parsed.data }, depth: 0, req })
    return { message: 'Zapisano cennik. Nowe projekty będą z niego korzystać.' }
  })
}

// ─── Zadania ────────────────────────────────────────────────────────────────

async function changeTasks(id: unknown, run: (tasks: ProjectTask[]) => ProjectTask[]): Promise<ActionResult> {
  if (!isId(id)) return fail(STALE)
  const result = await change('zadania projektu', async (payload, req, lock) => {
    const project = await projectFor(payload, req, lock, id)
    const tasks = tasksSchema.safeParse(run(tasksSchema.parse(project.tasks)))
    if (!tasks.success) throw new WorkError('Wpisz treść zadania (do 200 znaków).')
    await payload.update({ collection: 'projects', id, data: { tasks: tasks.data }, depth: 0, req })
  })
  if (result.ok) refresh()
  return result
}

export async function addTask(id: unknown, title: unknown, due: unknown): Promise<ActionResult> {
  return changeTasks(id, (tasks) => [...tasks, { id: randomUUID(), title: String(title ?? ''), done: false, due: isDay(due) ? due : null }])
}

export async function updateTask(id: unknown, taskId: unknown, input: unknown): Promise<ActionResult> {
  const parsed = z.object({ done: z.boolean().optional(), due: z.string().refine(isDay).nullable().optional() }).safeParse(input)
  if (!parsed.success) return fail('Sprawdź datę zadania.')
  return changeTasks(id, (tasks) => tasks.map((task) => (task.id === taskId ? { ...task, ...parsed.data } : task)))
}

export async function removeTask(id: unknown, taskId: unknown): Promise<ActionResult> {
  return changeTasks(id, (tasks) => tasks.filter((task) => task.id !== taskId))
}

// ─── Zdjęcia ────────────────────────────────────────────────────────────────

export async function saveMarks(fileId: unknown, input: unknown): Promise<ActionResult> {
  const parsed = marksSchema.safeParse(input)
  if (!isId(fileId) || !parsed.success) return fail('Sprawdź wymiary na zdjęciu: podaj pełne milimetry.')
  const result = await change('wymiary na zdjęciu', async (payload, req) => {
    await payload.update({ collection: 'project-files', where: { id: { equals: fileId } }, data: { marks: parsed.data }, depth: 0, req })
  })
  if (result.ok) refresh()
  return result
}

export async function deletePhoto(fileId: unknown): Promise<ActionResult> {
  if (!isId(fileId)) return fail(STALE)
  const result = await change('usunięcie zdjęcia', async (payload, req) => {
    await payload.delete({ collection: 'project-files', where: { id: { equals: fileId } }, depth: 0, req })
  })
  if (result.ok) refresh()
  return result
}

export async function readPhoto(fileId: unknown): Promise<{ ok: true; proposal: Proposal } | { ok: false; message: string }> {
  if (!(await getOwner())) return fail(EXPIRED)
  if (!isId(fileId)) return fail(STALE)
  const model = process.env.AI_GATEWAY_MODEL
  if (!model) return fail('Odczyt zdjęć nie jest jeszcze włączony. Projekt możesz przygotować ręcznie w edytorze.')
  const payload = await getPayloadClient()
  const file = await payload.findByID({ collection: 'project-files', id: fileId, depth: 0, disableErrors: true })
  if (!file) return fail('Tego zdjęcia już nie ma.')
  try {
    const marks = parseMarks(file.marks)
    const image = await photoForReading(payload, file, marks)
    const { readImage } = await import('./reading')
    return { ok: true, proposal: await readImage(model, image, marks, AbortSignal.timeout(120_000)) }
  } catch (error) {
    payload.logger.error({ err: error }, 'Nie udało się odczytać zdjęcia projektu')
    const status = (error as { statusCode?: number }).statusCode
    if (status === 401 || status === 403) return fail('Usługa odczytu odrzuciła dostęp. Sprawdź klucz AI Gateway w ustawieniach hostingu.')
    if (status === 402) return fail('Skończyły się środki w usłudze odczytu (AI Gateway). Doładuj konto i spróbuj ponownie.')
    if (status === 429) return fail('Za dużo odczytów naraz. Odczekaj minutę i spróbuj ponownie.')
    return fail('Nie udało się odczytać tego zdjęcia. Zrób wyraźniejsze albo wpisz wymiary ręcznie.')
  }
}
