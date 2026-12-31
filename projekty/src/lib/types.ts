import { z } from 'zod'

import { briefSchema } from './brief'

/**
 * Projekt mebli na wymiar. Wszystkie wymiary w pełnych milimetrach.
 * Czysta logika — ten sam opis działa w edytorze, na serwerze i w testach.
 */

const mm = (min: number, max: number) => z.number().int().min(min).max(max)
const id = z.string().min(1).max(64)
const text = (max: number) => z.string().trim().max(max)

/** Ściany patrząc od góry: A na wprost, B po prawej, C za plecami, D po lewej. Odległość liczymy od lewej, stojąc przodem do ściany. */
export const WALLS = ['A', 'B', 'C', 'D'] as const
export type Wall = (typeof WALLS)[number]
export const WALL_LABELS: Record<Wall, string> = { A: 'A (na wprost)', B: 'B (prawa)', C: 'C (za plecami)', D: 'D (lewa)' }

export const SECTION_KINDS = [
  { value: 'doors', label: 'Drzwi' },
  { value: 'drawers', label: 'Szuflady' },
  { value: 'open', label: 'Otwarta' },
  { value: 'niche', label: 'Wnęka na sprzęt' },
] as const
export type SectionKind = (typeof SECTION_KINDS)[number]['value']

/** Jak otwiera się front: zawias po lewej lub prawej, klapa do góry albo front przykręcony do kosza cargo. */
export const HINGES = [
  { value: 'left', label: 'Zawiasy po lewej' },
  { value: 'right', label: 'Zawiasy po prawej' },
  { value: 'up', label: 'Klapa do góry' },
  { value: 'none', label: 'Wysuwany (cargo, kosz)' },
] as const
export type Hinge = (typeof HINGES)[number]['value']
const hinge = z.enum(['left', 'right', 'up', 'none'])

export const sectionSchema = z.object({
  id,
  kind: z.enum(['doors', 'drawers', 'open', 'niche']),
  /** Wysokość; `null` = reszta szafki. Przy wnęce to czyste światło otworu. */
  height: mm(50, 3000).nullable(),
  /** Liczba skrzydeł drzwi albo szuflad. */
  count: z.number().int().min(0).max(8),
  shelves: z.number().int().min(0).max(12),
  hinge,
  rail: z.boolean(),
  /** Drzwi sięgają też na wnękę lub otwartą sekcję pod spodem, np. jedno skrzydło przed pralką. */
  cover: z.boolean().default(false),
})
export type Section = z.infer<typeof sectionSchema>

export const CABINET_KINDS = [
  { value: 'base', label: 'Dolna' },
  { value: 'wall', label: 'Górna' },
  { value: 'tall', label: 'Słupek lub szafa' },
  { value: 'panel', label: 'Blenda lub bok ozdobny' },
  { value: 'front', label: 'Sam front (sprzęt do zabudowy)' },
] as const
export type CabinetKind = (typeof CABINET_KINDS)[number]['value']

/** Strony elementu patrząc na szafkę od frontu. */
export const SIDES = ['front', 'back', 'left', 'right', 'top', 'bottom'] as const
export type Side = (typeof SIDES)[number]
export const SIDE_LABELS: Record<Side, string> = { front: 'przód', back: 'tył', left: 'lewa', right: 'prawa', top: 'góra', bottom: 'dół' }

export const ADDITION_KINDS = ['partition', 'fixed', 'shelf', 'doors', 'drawers', 'rail', 'board'] as const
export type AdditionKind = (typeof ADDITION_KINDS)[number]

const formula = text(160)
/** Jak front zachodzi na element obok: do końca, do połowy, wcale. „auto”: na bok korpusu cały, na przegrodę do połowy. */
export const COVERS = ['auto', 'full', 'half', 'none'] as const
const cover = z.enum(COVERS).default('auto')

/**
 * Element dodany w edytorze szafki. Położenie opisują sąsiednie elementy albo formuły,
 * więc po zmianie wymiarów szafki wszystko przelicza się samo.
 */
export const additionSchema = z.object({
  id,
  kind: z.enum(ADDITION_KINDS),
  /** Nazwa używana w formułach, np. „przegroda_1”. */
  code: text(40).min(1),
  /** Nazwa na liście formatek; pusta = domyślna. */
  name: text(80).default(''),
  /** Co ogranicza przestrzeń: nazwa elementu albo formuła położenia. */
  left: formula.default('bok_lewy'),
  right: formula.default('bok_prawy'),
  bottom: formula.default('wieniec_dolny'),
  top: formula.default('wieniec_górny'),
  count: z.number().int().min(1).max(12).default(1),
  /** Kolejne światła od lewej lub od dołu, rozdzielone średnikiem; brakujące dzielą się po równo. Przy szufladach wysokości frontów. */
  gaps: formula.default(''),
  /** Cofnięcie od przodu korpusu. */
  setback: mm(0, 1000).default(0),
  hinge: hinge.default('left'),
  /** Front wpuszczony między boki zamiast nałożonego. */
  inset: z.boolean().default(false),
  covers: z.object({ left: cover, right: cover, bottom: cover, top: cover }).default({ left: 'auto', right: 'auto', bottom: 'auto', top: 'auto' }),
  /** Płyta: „carcass”, „front”, „back” albo konkretna z cennika. */
  material: id.default('carcass'),
  edged: z.array(z.enum(SIDES)).max(6).default(['front']),
  /** Swobodna formatka: płaszczyzna i formuły jak w opisie elementu. */
  plane: z.enum(['side', 'flat', 'front']).default('flat'),
  x: formula.default('0'),
  y: formula.default('0'),
  z: formula.default('0'),
  length: formula.default('szerokość'),
  width: formula.default('głębokość'),
  /** Łączenie z elementami, których dotyka końcami. */
  joined: z.boolean().default(true),
})
export type Addition = z.infer<typeof additionSchema>

/** Zmiana pojedynczej formatki, także tej z szablonu. */
export const editSchema = z.object({
  key: z.string().min(1).max(120),
  /** Ukryty element nie idzie do rozpiski ani wyceny. */
  hidden: z.boolean().default(false),
  name: text(80).default(''),
  material: id.nullable().default(null),
  /** Okleina na wskazanej stronie; `null` = bez okleiny. */
  edging: z.partialRecord(z.enum(SIDES), id.nullable()).default({}),
})
export type Edit = z.infer<typeof editSchema>

export const variableSchema = z.object({ name: text(40).min(1), value: formula })
export type Variable = z.infer<typeof variableSchema>

export const cabinetShape = z.object({
  name: text(80).min(1),
  kind: z.enum(['base', 'wall', 'tall', 'panel', 'front']),
  width: mm(10, 4000),
  height: mm(10, 3000),
  /** Głębokość korpusu razem z plecami, bez frontu. */
  depth: mm(10, 1200),
  /** Dół korpusu nad podłogą; przy szafkach stojących to wysokość nóżek. */
  elevation: mm(0, 3000),
  sections: z.array(sectionSchema).max(8),
  top: z.enum(['stretchers', 'panel']),
  back: z.boolean(),
  worktop: z.boolean(),
  /** Szerokość ślepej części w narożniku (0 = brak). */
  blind: mm(0, 1200),
  blindSide: z.enum(['left', 'right']),
  /** Materiał inny niż w całym projekcie. */
  carcass: id.nullable(),
  front: id.nullable(),
  /** Własne zmienne do formuł. */
  variables: z.array(variableSchema).max(40).default([]),
  /** Elementy dodane w edytorze szafki. */
  additions: z.array(additionSchema).max(80).default([]),
  edits: z.array(editSchema).max(200).default([]),
})
export type CabinetShape = z.infer<typeof cabinetShape>

export const cabinetSchema = cabinetShape.extend({
  id,
  wall: z.enum(WALLS),
  offset: mm(0, 20000),
  /** Odsunięcie od ściany, np. wyspa. */
  gap: mm(0, 10000),
})
export type Cabinet = z.infer<typeof cabinetSchema>

export const OPENING_KINDS = [
  { value: 'window', label: 'Okno' },
  { value: 'door', label: 'Drzwi' },
  { value: 'obstacle', label: 'Przeszkoda (rura, słup, grzejnik)' },
] as const

export const openingSchema = z.object({
  id,
  kind: z.enum(['window', 'door', 'obstacle']),
  wall: z.enum(WALLS),
  offset: mm(0, 20000),
  elevation: mm(0, 5000),
  width: mm(10, 10000),
  height: mm(10, 5000),
  depth: mm(0, 3000),
})
export type Opening = z.infer<typeof openingSchema>

export const designSchema = z.object({
  version: z.literal(1),
  room: z.object({ width: mm(300, 20000), depth: mm(300, 20000), height: mm(1000, 6000) }),
  openings: z.array(openingSchema).max(60),
  cabinets: z.array(cabinetSchema).max(150),
  materials: z.object({ carcass: id, front: id, back: id, edge: id, frontEdge: id, worktop: id }),
  handles: z.boolean(),
  joint: z.enum(['confirmat', 'dowel']),
  /** Ile takich samych kompletów powstaje, np. dwa jednakowe mieszkania. Projekt opisuje jeden. */
  copies: z.number().int().min(1).max(100).default(1),
  /** Osprzęt z cennika, np. podnośniki i kosze. Ilość dotyczy jednego kompletu. */
  accessories: z.array(z.object({ id, quantity: z.number().int().min(1).max(999) })).max(100).default([]),
  /** Założenia, z których automat ułożył kuchnię: dzięki nim można ją później poprawić jednym zdaniem. */
  kitchen: briefSchema.optional().catch(undefined),
})
export type Design = z.infer<typeof designSchema>

const price = z.number().min(0).max(1_000_000).nullable()

export const boardSchema = z.object({
  id,
  name: text(120).min(1),
  use: z.enum(['board', 'back', 'worktop']),
  thickness: z.number().min(1).max(80),
  sheetLength: mm(200, 6000),
  sheetWidth: mm(100, 3000),
  /** Rysunek drewna: formatek nie wolno obracać. */
  grain: z.boolean(),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  /** Kupowane gotowe na wymiar (szkło, front fornirowany): bez rozkroju, okleiny i plików maszynowych, cena za m². */
  ordered: z.boolean().default(false),
  /** Format arkusza jest tylko typowy: trzeba go potwierdzić u dostawcy. */
  check: z.boolean().default(false),
  /** Cena netto arkusza, przy blacie całej sztuki, a przy zamawianych na wymiar metra kwadratowego. */
  price,
})
export type Board = z.infer<typeof boardSchema>

export const edgeSchema = z.object({ id, name: text(120).min(1), thickness: z.number().min(0).max(5), price })
export type Edge = z.infer<typeof edgeSchema>

export const HARDWARE = [
  { value: 'hinge', label: 'Zawias z prowadnikiem', unit: 'szt.' },
  { value: 'slide', label: 'Prowadnice szuflady', unit: 'kpl.' },
  { value: 'handle', label: 'Uchwyt', unit: 'szt.' },
  { value: 'leg', label: 'Nóżka regulowana', unit: 'szt.' },
  { value: 'hanger', label: 'Zawieszka szafki górnej', unit: 'szt.' },
  { value: 'shelfPin', label: 'Podpórka półki', unit: 'szt.' },
  { value: 'confirmat', label: 'Konfirmat 7×50', unit: 'szt.' },
  { value: 'dowel', label: 'Kołek 8×35', unit: 'szt.' },
  { value: 'rail', label: 'Drążek na ubrania', unit: 'mb' },
  { value: 'lift', label: 'Podnośnik klapy', unit: 'kpl.' },
  { value: 'pullout', label: 'Kosz wysuwany (cargo)', unit: 'kpl.' },
] as const
export type HardwareKey = (typeof HARDWARE)[number]['value']

const offset = z.number().min(-100).max(300).nullable()

/** Szuflady: skrzynia z płyty (`wood`) albo gotowy system z metalowymi bokami (`box`), do którego tniemy tylko dno i tył. */
export const drawerSchema = z.object({
  name: text(80),
  kind: z.enum(['wood', 'box']),
  /** O ile milimetrów dno i tył są węższe od światła szafki. */
  bottom: offset,
  back: offset,
  /** O ile dno jest krótsze od prowadnicy. */
  length: offset,
  /** Dostępne wysokości tyłu. */
  backs: z.array(mm(30, 400)).max(8),
  /** Wymiary sprawdzone z kartą producenta. */
  confirmed: z.boolean(),
})
export type DrawerSystem = z.infer<typeof drawerSchema>

export const accessorySchema = z.object({ id, name: text(120).min(1), price })
export type Accessory = z.infer<typeof accessorySchema>

const hardwareKey = z.enum(HARDWARE.map(({ value }) => value) as [HardwareKey, ...HardwareKey[]])

export const catalogSchema = z.object({
  version: z.literal(1),
  boards: z.array(boardSchema).min(1).max(200),
  edges: z.array(edgeSchema).min(1).max(100),
  // Projekty sprzed dodania nowych okuć nie mają ich w cenniku.
  hardware: z.preprocess((value) => (value && typeof value === 'object' ? { lift: null, pullout: null, ...value } : value), z.record(hardwareKey, price)),
  /** Producent i model każdego okucia. */
  models: z.partialRecord(hardwareKey, text(120)).default({}),
  drawer: drawerSchema.default({ name: '', kind: 'wood', bottom: null, back: null, length: null, backs: [], confirmed: true }),
  accessories: z.array(accessorySchema).max(300).default([]),
  rates: z.object({
    /** Cięcie i oklejanie, robocizna — netto. */
    cutPerSheet: price,
    edgingPerMeter: price,
    perCabinet: price,
    perDrawer: price,
    assemblyPerCabinet: price,
    transport: price,
  }),
  margin: z.number().min(0).max(500).nullable(),
  vat: z.union([z.literal(0), z.literal(8), z.literal(23)]),
  rules: z.object({
    /** Szczelina między frontami. */
    gap: z.number().min(0).max(10),
    /** Rzaz piły i obrównanie arkusza. */
    kerf: z.number().min(0).max(10),
    trim: mm(0, 50),
    /** Łączny luz na prowadnice po obu stronach szuflady. */
    drawerClearance: mm(0, 100),
    handleSpacing: mm(0, 1000),
  }),
})
export type Catalog = z.infer<typeof catalogSchema>

export const pricingSchema = z.object({
  /** `null` = z cennika. */
  margin: z.number().min(0).max(500).nullable(),
  vat: z.union([z.literal(0), z.literal(8), z.literal(23)]).nullable(),
  discount: z.number().min(0).max(100),
  validDays: z.number().int().min(1).max(365),
  extras: z.array(z.object({ id, name: text(120).min(1), amount: z.number().min(0).max(1_000_000) })).max(50),
  note: text(2000),
})
export type Pricing = z.infer<typeof pricingSchema>
export const emptyPricing = (): Pricing => ({ margin: null, vat: null, discount: 0, validDays: 14, extras: [], note: '' })

export const taskSchema = z.object({ id, title: text(200).min(1), done: z.boolean(), due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable() })
export type ProjectTask = z.infer<typeof taskSchema>
export const tasksSchema = z.array(taskSchema).max(200)

export const DEFAULT_TASKS = [
  'Pomiar u klienta',
  'Potwierdzenie wymiarów i sprzętów AGD',
  'Projekt i wycena',
  'Akceptacja klienta i zaliczka',
  'Zamówienie płyt, obrzeży i okuć',
  'Rozkrój płyt',
  'Oklejanie krawędzi',
  'Wiercenie',
  'Montaż korpusów i szuflad',
  'Kontrola kompletności',
  'Transport',
  'Montaż u klienta',
  'Odbiór i rozliczenie',
]

export const PROJECT_STATUSES = [
  { value: 'measure', label: 'Pomiar' },
  { value: 'quote', label: 'Wycena' },
  { value: 'accepted', label: 'Zaakceptowany' },
  { value: 'production', label: 'W produkcji' },
  { value: 'assembly', label: 'Montaż' },
  { value: 'done', label: 'Zakończony' },
  { value: 'rejected', label: 'Odrzucony' },
] as const
export type ProjectStatus = (typeof PROJECT_STATUSES)[number]['value']
export const statusLabel = (value: string): string => PROJECT_STATUSES.find((status) => status.value === value)?.label ?? value

/** Dane klienta: bez imienia, nazwiska i adresu projekt nie powstanie. */
export const clientSchema = z.object({
  title: text(120).min(2, 'Wpisz nazwę projektu, np. Kuchnia.'),
  firstName: text(80).min(2, 'Wpisz imię klienta.'),
  lastName: text(80).min(2, 'Wpisz nazwisko klienta.'),
  street: text(160).min(3, 'Wpisz ulicę i numer.'),
  postalCode: text(6).regex(/^\d{2}-\d{3}$/, 'Kod pocztowy ma postać 00-000.'),
  city: text(100).min(2, 'Wpisz miejscowość.'),
  phone: text(40),
  email: z.union([z.literal(''), z.email('Sprawdź adres e-mail.')]),
})
export type Client = z.infer<typeof clientSchema>

/** Dane wykonawcy na ofercie. */
export const companySchema = z.object({ name: text(160).min(1, 'Wpisz nazwę firmy.'), street: text(160), postalCode: text(10), city: text(120), nip: text(20), phone: text(40) })
export type Company = z.infer<typeof companySchema>
export const emptyCompany = (): Company => ({ name: '', street: '', postalCode: '', city: '', nip: '', phone: '' })
