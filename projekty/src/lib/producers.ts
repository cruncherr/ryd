import type { Board, Catalog, DrawerSystem, HardwareKey } from './types'

/**
 * Producenci płyt i okuć. `check: false` mają tylko formaty znalezione w materiałach producenta lub sprzedawcy;
 * pozostałe są typowe dla branży i program prosi, żeby je potwierdzić przed cięciem. Cen nie podajemy, bo zależą od umowy z hurtownią.
 */

export type BoardLine = { producer: string; line: string; group: 'Płyty laminowane' | 'Akryl' | 'Lakier i folia na fronty' } & Pick<Board, 'thickness' | 'sheetLength' | 'sheetWidth' | 'check'>

const line = (group: BoardLine['group'], producer: string, name: string, thickness: number, sheetLength: number, sheetWidth: number, check = false): BoardLine => ({ group, producer, line: name, thickness, sheetLength, sheetWidth, check })

export const BOARD_LINES: BoardLine[] = [
  line('Płyty laminowane', 'EGGER', 'Eurodekor', 18, 2800, 2070),
  line('Płyty laminowane', 'Kronospan', 'Kronodesign laminowana', 18, 2800, 2070),
  line('Płyty laminowane', 'Swiss Krono', 'One World', 18, 2800, 2070),
  line('Płyty laminowane', 'Pfleiderer', 'DecoBoard P2', 18, 2800, 2100),
  ...['Kaindl', 'Kastamonu', 'Cleaf', 'Finsa', 'Sonae Arauco Innovus', 'FunderMax', 'Unilin', 'Saviola'].map((name) => line('Płyty laminowane', name, 'laminowana', 18, 2800, 2070, true)),
  line('Akryl', 'Kronospan', 'Acrylic Gloss', 18.3, 2800, 1300),
  line('Akryl', 'REHAU', 'RAUVISIO brilliant', 19, 2800, 1300),
  line('Akryl', 'REHAU', 'RAUVISIO crystal', 19, 2800, 1300),
  line('Akryl', 'Acrylux', 'połysk i mat', 18, 2800, 1300),
  line('Akryl', 'Matdesign (Intar)', 'akrylowa', 18, 2800, 1300),
  line('Akryl', 'AGT', 'Akrilux', 18, 2800, 1220, true),
  line('Akryl', 'Senosan', 'na płycie MDF', 19, 2800, 1300, true),
  line('Akryl', 'Niemann', 'ACRYLICline', 19, 2800, 1300, true),
  line('Akryl', 'Forner', 'akrylowa', 18, 2800, 1300, true),
  line('Akryl', 'Gizir', 'akrylowa', 18, 2800, 1220, true),
  line('Lakier i folia na fronty', 'EGGER', 'PerfectSense', 18, 2800, 2070),
  line('Lakier i folia na fronty', 'Pfleiderer', 'płyta lakierowana', 18, 2800, 2100),
  line('Lakier i folia na fronty', 'REHAU', 'RAUVISIO tone', 18.6, 2800, 1300),
  line('Lakier i folia na fronty', 'AGT', 'Supramat, Soft Touch, połysk', 18, 2800, 1220),
  line('Lakier i folia na fronty', 'Kronospan', 'Mirror Gloss', 18, 2800, 2070, true),
  line('Lakier i folia na fronty', 'Alvic', 'Luxe, Zenit', 18, 2750, 1220, true),
  line('Lakier i folia na fronty', 'Evogloss (Kastamonu)', 'połysk i mat', 18, 2800, 1220, true),
]

export const BOARD_GROUPS = ['Płyty laminowane', 'Akryl', 'Lakier i folia na fronty'] as const

export const boardFrom = (source: BoardLine, decor: string, color: string, grain: boolean): Board => ({
  id: crypto.randomUUID(),
  name: `${source.producer} ${source.line}${decor.trim() ? ` ${decor.trim()}` : ''} ${String(source.thickness).replace('.', ',')}`.slice(0, 120),
  use: 'board',
  thickness: source.thickness,
  sheetLength: source.sheetLength,
  sheetWidth: source.sheetWidth,
  grain,
  ordered: false,
  color,
  price: null,
  check: source.check,
})

/** Szuflada skręcana z płyty, na prowadnicach kulkowych. */
export const WOODEN_DRAWER: DrawerSystem = { name: '', kind: 'wood', bottom: null, back: null, length: null, backs: [], confirmed: true }

const box = (name: string, bottom: number | null = null, back: number | null = null, length: number | null = null, backs: number[] = []): DrawerSystem =>
  ({ name, kind: 'box', bottom, back, length, backs, confirmed: bottom !== null && back !== null && length !== null && backs.length > 0 })

/** O ile węższe i krótsze od światła szafki i długości prowadnicy są dno i tył z płyty 16 mm. Puste pola wpisuje się z karty producenta. */
export const DRAWER_SYSTEMS: DrawerSystem[] = [
  box('Blum TANDEMBOX antaro', 75, 87, 24, [84, 116, 199]),
  box('Blum LEGRABOX', 35, 38, 10, [63, 101, 148]),
  box('Blum MERIVOBOX'),
  box('GTV Modern Box', 86, 97),
  box('GTV Modern Box Pro'),
  box('Gamet S-BOX', 75, 87),
  box('Hettich AvanTech YOU'),
  box('Hettich ArciTech'),
  box('Hettich InnoTech Atira'),
  box('Grass Nova Pro Scala'),
  box('Grass Vionaro'),
  box('Häfele Matrix Box P'),
  box('Rejs Comfort Box'),
  box('Rejs Slim Box'),
  box('Rejs Ultra Box'),
  box('Samet Alphabox'),
]

/** Podpowiedzi nazw okuć. Pole jest wolne, można wpisać też każdy inny produkt i jego numer. */
export const HARDWARE_MODELS: Record<HardwareKey, string[]> = {
  hinge: ['Blum CLIP top BLUMOTION', 'Blum CLIP top', 'Hettich Sensys', 'Hettich Intermat', 'Grass Tiomos', 'Salice Silentia+', 'Häfele Metalla', 'GTV Prestige', 'Titus T-type', 'FGV', 'Samet', 'Rejs', 'Amix', 'DTC'],
  slide: ['GTV kulkowe', 'Hettich kulkowe', 'Häfele kulkowe', 'Accuride', 'Amix kulkowe', 'Rejs kulkowe'],
  handle: ['Gamet', 'Nomet', 'GTV', 'Siro', 'Häfele', 'Viefe', 'Furnipart', 'Schwinn', 'Bosetti Marella', 'Hettich', 'Amix'],
  leg: ['GTV', 'Häfele', 'Camar', 'Hettich', 'Rejs', 'Amix'],
  hanger: ['Camar', 'Häfele', 'Hettich', 'GTV', 'Amix'],
  shelfPin: ['Häfele', 'Hettich', 'GTV', 'Titus', 'Amix'],
  confirmat: ['Häfele', 'GTV', 'Hettich', 'Amix'],
  dowel: ['Häfele', 'GTV'],
  rail: ['GTV', 'Häfele', 'Hettich', 'Peka', 'Rejs', 'Sevroll'],
  lift: ['Blum AVENTOS HF top', 'Blum AVENTOS HK top', 'Blum AVENTOS HK-XS', 'Häfele Free flap', 'Häfele Free fold', 'GTV podnośnik gazowy', 'Hettich Lift'],
  pullout: ['Peka cargo', 'Rejs cargo', 'Kesseböhmer cargo', 'Vauth-Sagel cargo', 'GTV cargo', 'Nomet cargo'],
}

export const EDGE_MODELS = ['EGGER ABS', 'REHAU RAUKANTEX', 'Döllken', 'MKT', 'Ostermann', 'Hranipex', 'Kronospan', 'Swiss Krono']

/** Osprzęt, którego liczby program nie wyliczy z szafek: dodaje się go do projektu ręcznie. */
export const ACCESSORY_MODELS = [
  ...['AVENTOS HF top', 'AVENTOS HK top', 'AVENTOS HK-XS', 'SERVO-DRIVE'].map((name) => `Blum ${name}`),
  ...['Free flap', 'Free fold', 'oświetlenie LED Loox'].map((name) => `Häfele ${name}`),
  ...['cargo', 'kosz narożny LeMans', 'organizer do szuflady'].map((name) => `Kesseböhmer ${name}`),
  ...['cargo', 'kosz narożny', 'ociekarka'].flatMap((name) => ['Rejs', 'Peka'].map((producer) => `${producer} ${name}`)),
  ...['ociekarka', 'oświetlenie LED', 'podnośnik gazowy', 'gniazdo blatowe'].map((name) => `GTV ${name}`),
  'Vauth-Sagel cargo', 'Hettich drzwi przesuwne', 'Sevroll drzwi przesuwne', 'Laguna drzwi przesuwne', 'Blanco sortownik na odpady', 'Franke sortownik na odpady', 'Hailo sortownik na odpady',
]

/** Nazwa okucia na listach: „Uchwyt: Gamet”. Szuflady z gotowym systemem nazywają się tak jak system. */
export function hardwareModel(catalog: Pick<Catalog, 'models' | 'drawer'>, key: HardwareKey): string {
  if (key === 'slide' && catalog.drawer.kind === 'box') return catalog.drawer.name
  return catalog.models[key]?.trim() ?? ''
}
