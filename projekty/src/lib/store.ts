import { defaultCatalog } from './catalog'
import { parseMarks, type Mark } from './marks'
import { storage } from './storage'
import { cabinetShape, catalogSchema, companySchema, designSchema, emptyCompany, emptyPricing, pricingSchema, PROJECT_STATUSES, tasksSchema, type CabinetShape, type Catalog, type Client, type Company, type Design, type Pricing, type ProjectStatus, type ProjectTask } from './types'

/** Odczyt danych. Karta projektu i jego szafki to osobne wpisy, żeby lista projektów wczytywała się szybko. */

export type Project = Client & { id: number; status: ProjectStatus; pricing: unknown; tasks: unknown; createdAt: string; updatedAt: string }
export type ProjectFile = { id: number; project: number; image: string; width: number; height: number; marks: unknown }

export async function loadCatalog(): Promise<Catalog> {
  const found = catalogSchema.safeParse((await (await storage()).get('settings', 'catalog'))?.catalog)
  return found.success ? found.data : defaultCatalog()
}

export async function loadCompany(): Promise<Company> {
  const found = companySchema.safeParse(await (await storage()).get('settings', 'company'))
  return found.success ? found.data : emptyCompany()
}

export type LoadedProject = { doc: Project & { revision: number }; design: Design; catalog: Catalog; pricing: Pricing; tasks: ProjectTask[] }

export async function loadProject(id: number): Promise<LoadedProject | null> {
  if (!Number.isInteger(id) || id < 1) return null
  const base = await storage()
  const [doc, work] = await Promise.all([base.get('projects', id), base.get('designs', id)])
  if (!doc || !work) return null
  const pricing = pricingSchema.safeParse(doc.pricing)
  const tasks = tasksSchema.safeParse(doc.tasks)
  return {
    doc: { ...(doc as unknown as Project), revision: Number(work.revision) },
    design: designSchema.parse(work.design),
    catalog: catalogSchema.parse(work.catalog),
    pricing: pricing.success ? pricing.data : emptyPricing(),
    tasks: tasks.success ? tasks.data : [],
  }
}

export async function listProjects(): Promise<Project[]> {
  const found = (await (await storage()).list('projects')) as unknown as Project[]
  return found.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
}

/** Każde słowo musi pasować do któregoś pola: „nowak długa” znajdzie Nowaka z ulicy Długiej. */
export function filterProjects(projects: Project[], query: string, status?: string): Project[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const known = PROJECT_STATUSES.some(({ value }) => value === status)
  return projects.filter((item) => {
    const text = [item.title, item.firstName, item.lastName, item.street, item.city, item.phone].join('\n').toLowerCase()
    return (!known || item.status === status) && words.every((word) => text.includes(word))
  })
}

export type Photo = { id: number; image: string; url: string; width: number; height: number; marks: Mark[] }

/** Adresy obrazów. Świeżo dodany pokazujemy od razu z pamięci. */
const urls = new Map<string, Promise<string>>()
export function imageUrl(key: string, blob?: Blob): Promise<string> {
  const known = urls.get(key)
  if (known) return known
  const url = blob ? Promise.resolve(URL.createObjectURL(blob)) : storage().then((base) => base.image(key))
  urls.set(key, url)
  url.catch(() => urls.delete(key))
  return url
}

export async function projectFiles(project: number): Promise<ProjectFile[]> {
  const files = (await (await storage()).list('files')) as unknown as ProjectFile[]
  return files.filter((file) => file.project === project).sort((a, b) => a.id - b.id)
}

export const loadPhotos = async (project: number): Promise<Photo[]> =>
  Promise.all((await projectFiles(project)).map(async ({ id, image, width, height, marks }) => ({ id, image, width, height, marks: parseMarks(marks), url: await imageUrl(image).catch(() => '') })))

export type SavedCabinet = { id: number; name: string; shape: CabinetShape }

export async function loadSavedCabinets(): Promise<SavedCabinet[]> {
  const found = (await (await storage()).list('cabinets')) as unknown as SavedCabinet[]
  return found
    .flatMap(({ id, name, shape }) => {
      const parsed = cabinetShape.safeParse(shape)
      return parsed.success ? [{ id, name, shape: parsed.data }] : []
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pl'))
}

export const clientName = ({ firstName, lastName }: Pick<Client, 'firstName' | 'lastName'>): string => `${firstName} ${lastName}`
export const clientAddress = ({ street, postalCode, city }: Pick<Client, 'street' | 'postalCode' | 'city'>): string => `${street}, ${postalCode} ${city}`
