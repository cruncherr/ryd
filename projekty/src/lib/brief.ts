import { z } from 'zod'

/** Założenia kuchni: to, co podaje klient albo co AI wyczytało z opisu. Z nich program sam układa szafki. */

const mm = (min: number, max: number) => z.number().int().min(min).max(max)

export const LAYOUTS = [
  { value: 'prosta', label: 'Prosta', hint: 'jedna ściana' },
  { value: 'L-lewa', label: 'L w lewo', hint: 'róg po lewej' },
  { value: 'L-prawa', label: 'L w prawo', hint: 'róg po prawej' },
  { value: 'U', label: 'W kształcie U', hint: 'trzy ściany' },
  { value: 'dwurzedowa', label: 'Dwurzędowa', hint: 'dwie ściany naprzeciw' },
] as const
export type Layout = (typeof LAYOUTS)[number]['value']

/** Z czego składa się ciąg szafek, od lewej do prawej, gdy stoi się przodem do ściany. */
export const MODULES = {
  lodowka: 'Lodówka',
  piekarnik: 'Słupek z piekarnikiem',
  spizarnia: 'Słupek spiżarniany',
  zmywarka: 'Zmywarka',
  zlew: 'Zlew',
  plyta: 'Płyta',
  szuflady: 'Szuflady',
  drzwi: 'Szafka z drzwiami',
  cargo: 'Cargo',
  kosz: 'Kosz na odpady',
  otwarta: 'Szafka otwarta',
  mikrofala: 'Szafka z mikrofalówką',
} as const
export type Module = keyof typeof MODULES

const item = z.object({ kind: z.enum(Object.keys(MODULES) as [Module, ...Module[]]), width: mm(100, 1200).nullable() })
export type Item = z.infer<typeof item>
const row = z.array(item).max(20).nullable()

const pick = z.string().max(80).nullable()

export const briefSchema = z.object({
  layout: z.enum(['prosta', 'L-lewa', 'L-prawa', 'U', 'dwurzedowa']).describe('Układ. L-lewa: drugi ciąg stoi na lewej ścianie, L-prawa: na prawej.'),
  lengthA: mm(1200, 9000).describe('Długość głównego ciągu od ściany do ściany, razem z narożnikami.'),
  lengthLeft: mm(1000, 9000).describe('Długość ciągu na lewej ścianie, liczona od rogu. Dotyczy L-lewa i U.'),
  lengthRight: mm(1000, 9000).describe('Długość ciągu na prawej ścianie, liczona od rogu. Dotyczy L-prawa i U.'),
  lengthBack: mm(900, 9000).describe('Długość drugiego ciągu naprzeciw. Dotyczy układu dwurzędowego.'),
  roomDepth: mm(1800, 12000).nullable().describe('Wymiar pomieszczenia od głównej ściany do przeciwległej, jeśli podany.'),
  island: mm(800, 4000).nullable().describe('Długość wyspy, null = bez wyspy.'),
  islandWith: z.enum(['szuflady', 'plyta', 'zlew']).describe('Co jest w wyspie.'),
  height: mm(1900, 3000).describe('Całkowita wysokość mebli od podłogi do góry najwyższych szafek.'),
  worktop: mm(860, 1000).describe('Wysokość blatu od podłogi.'),
  uppers: z.enum(['drzwi', 'klapy', 'otwarte', 'brak']).describe('Szafki górne.'),
  upperSides: z.boolean().describe('Czy szafki górne mają być też na bocznych ścianach i na drugim ciągu.'),
  lower: z.enum(['szuflady', 'drzwi', 'mieszane']).describe('Czego ma być najwięcej na dole.'),
  fridge: z.enum(['zabudowa', 'wolnostojaca', 'brak']),
  oven: z.enum(['pod-plyta', 'slupek', 'brak']),
  microwave: z.boolean(),
  dishwasher: z.union([z.literal(0), z.literal(450), z.literal(600)]).describe('Szerokość zmywarki, 0 = brak.'),
  sink: mm(450, 900).describe('Szerokość szafki pod zlew.'),
  hob: mm(600, 900).describe('Szerokość szafki pod płytę.'),
  hood: z.boolean().describe('Okap w szafce nad płytą.'),
  cargo: z.boolean().describe('Wąskie cargo przy płycie.'),
  pantry: z.boolean().describe('Dodatkowy wysoki słupek na zapasy.'),
  talls: z.enum(['auto', 'lewa', 'prawa']).describe('Po której stronie mają stać lodówka i słupki.'),
  window: z.object({ wall: z.enum(['A', 'lewa', 'prawa']), from: mm(0, 9000), width: mm(300, 5000), sill: mm(0, 2000), height: mm(300, 2500) }).nullable().describe('Okno na ścianie z meblami. from: na ścianie A od jej lewego końca, na bocznych od rogu.'),
  front: pick.describe('id płyty na fronty dolne i słupki, null = domyślna.'),
  frontUpper: pick.describe('id płyty na fronty górne, null = takie jak dolne.'),
  body: pick.describe('id płyty na korpusy, null = domyślna.'),
  top: pick.describe('id blatu, null = domyślny.'),
  handles: z.boolean().describe('false = fronty bez uchwytów.'),
  rows: z.object({ A: row, left: row, right: row, back: row }).nullable().describe('Kolejność szafek narzucona przez klienta, bez narożników. Domyślnie null: program układa sam.'),
  text: z.string().max(2000),
})
export type Brief = z.infer<typeof briefSchema>

export const defaultBrief = (): Brief => ({
  layout: 'prosta', lengthA: 3600, lengthLeft: 2400, lengthRight: 2400, lengthBack: 2400, roomDepth: null, island: null, islandWith: 'szuflady',
  height: 2220, worktop: 900, uppers: 'drzwi', upperSides: true, lower: 'mieszane', fridge: 'zabudowa', oven: 'pod-plyta', microwave: false, dishwasher: 600, sink: 800, hob: 600, hood: true, cargo: false, pantry: false,
  talls: 'auto', window: null, front: null, frontUpper: null, body: null, top: null, handles: true, rows: null, text: '',
})

/** Przyjmuje tylko te zmiany, które są poprawne; resztę zostawia bez zmian i wymienia w `skipped`. */
export function mergeBrief(brief: Brief, change: unknown): { brief: Brief; skipped: string[] } {
  const next: Record<string, unknown> = { ...brief }
  const skipped: string[] = []
  for (const [key, value] of Object.entries(change && typeof change === 'object' ? change : {})) {
    const field = briefSchema.shape[key as keyof Brief] as z.ZodType | undefined
    if (!field || key === 'text' || value === undefined) continue
    const parsed = field.safeParse(value)
    if (parsed.success) next[key] = parsed.data
    else skipped.push(key)
  }
  return { brief: next as Brief, skipped }
}

type Rule = [RegExp, Partial<Brief> | ((found: RegExpMatchArray, brief: Brief) => Partial<Brief>)]
const size = (value: string, unit: string | undefined): number => {
  const number = Number(value.replace(',', '.'))
  return Math.round(unit === 'mm' || (!unit && number >= 1000) ? number : unit === 'm' || (!unit && number < 20) ? number * 1000 : number * 10)
}
/** Od najogólniejszych do najdokładniejszych: późniejsza reguła poprawia wcześniejszą. */
const RULES: Rule[] = [
  [/kształcie litery u|\bu-kształt|kuchnia u\b|kształcie u\b/, { layout: 'U' }],
  [/narożn|kształcie litery l|kształcie l\b/, (_, { layout }) => (layout === 'prosta' ? { layout: 'L-prawa' } : {})],
  [/dwurzędow|dwa rzędy|dwa ciągi/, { layout: 'dwurzedowa' }],
  [/szuflad/, { lower: 'szuflady' }],
  [/bez szuflad|same drzwi/, { lower: 'drzwi' }],
  [/klap|podnoszon/, { uppers: 'klapy' }],
  [/(półki otwarte|otwarte półki) (na górze|u góry|zamiast)/, { uppers: 'otwarte' }],
  [/bez (szafek )?górnych|bez górnych szafek/, { uppers: 'brak' }],
  [/lodówk\S* wolnosto|wolnosto\S* lodówk/, { fridge: 'wolnostojaca' }],
  [/lodówk\S* (do zabud|w zabud|zabudow)|zabudowan\S* lodówk/, { fridge: 'zabudowa' }],
  [/bez lodówki/, { fridge: 'brak' }],
  [/piekarnik\S* (w|na) (słup|wysok)|piekarnik na wysokości/, { oven: 'slupek' }],
  [/piekarnik\S* pod (płyt|blat)/, { oven: 'pod-plyta' }],
  [/bez piekarnika/, { oven: 'brak' }],
  [/mikrofal/, { microwave: true }],
  [/bez mikrofal/, { microwave: false }],
  [/zmywark\S* (45|450|wąsk)|wąsk\S* zmywark/, { dishwasher: 450 }],
  [/bez zmywarki/, { dishwasher: 0 }],
  [/spiżar|wysok\S* słupek na/, { pantry: true }],
  [/cargo/, { cargo: true }],
  [/bez okapu/, { hood: false }],
  [/bez uchwyt|bezuchwyt/, { handles: false }],
  [/wysp/, (_, { island }) => ({ island: island ?? 1800 })],
  [/wysp\S* (?:o długości )?(\d+(?:[.,]\d+)?) ?(mm|cm|m)?\b/, ([, value, unit]) => ({ island: size(value!, unit) })],
  [/bez wyspy/, { island: null }],
  [/(?:blat\S* na wysokości|wysokość blatu)\D{0,6}(\d+(?:[.,]\d+)?) ?(mm|cm|m)?\b/, ([, value, unit]) => ({ worktop: size(value!, unit) })],
]
/** Prosty odczyt opisu bez AI: rozpoznaje najczęstsze życzenia po słowach. */
export function readWords(brief: Brief, text: string): Brief {
  const words = text.toLowerCase().replace(/\s+/g, ' ')
  let next = brief
  for (const [pattern, change] of RULES) {
    const found = words.match(pattern)
    if (found) next = mergeBrief(next, typeof change === 'function' ? change(found, next) : change).brief
  }
  return next
}
