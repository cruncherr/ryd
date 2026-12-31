import { strFromU8, unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'

import { buildCabinet, layoutSections, type Panel } from '@/lib/build'
import { defaultCatalog, emptyDesign, rebind } from '@/lib/catalog'
import { buildReport } from '@/lib/cutlist'
import { LIBRARY, template } from '@/lib/library'
import { cutlistCsv, machineDrills, machineZip, mprProgram } from '@/lib/mpr'
import { ACCESSORY_MODELS, BOARD_LINES, boardFrom, DRAWER_SYSTEMS } from '@/lib/producers'
import { nest } from '@/lib/nesting'
import { buildQuote, nestAll, worktopPieces } from '@/lib/quote'
import { boxOf, checkRoom, freeOffset, overlaps, worktops } from '@/lib/room'
import { catalogSchema, clientSchema, designSchema, emptyPricing, type Cabinet, type Catalog, type Design } from '@/lib/types'

const catalog = defaultCatalog()
const place = (key: string, data: Partial<Cabinet> = {}): Cabinet => ({ ...template(key)!.shape, id: key, wall: 'A', offset: 0, gap: 0, ...data })
const designOf = (...cabinets: Cabinet[]): Design => ({ ...emptyDesign(catalog), cabinets })
const build = (cabinet: Cabinet, design = designOf()) => buildCabinet(cabinet, design, catalog)
const named = (panels: Panel[], name: string) => panels.filter((panel) => panel.name === name)

/** Cennik z okrągłymi cenami, żeby wynik dało się policzyć w pamięci. */
const priced = (): Catalog => {
  const next = defaultCatalog()
  next.boards.forEach((item) => (item.price = 100))
  next.edges.forEach((item) => (item.price = 1))
  for (const key of Object.keys(next.hardware) as Array<keyof Catalog['hardware']>) next.hardware[key] = 1
  next.rates = { cutPerSheet: 10, edgingPerMeter: 1, perCabinet: 50, perDrawer: 20, assemblyPerCabinet: 30, transport: 200 }
  next.margin = 50
  return next
}

describe('schematy', () => {
  it('cennik startowy, pusty projekt i cała biblioteka są poprawne', () => {
    expect(catalogSchema.parse(catalog)).toEqual(catalog)
    for (const { key } of LIBRARY) {
      const design = designOf(place(key))
      expect(designSchema.parse(design), key).toEqual(design)
    }
    expect(new Set(LIBRARY.map(({ key }) => key)).size).toBe(LIBRARY.length)
  })
  it('projekt bez nazwiska albo adresu klienta nie powstanie', () => {
    const client = { title: 'Kuchnia', firstName: 'Anna', lastName: 'Nowak', street: 'Długa 1', postalCode: '00-950', city: 'Warszawa', phone: '', email: '' }
    expect(clientSchema.safeParse(client).success).toBe(true)
    for (const key of ['firstName', 'lastName', 'street', 'city'] as const) expect(clientSchema.safeParse({ ...client, [key]: ' ' }).success, key).toBe(false)
  })
})

describe('budowa szafki', () => {
  it('dolna 450 z jednymi drzwiami ma właściwe formatki', () => {
    const { panels, hardware, issues } = build(place('dolna-1d'))
    expect(issues).toEqual([])
    expect(panels.map(({ name, length, width }) => [name, length, width])).toEqual([
      ['Bok lewy', 720, 507],
      ['Bok prawy', 720, 507],
      ['Wieniec dolny', 414, 507],
      ['Trawers przedni', 414, 100],
      ['Trawers tylny', 414, 100],
      ['Plecy', 718, 448],
      ['Półka', 412, 487],
      ['Drzwi', 717, 447],
    ])
    expect(hardware).toMatchObject({ hinge: 2, handle: 1, leg: 4, shelfPin: 4, confirmat: 14 })
  })

  it('każda szafka z biblioteki buduje się bez uwag, a jej elementy nie przenikają się', () => {
    for (const { key } of LIBRARY) {
      const { panels, issues } = build(place(key))
      expect(issues, key).toEqual([])
      const boxes = panels.map((panel) => ({ name: panel.name, min: [...panel.position] as [number, number, number], max: panel.position.map((value, axis) => value + panel.size[axis]!) as [number, number, number] }))
      boxes.forEach((box, index) => boxes.slice(index + 1).forEach((other) => expect(overlaps(box, other, 0.05), `${key}: ${box.name} / ${other.name}`).toBe(false)))
    }
  })

  it('każdy otwór leży w formatce i żadne dwa z tej samej strony nie zachodzą na siebie', () => {
    for (const joint of ['confirmat', 'dowel'] as const) {
      for (const { key } of LIBRARY) {
        for (const panel of build(place(key), { ...designOf(), joint }).panels) {
          const drills = machineDrills(panel)
          for (const drill of drills) {
            expect(drill.x, `${key} ${panel.name}`).toBeGreaterThanOrEqual(0)
            expect(drill.x).toBeLessThanOrEqual(panel.length)
            expect(drill.y).toBeGreaterThanOrEqual(0)
            expect(drill.y).toBeLessThanOrEqual(panel.width)
          }
          const vertical = drills.filter((drill) => drill.kind === 'vertical')
          vertical.forEach((a, index) => vertical.slice(index + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y), `${key} ${panel.name}`).toBeGreaterThan((a.diameter + b.diameter) / 2)))
        }
      }
    }
  })

  it('otwory w bokach spotykają się z otworami w czołach', () => {
    const { panels } = build(place('dolna-1d'))
    const ends = panels.filter(({ role }) => role === 'horizontal' || role === 'stretcher').flatMap(({ drills }) => drills)
    const through = panels.filter(({ role }) => role === 'side').flatMap(({ drills }) => drills.filter(({ through }) => through))
    expect(ends).toHaveLength(14)
    for (const end of ends) expect(through.some(({ at }) => at.every((value, axis) => value === end.at[axis]))).toBe(true)
  })

  it('lewy i prawy bok to odbicia lustrzane', () => {
    const { panels } = build(place('dolna-otwarta'))
    const [left, right] = [named(panels, 'Bok lewy')[0]!, named(panels, 'Bok prawy')[0]!]
    const points = (panel: Panel, mirror: boolean) => machineDrills(panel).map(({ x, y }) => `${x}:${mirror ? panel.width - y : y}`).sort()
    expect(points(left, false)).toEqual(points(right, true))
    // Przód lewego boku jest na maszynie u góry, prawego na dole.
    expect(left.edging).toMatchObject({ y0: null, y1: 'abs-08' })
    expect(right.edging).toMatchObject({ y0: 'abs-08', y1: null })
  })

  it('wnęka zachowuje podane światło', () => {
    const { shape } = template('slupek-piekarnik')!
    const { spans } = layoutSections(shape, 18)
    expect(spans[1]!.open[1] - spans[1]!.open[0]).toBe(595)
    const low = layoutSections(template('dolna-piekarnik')!.shape, 18)
    expect(low.spans[1]!.open[1] - low.spans[1]!.open[0]).toBe(595)
  })

  it('niemożliwe wymiary dają ostrzeżenie zamiast błędu', () => {
    expect(build(place('dolna-1d', { width: 30 })).issues.length).toBeGreaterThan(0)
    expect(build(place('slupek-piekarnik', { height: 700 })).issues.join()).toContain('nie mieszczą się')
    expect(build(place('dolna-szuflady', { depth: 200 })).issues.join()).toContain('za płytka')
  })
})

describe('pomieszczenie', () => {
  it('szafki na czterech ścianach stoją w środku pokoju, przodem do środka', () => {
    const { room } = designOf()
    for (const wall of ['A', 'B', 'C', 'D'] as const) {
      const box = boxOf(room, place('dolna-1d', { wall, offset: 100 }))
      expect(box.min[0]).toBeGreaterThanOrEqual(0)
      expect(box.min[2]).toBeGreaterThanOrEqual(0)
      expect(box.max[0]).toBeLessThanOrEqual(room.width)
      expect(box.max[2]).toBeLessThanOrEqual(room.depth)
    }
    expect(boxOf(room, place('dolna-1d', { wall: 'B', offset: 100 }))).toEqual({ min: [3090, 100, 100], max: [3600, 820, 550] })
  })
  it('ostrzega o kolizji, wyjściu poza ścianę i zasłoniętym oknie', () => {
    const design = designOf(place('dolna-1d', { id: 'a' }), place('dolna-1d', { id: 'b', offset: 400 }), place('gorna-1d', { id: 'c', offset: 3400 }))
    design.openings.push({ id: 'o', kind: 'window', wall: 'A', offset: 3000, elevation: 900, width: 600, height: 1200, depth: 0 })
    const messages = checkRoom(design).map(({ message }) => message).join('\n')
    expect(messages).toContain('nachodzi na')
    expect(messages).toContain('wychodzi poza ścianę A')
    expect(messages).toContain('zasłania okno')
  })
  it('nowa szafka trafia w pierwsze wolne miejsce', () => {
    const design = designOf(place('dolna-1d'), place('dolna-2d', { id: 'x', offset: 450 }))
    expect(freeOffset(design, { ...template('dolna-1d')!.shape, wall: 'A' })).toBe(1250)
    expect(freeOffset(design, { ...template('gorna-1d')!.shape, wall: 'A' })).toBe(0)
  })
  it('blat łączy sąsiednie szafki, a przerwa go dzieli', () => {
    const design = designOf(place('dolna-1d'), place('dolna-2d', { id: 'x', offset: 450 }), place('dolna-1d', { id: 'y', offset: 2000 }))
    expect(worktops(design, catalog).map(({ from, length }) => [from, length])).toEqual([[0, 1250], [2000, 450]])
  })
})

describe('rozpiska i rozkrój', () => {
  it('wymiar do cięcia jest mniejszy o obrzeże', () => {
    const { parts } = buildReport(designOf(place('dolna-1d')), catalog)
    const door = parts.find(({ name }) => name === 'Drzwi')!
    expect([door.length, door.width, door.cutLength, door.cutWidth]).toEqual([717, 447, 713, 443])
    const side = parts.find(({ name }) => name === 'Bok lewy')!
    expect([side.cutLength, side.cutWidth]).toEqual([720, 506.2])
  })
  it('układ mieści się na arkuszu, nic się nie nakłada i nic nie ginie', () => {
    const report = buildReport(designOf(...LIBRARY.map(({ key }, index) => place(key, { id: `${index}` }))), catalog)
    const nestings = nestAll(report, catalog)
    const placed = nestings.reduce((total, item) => total + item.unplaced.length + item.sheets.reduce((sum, sheet) => sum + sheet.placements.length, 0), 0)
    expect(placed).toBe(report.parts.reduce((total, part) => total + part.quantity, 0))
    for (const { sheets, material } of nestings) {
      for (const { placements } of sheets) {
        placements.forEach((a, index) => {
          expect(a.x + a.length).toBeLessThanOrEqual(material.sheetLength - 10 + 0.01)
          expect(a.y + a.width).toBeLessThanOrEqual(material.sheetWidth - 10 + 0.01)
          if (material.grain) expect(a.rotated).toBe(false)
          placements.slice(index + 1).forEach((b) => {
            const apart = a.x + a.length + 3.99 <= b.x || b.x + b.length + 3.99 <= a.x || a.y + a.width + 3.99 <= b.y || b.y + b.width + 3.99 <= a.y
            expect(apart, `${a.code} / ${b.code}`).toBe(true)
          })
        })
      }
    }
  })
  it('formatka większa niż arkusz jest wymieniona osobno', () => {
    const { parts } = buildReport(designOf(place('bok-ozdobny', { height: 2900 })), catalog)
    const result = nest(parts, catalog.boards[1]!, catalog)
    expect(result.sheets).toHaveLength(0)
    expect(result.unplaced).toHaveLength(1)
  })
})

describe('wycena', () => {
  const quoteFor = (data: Catalog, pricing = emptyPricing(), design = designOf(place('dolna-szuflady'))) => {
    const report = buildReport(design, data)
    return buildQuote(report, nestAll(report, data), design, data, pricing)
  }
  it('bez cen podaje listę braków, a nie udawaną kwotę', () => {
    const quote = quoteFor(catalog)
    expect(quote.gross).toBe(0)
    expect(quote.missing).toEqual(expect.arrayContaining(['Płyta laminowana biała 18', 'Prowadnice szuflady', 'Wykonanie szafek', 'Marża']))
  })
  it('sumuje koszty, marżę, dodatki, rabat i VAT', () => {
    const data = priced()
    const quote = quoteFor(data, { ...emptyPricing(), discount: 10, extras: [{ id: 'e', name: 'Zlew', amount: 100 }] })
    expect(quote.missing).toEqual([])
    const cost = quote.lines.reduce((total, line) => total + line.total, 0)
    expect(quote.cost).toBeCloseTo(cost, 2)
    expect(quote.margin).toBeCloseTo(cost * 0.5, 2)
    expect(quote.net).toBeCloseTo((cost * 1.5 + 100) * 0.9, 1)
    expect(quote.gross).toBeCloseTo(quote.net + quote.vat, 2)
    expect(quote.lines.find(({ name }) => name === 'Wykonanie szuflad')).toMatchObject({ quantity: 3, total: 60 })
  })
  it('pusty projekt kosztuje zero i niczego nie brakuje', () => {
    expect(quoteFor(catalog, emptyPricing(), designOf())).toMatchObject({ gross: 0, missing: [], lines: [] })
  })
})

describe('pliki maszynowe', () => {
  const report = buildReport(designOf(place('dolna-1d')), catalog)
  it('program boku ma wymiary formatki i komplet otworów', () => {
    const side = report.parts.find(({ name }) => name === 'Bok lewy')!
    const program = mprProgram(side, 'Kuchnia Łąkowa "1"')
    expect(program.startsWith('[H\r\nVERSION="4.0"')).toBe(true)
    expect(program.endsWith('!\r\n')).toBe(true)
    expect(program).toContain('L="720"\r\n')
    expect(program).toContain('KM="Kuchnia Lakowa 1 / 1.01 Bok lewy')
    expect(program.match(/<102 \\BohrVert\\/g)).toHaveLength(side.panel!.drills.length)
    expect([...program].every((char) => char.charCodeAt(0) < 127)).toBe(true)
  })
  it('wieniec wierci się w czoła z obu stron', () => {
    const program = mprProgram(report.parts.find(({ name }) => name === 'Wieniec dolny')!, 'x')
    expect(program.match(/BM="XP"/g)).toHaveLength(3)
    expect(program.match(/BM="XM"/g)).toHaveLength(3)
    expect(program).toContain('ZA="D/2"')
  })
  it('paczka zawiera instrukcję, listę i po jednym programie na formatkę z otworami', () => {
    const files = unzipSync(machineZip(report, catalog, 'Kuchnia'))
    const programs = report.parts.filter(({ panel }) => panel?.drills.length).length
    expect(Object.keys(files)).toHaveLength(programs + 2)
    expect(strFromU8(files['formatki.csv']!)).toContain('Bok lewy')
  })
  it('nazwa zaczynająca się znakiem równości nie staje się formułą w Excelu', () => {
    const rows = buildReport(designOf(place('bok-ozdobny', { name: '=1+1' })), catalog)
    expect(cutlistCsv(rows, catalog)).toContain(`"'=1+1"`)
  })
})

describe('komplety, blaty i elementy na zamówienie', () => {
  const one = designOf(place('dolna-szuflady'), place('front-zmywarka', { offset: 600 }))
  const quoteOf = (design: Design, prices = priced()) => {
    const report = buildReport(design, prices)
    return { report, quote: buildQuote(report, nestAll(report, prices), design, prices, emptyPricing()) }
  }
  it('dwa komplety to podwójne formatki, okucia i robocizna, ale jeden transport', () => {
    const single = quoteOf(one)
    const double = quoteOf({ ...one, copies: 2 })
    const pieces = (report: typeof single.report) => report.parts.reduce((total, part) => total + part.quantity, 0)
    expect(pieces(double.report)).toBe(2 * pieces(single.report))
    expect(double.report.hardware.slide).toBe(6)
    expect(double.report.drawers).toBe(6)
    expect(double.quote.lines.find(({ name }) => name === 'Transport')?.quantity).toBe(1)
  })
  it('sam front i blenda nie liczą się jako wykonana szafka', () => {
    expect(quoteOf(one).quote.lines.find(({ name }) => name === 'Wykonanie szafek')?.quantity).toBe(1)
  })
  it('projekt zapisany przed dodaniem kompletów wczytuje się jako jeden', () => {
    const { copies, ...old } = one
    expect(copies).toBe(1)
    expect(designSchema.parse(old).copies).toBe(1)
  })
  it('z blatu 4100 wychodzi jeden odcinek 2330, więc trzy odcinki to trzy blaty', () => {
    expect(worktopPieces([2330, 2330, 2330], 4100, 4)).toBe(3)
    expect(worktopPieces([2000, 2000], 4100, 4)).toBe(1)
    expect(worktopPieces([5000], 4100, 4)).toBe(2)
    expect(worktopPieces([4100], 4100, 4)).toBe(1)
    expect(worktopPieces([], 4100, 4)).toBe(0)
  })
  it('szklany front jest zamawiany z metra: bez rozkroju, okleiny i programu na maszynę', () => {
    const { report, quote } = quoteOf(designOf(place('dolna-1d', { front: 'front-szklany' })))
    const glass = report.parts.filter(({ ordered }) => ordered)
    expect(glass).toHaveLength(1)
    expect(Object.values(glass[0]!.edging)).toEqual([null, null, null, null])
    expect(nestAll(report, catalog).some(({ material }) => material.ordered)).toBe(false)
    expect(quote.lines.find(({ unit }) => unit === 'm²')?.quantity).toBeCloseTo(0.32, 2)
    expect(cutlistCsv(report, catalog)).not.toContain('szklany')
    expect(Object.keys(unzipSync(machineZip(report, catalog, 'x'))).some((name) => name.includes('drzwi'))).toBe(false)
  })
  it('półka leży, a listwa ma długość wzdłuż rysunku drewna', () => {
    const shelf = build(place('polka')).panels[0]!
    expect([shelf.length, shelf.width, shelf.thickness]).toEqual([800, 250, 18])
    const strip = build(place('listwa')).panels[0]!
    expect([strip.length, strip.width, strip.thickness]).toEqual([2400, 100, 18])
  })
})

describe('drzwi zasłaniające wnękę', () => {
  const cabinet = place('slupek-pralka-drzwi')
  it('skrzydło sięga od dołu do góry, a prowadniki omijają półkę stałą', () => {
    const { panels } = build(cabinet)
    const [door] = named(panels, 'Drzwi')
    expect(door!.length).toBe(2297)
    const shelf = named(panels, 'Półka stała')[0]!
    const line = shelf.position[1] + shelf.size[1] / 2
    const plates = named(panels, 'Bok lewy')[0]!.drills.filter(({ diameter, depth }) => diameter === 5 && depth === 12)
    expect(plates.some(({ at }) => Math.abs(at[1] - line) < 30)).toBe(false)
  })
  it('bez zaznaczenia drzwi kończą się nad wnęką', () => {
    const sections = cabinet.sections.map((section) => ({ ...section, cover: false }))
    expect(named(build({ ...cabinet, sections }).panels, 'Drzwi')[0]!.length).toBeLessThan(1400)
  })
  it('szafka zapisana wcześniej wczytuje się bez zmian', () => {
    const { cover, ...old } = cabinet.sections[1]!
    expect(cover).toBe(true)
    expect(designSchema.parse({ ...designOf(cabinet), cabinets: [{ ...cabinet, sections: [old] }] }).cabinets[0]!.sections[0]!.cover).toBe(false)
  })
})

it('po zmianie cennika projekt nie wskazuje na usunięte materiały', () => {
  const smaller = { ...catalog, boards: catalog.boards.filter(({ id }) => id !== 'plyta-dab-18') }
  const next = rebind(designOf(place('dolna-1d', { front: 'plyta-dab-18' })), smaller)
  expect(next.materials.front).toBe('plyta-grafit-18')
  expect(next.cabinets[0]!.front).toBeNull()
})

describe('producenci', () => {
  const withDrawer = (name: string): Catalog => ({ ...defaultCatalog(), drawer: DRAWER_SYSTEMS.find((item) => item.name === name)! })

  it('każda płyta i każdy system dają poprawny cennik', () => {
    const next = { ...defaultCatalog(), boards: [...defaultCatalog().boards, ...BOARD_LINES.map((line) => boardFrom(line, 'U999 test', '#111111', false))] }
    expect(catalogSchema.safeParse(next).success).toBe(true)
    for (const drawer of DRAWER_SYSTEMS) expect(catalogSchema.safeParse({ ...next, drawer }).success, drawer.name).toBe(true)
    for (const list of [ACCESSORY_MODELS, DRAWER_SYSTEMS.map(({ name }) => name), BOARD_LINES.map(({ producer, line }) => producer + line)]) expect(new Set(list).size).toBe(list.length)
  })
  it('cennik i projekt zapisane przed dodaniem producentów nadal się wczytują', () => {
    const { models: _m, drawer: _d, accessories: _a, ...old } = defaultCatalog()
    expect(catalogSchema.parse({ ...old, boards: old.boards.map(({ check: _check, ...item }) => item) })).toEqual(defaultCatalog())
    const { accessories: _b, ...design } = designOf()
    expect(designSchema.parse(design).accessories).toEqual([])
  })
  it('szuflady TANDEMBOX: dno i tył według karty producenta, bez drewnianych boków', () => {
    const cabinet = place('dolna-szuflady', { width: 600 })
    const { panels, drawers, hardware } = buildCabinet(cabinet, designOf(), withDrawer('Blum TANDEMBOX antaro'))
    const bottoms = named(panels, 'Dno szuflady')
    const backs = named(panels, 'Tył szuflady')
    expect(bottoms).toHaveLength(drawers)
    expect(backs).toHaveLength(drawers)
    // Światło 600 − 2 × 18 = 564; prowadnica 450, bo korpus ma w środku 507 mm.
    expect([bottoms[0]!.length, bottoms[0]!.width, bottoms[0]!.thickness]).toEqual([489, 426, 16])
    expect(backs[0]!.length).toBe(477)
    expect(backs.every(({ width }) => [84, 116, 199].includes(width))).toBe(true)
    expect(named(panels, 'Bok szuflady lewy')).toEqual([])
    expect(hardware.slide).toBe(drawers)
  })
  it('system bez danych z karty nie zgaduje wymiarów, tylko o nie prosi', () => {
    const { panels, issues } = buildCabinet(place('dolna-szuflady'), designOf(), withDrawer('Grass Vionaro'))
    expect(named(panels, 'Dno szuflady')).toEqual([])
    expect(issues.join()).toContain('Grass Vionaro')
  })
  it('niepotwierdzony format płyty i wymiary szuflad ostrzegają przed cięciem', () => {
    const next = withDrawer('Blum TANDEMBOX antaro')
    next.drawer = { ...next.drawer, confirmed: false }
    const board = boardFrom(BOARD_LINES.find(({ check }) => check)!, '', '#111111', false)
    next.boards.push(board)
    const design = designOf(place('dolna-szuflady'))
    const messages = (catalogNow: Catalog) => buildReport({ ...design, materials: { ...design.materials, front: board.id } }, catalogNow).warnings.map(({ message }) => message).join()
    expect(messages(next)).toContain('Potwierdź je u dostawcy')
    expect(messages(next)).toContain('porównaj wymiary den')
    board.check = false
    next.drawer.confirmed = true
    expect(messages(next)).not.toMatch(/dostawcy|porównaj/)
  })
  it('akcesoria i nazwy okuć trafiają na listę i do ceny każdego kompletu', () => {
    const next = priced()
    next.models = { hinge: 'Blum CLIP top' }
    next.accessories = [{ id: 'cargo', name: 'Rejs cargo', price: 250 }, { id: 'led', name: 'GTV LED', price: null }]
    const design = { ...designOf(place('dolna-1d')), copies: 2, accessories: [{ id: 'cargo', quantity: 3 }, { id: 'led', quantity: 1 }] }
    const report = buildReport(design, next)
    const quote = buildQuote(report, nestAll(report, next), design, next, emptyPricing())
    expect(quote.lines.find(({ name }) => name === 'Rejs cargo')).toMatchObject({ quantity: 6, total: 1500, group: 'Okucia' })
    expect(quote.lines.some(({ name }) => name.endsWith(': Blum CLIP top'))).toBe(true)
    expect(quote.missing).toEqual(['GTV LED'])
    expect(rebind(design, defaultCatalog()).accessories).toEqual([])
  })
})
