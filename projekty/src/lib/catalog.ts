import { WOODEN_DRAWER } from './producers'
import type { Board, Catalog, Design } from './types'

/** Cennik na start: typowe materiały i zasady konstrukcji. Ceny są puste, bo zna je tylko właściciel. */
export const defaultCatalog = (): Catalog => ({
  version: 1,
  boards: [
    { id: 'plyta-biala-18', name: 'Płyta laminowana biała 18', use: 'board', thickness: 18, sheetLength: 2800, sheetWidth: 2070, grain: false, ordered: false, color: '#f3f2ee', price: null, check: false },
    { id: 'plyta-dab-18', name: 'Płyta laminowana dąb 18', use: 'board', thickness: 18, sheetLength: 2800, sheetWidth: 2070, grain: true, ordered: false, color: '#c9a77b', price: null, check: false },
    { id: 'plyta-grafit-18', name: 'Płyta laminowana grafit 18', use: 'board', thickness: 18, sheetLength: 2800, sheetWidth: 2070, grain: false, ordered: false, color: '#4a4c4e', price: null, check: false },
    { id: 'front-mdf-18', name: 'Płyta MDF lakierowana 18', use: 'board', thickness: 18, sheetLength: 2800, sheetWidth: 2070, grain: false, ordered: false, color: '#8fa394', price: null, check: false },
    { id: 'plyta-biala-16', name: 'Płyta laminowana biała 16, dna szuflad', use: 'board', thickness: 16, sheetLength: 2800, sheetWidth: 2070, grain: false, ordered: false, color: '#f3f2ee', price: null, check: false },
    { id: 'front-szklany', name: 'Front szklany brązowy, na zamówienie', use: 'board', thickness: 4, sheetLength: 2800, sheetWidth: 2070, grain: false, ordered: true, color: '#7d6552', price: null, check: false },
    { id: 'hdf-bialy-3', name: 'HDF biały 3', use: 'back', thickness: 3, sheetLength: 2800, sheetWidth: 2070, grain: false, ordered: false, color: '#e6e3dc', price: null, check: false },
    { id: 'blat-38', name: 'Blat laminowany 38, głębokość 600', use: 'worktop', thickness: 38, sheetLength: 4100, sheetWidth: 600, grain: true, ordered: false, color: '#8a6a4a', price: null, check: false },
  ],
  edges: [
    { id: 'abs-08', name: 'Obrzeże ABS 0,8', thickness: 0.8, price: null },
    { id: 'abs-2', name: 'Obrzeże ABS 2', thickness: 2, price: null },
  ],
  hardware: { hinge: null, slide: null, handle: null, leg: null, hanger: null, shelfPin: null, confirmat: null, dowel: null, rail: null, lift: null, pullout: null },
  models: {},
  drawer: WOODEN_DRAWER,
  accessories: [],
  rates: { cutPerSheet: null, edgingPerMeter: null, perCabinet: null, perDrawer: null, assemblyPerCabinet: null, transport: null },
  margin: null,
  vat: 23,
  rules: { gap: 3, kerf: 4, trim: 10, drawerClearance: 26, handleSpacing: 128 },
})

const boardFor = (catalog: Catalog, use: Board['use'], skip = 0): string => {
  const matching = catalog.boards.filter((board) => board.use === use)
  return (matching[skip] ?? matching[0] ?? catalog.boards[0])!.id
}

export const emptyDesign = (catalog: Catalog): Design => ({
  version: 1,
  room: { width: 3600, depth: 3000, height: 2600 },
  openings: [],
  cabinets: [],
  materials: {
    carcass: boardFor(catalog, 'board'),
    front: boardFor(catalog, 'board', 1),
    back: boardFor(catalog, 'back'),
    edge: catalog.edges[0]!.id,
    frontEdge: (catalog.edges[1] ?? catalog.edges[0]!).id,
    worktop: boardFor(catalog, 'worktop'),
  },
  handles: true,
  joint: 'confirmat',
  copies: 1,
  accessories: [],
})

/** Materiał z cennika projektu. Usunięty z cennika zastępuje pierwszy o tym samym przeznaczeniu. */
export function board(catalog: Catalog, id: string, use: Board['use'] = 'board'): Board {
  return catalog.boards.find((item) => item.id === id) ?? catalog.boards.find((item) => item.use === use) ?? catalog.boards[0]!
}

/** Po wczytaniu nowego cennika: odwołania do materiałów, których już nie ma, wracają do pierwszego pasującego. */
export function rebind(design: Design, catalog: Catalog): Design {
  const known = new Set(catalog.boards.map(({ id }) => id))
  const edges = new Set(catalog.edges.map(({ id }) => id))
  const fallback = emptyDesign(catalog).materials
  const keep = (id: string, other: string) => (known.has(id) ? id : other)
  const keepEdge = (id: string, other: string) => (edges.has(id) ? id : other)
  const { materials } = design
  return {
    ...design,
    accessories: design.accessories.filter(({ id }) => catalog.accessories.some((item) => item.id === id)),
    materials: {
      carcass: keep(materials.carcass, fallback.carcass),
      front: keep(materials.front, fallback.front),
      back: keep(materials.back, fallback.back),
      worktop: keep(materials.worktop, fallback.worktop),
      edge: keepEdge(materials.edge, fallback.edge),
      frontEdge: keepEdge(materials.frontEdge, fallback.frontEdge),
    },
    cabinets: design.cabinets.map((cabinet) => ({
      ...cabinet,
      carcass: cabinet.carcass && known.has(cabinet.carcass) ? cabinet.carcass : null,
      front: cabinet.front && known.has(cabinet.front) ? cabinet.front : null,
      additions: cabinet.additions.map((item) => (['carcass', 'front', 'back'].includes(item.material) || known.has(item.material) ? item : { ...item, material: item.kind === 'doors' || item.kind === 'drawers' ? 'front' : 'carcass' })),
      edits: cabinet.edits.map((edit) => ({
        ...edit,
        material: edit.material && known.has(edit.material) ? edit.material : null,
        edging: Object.fromEntries(Object.entries(edit.edging).filter(([, id]) => id === null || edges.has(id!))),
      })),
    })),
  }
}
