import { defaultCatalog, emptyDesign } from './catalog'
import { template } from './library'
import { DEFAULT_TASKS, emptyPricing, type Cabinet } from './types'

/** Kuchnia pokazowa. Klient i ceny są zmyślone. */
export function sampleProject() {
  const catalog = defaultCatalog()
  const prices: Record<string, number> = { board: 260, back: 70, worktop: 380 }
  catalog.boards.forEach((item) => (item.price = prices[item.use]!))
  catalog.edges.forEach((item) => (item.price = 3))
  Object.assign(catalog.hardware, { hinge: 9, slide: 75, handle: 14, leg: 3, hanger: 6, shelfPin: 0.3, confirmat: 0.2, dowel: 0.1, rail: 25, lift: 160, pullout: 320 })
  catalog.rates = { cutPerSheet: 60, edgingPerMeter: 5, perCabinet: 120, perDrawer: 45, assemblyPerCabinet: 90, transport: 250 }
  catalog.margin = 30
  let number = 0
  const place = (key: string, offset: number, data: Partial<Cabinet> = {}): Cabinet => ({ ...template(key)!.shape, id: `p${++number}`, wall: 'A', offset, gap: 0, ...data })
  return {
    client: { title: 'Kuchnia pokazowa', firstName: 'Anna', lastName: 'Przykładowa', street: 'Klonowa 5', postalCode: '00-000', city: 'Miasto', phone: '', email: '' },
    status: 'quote' as const,
    catalog,
    design: {
      ...emptyDesign(catalog),
      room: { width: 3400, depth: 2800, height: 2600 },
      openings: [{ id: 'okno', kind: 'window' as const, wall: 'B' as const, offset: 900, elevation: 950, width: 1200, height: 1300, depth: 0 }],
      cabinets: [
        place('slupek-lodowka', 0),
        place('dolna-szuflady', 600),
        place('dolna-zlew', 1200),
        place('front-zmywarka', 2000),
        place('dolna-2d', 2600),
        place('gorna-1d', 600, { width: 600 }),
        place('gorna-2d', 1200),
        place('gorna-okap', 2000, { height: 720, elevation: 1400, name: 'Górna z pochłaniaczem' }),
        place('gorna-2d', 2600),
      ],
    },
    pricing: { ...emptyPricing(), note: 'Ceny w tym projekcie są zmyślone i służą tylko do pokazu.' },
    tasks: DEFAULT_TASKS.map((title, index) => ({ id: `z${index}`, title, done: index < 2, due: null })),
  }
}
