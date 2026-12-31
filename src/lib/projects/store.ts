import type { Payload } from 'payload'
import { cache } from 'react'

import { getPayloadClient } from '@/lib/payload'
import type { Project, ProjectFile } from '@/payload-types'

import { defaultCatalog } from './catalog'
import { parseMarks, type Mark } from './marks'
import { cabinetShape, catalogSchema, designSchema, emptyPricing, pricingSchema, tasksSchema, type CabinetShape, type Catalog, type Design, type Pricing, type ProjectTask } from './types'

/** Odczyt projektów z bazy. Strony i tak sprawdzają wcześniej, że ogląda je właściciel. */

export async function loadCatalog(payload: Payload): Promise<Catalog> {
  const { catalog } = await payload.findGlobal({ slug: 'project-settings', depth: 0 })
  const parsed = catalogSchema.safeParse(catalog)
  return parsed.success ? parsed.data : defaultCatalog()
}

export type LoadedProject = { doc: Project; design: Design; catalog: Catalog; pricing: Pricing; tasks: ProjectTask[] }

export const loadProject = cache(async (id: number): Promise<LoadedProject | null> => {
  if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647) return null
  const payload = await getPayloadClient()
  const doc = await payload.findByID({ collection: 'projects', id, depth: 0, disableErrors: true })
  if (!doc) return null
  const pricing = pricingSchema.safeParse(doc.pricing)
  const tasks = tasksSchema.safeParse(doc.tasks)
  return {
    doc,
    design: designSchema.parse(doc.design),
    catalog: catalogSchema.parse(doc.catalog),
    pricing: pricing.success ? pricing.data : emptyPricing(),
    tasks: tasks.success ? tasks.data : [],
  }
})

export type Photo = { id: number; width: number; height: number; marks: Mark[] }
export const toPhoto = (file: ProjectFile): Photo => ({ id: file.id, width: file.width ?? 1, height: file.height ?? 1, marks: parseMarks(file.marks) })

export async function loadPhotos(projectId: number): Promise<Photo[]> {
  const payload = await getPayloadClient()
  const found = await payload.find({ collection: 'project-files', where: { project: { equals: projectId } }, depth: 0, pagination: false, sort: 'createdAt' })
  return found.docs.map(toPhoto)
}

export type SavedCabinet = { id: number; name: string; shape: CabinetShape }

export async function loadSavedCabinets(): Promise<SavedCabinet[]> {
  const payload = await getPayloadClient()
  const found = await payload.find({ collection: 'project-cabinets', depth: 0, pagination: false, sort: 'name' })
  return found.docs.flatMap((doc) => {
    const shape = cabinetShape.safeParse(doc.shape)
    return shape.success ? [{ id: doc.id, name: doc.name, shape: shape.data }] : []
  })
}

export const clientName = (doc: Pick<Project, 'firstName' | 'lastName'>): string => `${doc.firstName} ${doc.lastName}`
export const clientAddress = (doc: Pick<Project, 'street' | 'postalCode' | 'city'>): string => `${doc.street}, ${doc.postalCode} ${doc.city}`
