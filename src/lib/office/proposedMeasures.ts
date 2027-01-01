/**
 * Wymiary mebli, których nikt jeszcze nie zmierzył: z dokumentów szefa, z podobnych mebli albo ze zdjęć.
 * W sklepie mają „ok.”, a klient czyta, że dokładne potwierdzimy przed realizacją. Gdy szef zmierzy mebel
 * i zapisze wymiary na /praca/wymiary, „ok.” znika. `basis` mówi szefowi, skąd jest liczba.
 */
export type ProposedMeasures = { width: number; depth: number; height: number; seatHeight?: number; sleepWidth?: number; sleepLength?: number; basis: string }

/** Szerokość, głębokość (w łóżku: długość), wysokość, a potem spanie: szerokość i długość. */
type Size = [width: number, depth: number, height: number, sleepWidth?: number, sleepLength?: number]

const GROUPS: Array<{ basis: string; seatHeight?: number; sizes: Record<string, Size> }> = [
  {
    basis: 'Szerokość, wysokość i spanie są z Twojego dokumentu. Głębokość 95 cm to propozycja, taka jak w Twoich innych sofach.',
    sizes: {
      'sofa-bianca': [230, 95, 90, 195, 145],
      'sofa-perla': [240, 95, 90, 200, 145],
      'sofa-solara': [240, 95, 90, 200, 145],
      'sofa-smeralda': [220, 95, 90, 200, 145],
      'sofa-cubo': [240, 95, 80, 200, 145],
      'sofa-foresta': [219, 95, 90, 190, 145],
      'sofa-miele': [250, 95, 90, 190, 150],
    },
  },
  {
    basis: 'Szerokość, wysokość i szerokość spania są z Twojego dokumentu. Głębokość i długość spania to propozycja.',
    sizes: { 'sofa-marina': [230, 95, 90, 190, 145], 'sofa-verde': [220, 95, 90, 190, 145], 'sofa-pineta': [230, 95, 90, 190, 145] },
  },
  { basis: 'Szerokość i wysokość są z Twojego dokumentu. Głębokość to propozycja.', sizes: { 'sofa-nordica': [240, 95, 90] } },
  {
    basis: 'Twój dokument podaje dla Altezzy II dwa rozmiary: 260 × 190 i 280 × 220 cm. Zostaw ten, który produkujesz.',
    sizes: { 'naroznik-altezza-2': [280, 220, 80], 'naroznik-riviera': [280, 220, 80], 'naroznik-plasa': [260, 190, 80, 190, 130], 'naroznik-riviera-mini': [260, 190, 80, 190, 130] },
  },
  { basis: 'Propozycja na podstawie Malagi Mini z Twojego dokumentu.', sizes: { 'naroznik-malaga-lounge': [260, 200, 80, 190, 125] } },
  {
    basis: 'Propozycja na podstawie Twoich narożników Malaga, Marco i Delfi.',
    sizes: {
      'naroznik-lunaro': [260, 190, 90],
      'naroznik-basalto': [260, 190, 90],
      'naroznik-notte': [260, 190, 90],
      'naroznik-oceano': [260, 190, 90],
      'naroznik-celeste': [260, 190, 90, 190, 125],
      'naroznik-lavagna': [260, 190, 90, 190, 125],
      'naroznik-carbone': [260, 190, 90],
      'naroznik-prugna': [280, 200, 90],
      'naroznik-loft': [280, 200, 85],
      'naroznik-bosco': [260, 190, 90, 190, 125],
      'naroznik-terracotta': [260, 190, 90, 190, 125],
      'naroznik-panna': [280, 200, 90],
      'naroznik-cappuccino': [260, 190, 90, 190, 125],
      'naroznik-alba': [260, 190, 90, 190, 125],
      'naroznik-brezza': [260, 190, 90, 190, 125],
      'naroznik-avorio': [260, 190, 90, 190, 130],
      'naroznik-ombra': [270, 200, 90, 190, 130],
    },
  },
  {
    basis: 'Propozycja na podstawie Twoich narożników z leżanką: Skandi, Altezza Mini i Kongo.',
    sizes: {
      'naroznik-crema': [260, 170, 85],
      'naroznik-corallo': [260, 170, 80],
      'naroznik-zaffiro': [260, 170, 90],
      'naroznik-contrasto': [240, 160, 90, 200, 140],
      'naroznik-farfalla': [260, 170, 90, 200, 140],
      'naroznik-classico': [240, 160, 90, 200, 140],
      'naroznik-piccolo': [240, 160, 90],
      'naroznik-mattino': [260, 160, 85, 200, 140],
      'naroznik-costa': [240, 160, 90, 200, 140],
      'naroznik-salvia': [240, 160, 90, 200, 140],
      'naroznik-soffice': [260, 170, 85, 200, 140],
      'naroznik-tempesta': [260, 170, 90, 200, 140],
    },
  },
  {
    basis: 'Propozycja na podstawie Altezzy XL z Twojego dokumentu (320 × 200 cm).',
    sizes: {
      'naroznik-monza-xl': [320, 200, 90],
      'naroznik-bergamo-xl': [320, 200, 90, 190, 130],
      'naroznik-modulo-soft': [300, 180, 80],
      'naroznik-ambra': [300, 180, 80],
      'naroznik-grafite': [320, 200, 80],
      'naroznik-largo': [320, 170, 80],
      'naroznik-terra': [300, 180, 80],
      'naroznik-morbida': [300, 170, 80],
      'naroznik-fiorella-u': [330, 200, 90],
      'naroznik-panna-u': [340, 200, 90],
      'naroznik-delfi-u': [340, 200, 90],
      'naroznik-imperia-u': [340, 200, 90],
    },
  },
  {
    basis: 'Propozycja: typowa wersalka na polskim rynku.',
    sizes: { 'wersalka-azzurra': [200, 95, 90, 190, 120], 'wersalka-vaniglia': [210, 95, 95, 190, 120], 'wersalka-oliva': [200, 90, 90, 190, 120], 'wersalka-rosa': [200, 90, 90, 190, 120], 'tapczan-rosalia': [205, 100, 85, 200, 90] },
  },
  { basis: 'Propozycja na podstawie Twoich szerokich sof 250 × 95 cm.', sizes: { 'sofa-sabbia': [250, 95, 90] } },
  {
    basis: 'Propozycja na podstawie łóżka Luna 160 × 200 z Twojego dokumentu.',
    sizes: Object.fromEntries(['savona', 'ravenna', 'quadro', 'cremona', 'duetto', 'como', 'lugano', 'verona', 'bari', 'pisa', 'padwa', 'trento', 'toskania', 'lecce', 'novara'].map((name) => [`lozko-${name}`, [175, 215, 110, 160, 200] satisfies Size])),
  },
  {
    basis: 'Propozycja dla materaca 160 × 200 cm, z miejscem na szeroką ramę.',
    sizes: { 'lozko-genova': [185, 220, 125, 160, 200], 'lozko-capri': [190, 225, 110, 160, 200], 'lozko-amalfi': [195, 225, 100, 160, 200], 'lozko-ancona': [195, 225, 100, 160, 200] },
  },
  { basis: 'Propozycja dla materaca 120 × 200 cm.', sizes: { 'lozko-livorno': [135, 215, 90, 120, 200] } },
  {
    basis: 'Propozycja na podstawie fotela uszaka Crown z Twojego dokumentu.',
    sizes: { 'fotel-contessa': [80, 95, 100], 'fotel-uszak-prato': [80, 95, 100], 'fotel-comodo': [80, 95, 105], 'fotel-varsovia': [65, 75, 80], 'fotel-vaniglia': [95, 90, 95], 'fotel-cielo': [105, 95, 90], 'fotel-alba': [105, 95, 95] },
  },
  {
    basis: 'Propozycja: typowy rozmiar takiego mebla.',
    sizes: {
      'krzeslo-trapani': [48, 58, 90],
      'krzeslo-conca': [56, 58, 82],
      'krzeslo-regina': [48, 60, 100],
      'krzeslo-mezza': [48, 52, 80],
      'lawka-telaio': [120, 40, 48],
      'lawka-genova': [160, 45, 50],
      'pufa-modena': [80, 60, 45],
    },
  },
  {
    basis: 'Szacunek ze zdjęć. Producent nie podaje wymiarów na swojej stronie: zapytaj o nie w Moskała Meble.',
    seatHeight: 48,
    sizes: {
      'krzeslo-ovale': [52, 54, 78],
      'krzeslo-arco': [49, 56, 82],
      'krzeslo-rondo': [56, 56, 76],
      'krzeslo-stella': [50, 55, 80],
      'krzeslo-siena': [50, 56, 78],
      'krzeslo-parma': [58, 56, 78],
      'krzeslo-torre': [60, 56, 74],
      'krzeslo-ansa': [58, 58, 79],
      'krzeslo-terni': [58, 58, 78],
      'krzeslo-giro': [57, 56, 80],
      'krzeslo-volta': [49, 58, 84],
      'krzeslo-lago': [58, 60, 84],
      'krzeslo-luce': [49, 58, 84],
      'krzeslo-ondina': [49, 57, 84],
      'krzeslo-piega': [62, 60, 82],
      'krzeslo-nuvola': [58, 60, 84],
    },
  },
]

const PROPOSED = new Map(
  GROUPS.flatMap(({ basis, seatHeight, sizes }) => Object.entries(sizes).map(([slug, [width, depth, height, sleepWidth, sleepLength]]): [string, ProposedMeasures] => [slug, { width, depth, height, seatHeight, sleepWidth, sleepLength, basis }])),
)

export const proposedMeasures = (slug: string): ProposedMeasures | undefined => PROPOSED.get(slug)
export const proposedSlugs = (): string[] => [...PROPOSED.keys()]
