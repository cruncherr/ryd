import { TOPTEXTIL_FABRICS } from './toptextil'

/**
 * Dane startowe sklepu. Wszystko, co tu jest, to PUNKT WYJŚCIA przygotowany na podstawie
 * zdjęć: nazwy, ceny i opisy są przykładowe i w panelu są oznaczone jako „do sprawdzenia”.
 * Sklep nie pozwoli włączyć sprzedaży, dopóki właściciel ich nie zweryfikuje.
 */

export type SeedImage = {
  /** Nazwa pliku w katalogu seed/media (bez rozszerzenia). */
  file: string
  alt: string
}

export type SeedProduct = {
  title: string
  slug: string
  shortDescription: string
  price: number
  leadTime: string
  sortOrder: number
  variant: {
    name: string
    fabric?: string
    swatchColor: string
    images: SeedImage[]
  }
  functionViews: Array<{ label: string; caption: string; file: string }>
  features: Array<{ title: string; text: string }>
  /** Opis w Markdownie (akapity oddzielone pustą linią). */
  description: string
  specs: Array<{ label: string; value: string }>
  care: string
}

const CARE =
  'Odkurzaj tkaninę miękką końcówką odkurzacza.\nŚwieże plamy osuszaj czystą, lekko wilgotną ściereczką — bez pocierania.\nNie używaj wybielaczy ani silnych detergentów.'

export const PRODUCTS: SeedProduct[] = [
  {
    title: 'Sofa rozkładana Bergen',
    slug: 'sofa-rozkladana-bergen',
    shortDescription:
      'Pikowana sofa z regulowanymi zagłówkami i wysuwaną funkcją spania. Miękka w dotyku, stabilna w siedzeniu.',
    price: 4290,
    leadTime: 'Realizacja zamówienia: 3–5 tygodni',
    sortOrder: 10,
    variant: {
      name: 'Grafitowy',
      swatchColor: '#54585C',
      images: [
        { file: 'bergen-01', alt: 'Sofa Bergen w kolorze grafitowym, widok pod kątem z prawej strony, zagłówki podniesione' },
        { file: 'bergen-03', alt: 'Sofa Bergen w kolorze grafitowym, widok pod kątem z lewej strony, zagłówki podniesione' },
        { file: 'bergen-02', alt: 'Sofa Bergen w kolorze grafitowym, widok z przodu, zagłówki opuszczone' },
        { file: 'bergen-04', alt: 'Sofa Bergen w kolorze grafitowym, widok z przodu, zagłówki podniesione' },
        { file: 'bergen-05', alt: 'Sofa Bergen z jednym podniesionym zagłówkiem, widok z lewej strony' },
        { file: 'bergen-06', alt: 'Sofa Bergen z jednym podniesionym zagłówkiem, widok z prawej strony' },
        { file: 'bergen-07', alt: 'Sofa Bergen z wysuniętą dolną częścią funkcji spania' },
        { file: 'bergen-08', alt: 'Sofa Bergen rozłożona do spania, widok z przodu' },
      ],
    },
    functionViews: [
      { label: 'Sofa', caption: 'Zagłówki opuszczone — niska, spokojna linia oparcia.', file: 'bergen-02' },
      { label: 'Zagłówki', caption: 'Podnosisz je, gdy chcesz wygodnie oprzeć głowę.', file: 'bergen-04' },
      { label: 'Wysuwanie', caption: 'Dolna część wyjeżdża do przodu na kółkach.', file: 'bergen-07' },
      { label: 'Łóżko', caption: 'Materac podnosisz za uchwyt do wysokości siedziska.', file: 'bergen-08' },
    ],
    features: [
      {
        title: 'Regulowane zagłówki',
        text: 'Podnosisz je, gdy chcesz oprzeć głowę, i opuszczasz, gdy sofa ma wyglądać lżej.',
      },
      {
        title: 'Wysuwana funkcja spania',
        text: 'Dolna część wyjeżdża na kółkach, a materac podnosisz jednym ruchem za uchwyt.',
      },
      {
        title: 'Pikowane siedzisko i oparcie',
        text: 'Podział na miękkie pola, które równo podpierają ciało.',
      },
    ],
    description: `Bergen to sofa do codziennego wypoczynku: głębokie, pikowane siedzisko, wysokie oparcie i zagłówki, które podnosisz wtedy, gdy chcesz oprzeć głowę.

Kiedy potrzebujesz dodatkowego miejsca do spania, wysuwasz dolną część i jednym ruchem podnosisz materac za uchwyt. Po złożeniu sofa wygląda tak, jakby funkcji spania w ogóle nie miała.`,
    specs: [
      { label: 'Funkcja spania', value: 'tak, wysuwana' },
      { label: 'Zagłówki', value: 'regulowane' },
      { label: 'Kolor nóżek', value: 'czarny' },
    ],
    care: CARE,
  },
  {
    title: 'Sofa rozkładana Lund',
    slug: 'sofa-rozkladana-lund',
    shortDescription:
      'Sofa z luźnymi poduchami, funkcją spania i pojemnikiem na pościel. Welurowa tkanina i smukłe czarne nóżki.',
    price: 3690,
    leadTime: 'Realizacja zamówienia: 3–5 tygodni',
    sortOrder: 20,
    variant: {
      name: 'Granatowy',
      fabric: 'Welur',
      swatchColor: '#123A70',
      images: [
        { file: 'lund-01', alt: 'Sofa Lund w kolorze granatowym, widok pod kątem z prawej strony' },
        { file: 'lund-02', alt: 'Sofa Lund w kolorze granatowym, widok pod kątem z lewej strony' },
        { file: 'lund-03', alt: 'Sofa Lund w kolorze granatowym, widok z lewej strony, widoczny bok z przeszyciami' },
        { file: 'lund-04', alt: 'Sofa Lund bez poduch oparcia' },
        { file: 'lund-05', alt: 'Sofa Lund z wysuniętym siedziskiem' },
        { file: 'lund-06', alt: 'Sofa Lund rozłożona do spania' },
        { file: 'lund-07', alt: 'Sofa Lund rozłożona do spania, widok z góry' },
        { file: 'lund-08', alt: 'Sofa Lund z otwartym pojemnikiem na pościel' },
      ],
    },
    functionViews: [
      { label: 'Sofa', caption: 'Dwie duże poduchy oparcia układasz tak, jak Ci wygodnie.', file: 'lund-02' },
      { label: 'Bez poduch', caption: 'Zdejmujesz poduchy — oparcie jest gotowe do rozłożenia.', file: 'lund-04' },
      { label: 'Wysuwanie', caption: 'Siedzisko wysuwa się do przodu.', file: 'lund-05' },
      { label: 'Łóżko', caption: 'Oparcie kładzie się na płasko i tworzy równą powierzchnię spania.', file: 'lund-06' },
    ],
    features: [
      {
        title: 'Funkcja spania',
        text: 'Siedzisko wysuwa się do przodu, a oparcie kładzie na płasko.',
      },
      {
        title: 'Pojemnik na pościel',
        text: 'Kołdrę i poduszki chowasz pod siedziskiem.',
      },
      {
        title: 'Luźne poduchy oparcia',
        text: 'Dwie duże poduchy, które układasz tak, jak Ci wygodnie.',
      },
      {
        title: 'Dopracowane detale',
        text: 'Wypustki na froncie i przeszycia na bokach.',
      },
    ],
    description: `Lund łączy lekką formę z wygodą dużych, miękkich poduch oparcia. Wywinięte boki z przeszyciami i wypustki na froncie dodają jej charakteru, a smukłe czarne nóżki unoszą bryłę nad podłogą.

Na co dzień sofa, w razie potrzeby łóżko: siedzisko wysuwa się do przodu, a oparcie kładzie na płasko, tworząc równą powierzchnię do spania. Pod siedziskiem jest pojemnik na pościel.`,
    specs: [
      { label: 'Funkcja spania', value: 'tak' },
      { label: 'Pojemnik na pościel', value: 'tak' },
      { label: 'Kolor nóżek', value: 'czarny' },
    ],
    care: CARE,
  },
  {
    title: 'Sofa rozkładana Visby',
    slug: 'sofa-rozkladana-visby',
    shortDescription:
      'Sofa z pikowanym oparciem, funkcją spania i pojemnikiem na pościel. Prosta bryła na jasnych nóżkach.',
    price: 3290,
    leadTime: 'Realizacja zamówienia: 3–5 tygodni',
    sortOrder: 30,
    variant: {
      name: 'Granatowy',
      fabric: 'Welur',
      swatchColor: '#1D4A78',
      images: [
        { file: 'visby-01', alt: 'Sofa Visby w kolorze granatowym, widok pod kątem z prawej strony' },
        { file: 'visby-02', alt: 'Sofa Visby w kolorze granatowym, widok pod kątem z lewej strony' },
        { file: 'visby-03', alt: 'Sofa Visby rozłożona do spania, widok z prawej strony' },
        { file: 'visby-04', alt: 'Sofa Visby rozłożona do spania, widok z lewej strony' },
        { file: 'visby-05', alt: 'Sofa Visby rozłożona do spania, widok z góry' },
        { file: 'visby-06', alt: 'Sofa Visby z otwartym pojemnikiem na pościel' },
      ],
    },
    functionViews: [
      { label: 'Sofa', caption: 'Oparcie pikowane guzikami i szerokie boki z wypustką.', file: 'visby-01' },
      { label: 'Łóżko', caption: 'Siedzisko wysuwa się do przodu, oparcie kładzie się na płasko.', file: 'visby-03' },
      { label: 'Pojemnik', caption: 'Pościel chowasz pod siedziskiem.', file: 'visby-06' },
    ],
    features: [
      {
        title: 'Funkcja spania',
        text: 'Rozkładasz ją w chwilę: siedzisko do przodu, oparcie na płasko.',
      },
      {
        title: 'Pojemnik na pościel',
        text: 'Kołdrę i poduszki chowasz pod siedziskiem.',
      },
      {
        title: 'Pikowane oparcie',
        text: 'Poduchy oparcia przeszyte i zapięte guzikami.',
      },
    ],
    description: `Visby to prosta, ponadczasowa bryła: szerokie boki z wypustką, oparcie pikowane guzikami i jasne nóżki, które ocieplają granatowy welur.

Rozkładanie zajmuje chwilę — siedzisko wysuwa się do przodu, a oparcie kładzie na płasko. Pościel schowasz w pojemniku pod siedziskiem.`,
    specs: [
      { label: 'Funkcja spania', value: 'tak' },
      { label: 'Pojemnik na pościel', value: 'tak' },
      { label: 'Kolor nóżek', value: 'jasne drewno' },
    ],
    care: CARE,
  },
  {
    title: 'Narożnik rozkładany Oslo',
    slug: 'naroznik-rozkladany-oslo',
    shortDescription:
      'Narożnik z szezlongiem, funkcją spania i dwoma pojemnikami na pościel. Miękkie poduchy oparcia i smukłe czarne nóżki.',
    price: 4890,
    leadTime: 'Realizacja zamówienia: 3–5 tygodni',
    sortOrder: 40,
    variant: {
      name: 'Grafitowy',
      fabric: 'Welur',
      swatchColor: '#33394A',
      images: [
        { file: 'oslo-01', alt: 'Narożnik Oslo w kolorze grafitowym z szezlongiem po prawej, widok pod kątem' },
        { file: 'oslo-02', alt: 'Narożnik Oslo w kolorze grafitowym, widok z boku od strony podłokietnika' },
        { file: 'oslo-03', alt: 'Narożnik Oslo z poduchami oparcia, widok z góry' },
        { file: 'oslo-04', alt: 'Narożnik Oslo bez poduch oparcia, widok z góry' },
        { file: 'oslo-05', alt: 'Narożnik Oslo rozłożony do spania, widok z góry' },
        { file: 'oslo-06', alt: 'Narożnik Oslo z otwartymi pojemnikami na pościel pod siedziskiem i w szezlongu' },
        { file: 'oslo-07', alt: 'Zbliżenie siedziska i szezlonga narożnika Oslo z wypustką na krawędziach' },
      ],
    },
    functionViews: [
      { label: 'Narożnik', caption: 'Szezlong po prawej, trzy miękkie poduchy oparcia.', file: 'oslo-01' },
      { label: 'Łóżko', caption: 'Siedzisko wysuwa się i tworzy z szezlongiem duże miejsce do spania.', file: 'oslo-05' },
      { label: 'Pojemniki', caption: 'Pościel chowasz pod siedziskiem, a drobiazgi w szezlongu.', file: 'oslo-06' },
    ],
    features: [
      {
        title: 'Duże miejsce do spania',
        text: 'Po rozłożeniu siedzisko i szezlong tworzą jedną szeroką powierzchnię.',
      },
      {
        title: 'Dwa pojemniki',
        text: 'Jeden pod siedziskiem, drugi w szezlongu — klapa unosi się na podnośnikach.',
      },
      {
        title: 'Miękkie oparcie',
        text: 'Trzy luźne poduchy z wypustką — możesz je ułożyć tak, jak Ci wygodnie.',
      },
    ],
    description: `Oslo to narożnik na co dzień i dla gości: szezlong do wyciągnięcia nóg, trzy miękkie poduchy oparcia i smukłe boki z wypustką. Czarne metalowe nóżki unoszą bryłę, dzięki czemu wygląda lekko.

Na noc siedzisko wysuwa się do przodu i razem z szezlongiem tworzy duże miejsce do spania. Pościel schowasz w pojemniku pod siedziskiem, a koce i poduszki — w szezlongu, którego klapa unosi się na podnośnikach.`,
    specs: [
      { label: 'Funkcja spania', value: 'tak' },
      { label: 'Pojemnik na pościel', value: 'tak, pod siedziskiem i w szezlongu' },
      { label: 'Szezlong', value: 'po prawej stronie (jak na zdjęciach)' },
      { label: 'Kolor nóżek', value: 'czarny metal' },
    ],
    care: CARE,
  },
]

export const CATEGORY = {
  title: 'Sofy',
  slug: 'sofy',
  description:
    'Sofy rozkładane z funkcją spania. Sprężyste wypełnienie, staranne wykonanie i tkaniny przyjemne w dotyku.',
}

export const SHIPPING = [
  {
    name: 'Dostawa kurierska',
    description: 'Dostawa pod wskazany adres na terenie Polski. Kurier kontaktuje się telefonicznie przed dostawą.',
    price: 0,
    deliveryTime: '2–5 dni roboczych od wysyłki',
    allowCod: true,
    sortOrder: 10,
  },
  {
    name: 'Dostawa z wniesieniem',
    description: 'Dostawa pod wskazany adres z wniesieniem mebla do mieszkania.',
    price: 149,
    deliveryTime: '2–7 dni roboczych od wysyłki',
    allowCod: true,
    sortOrder: 20,
  },
]

export const PAGES = [
  {
    title: 'O nas',
    slug: 'o-nas',
    lead: 'VELURO to meble tapicerowane wybierane tak, jak sami chcielibyśmy z nich korzystać.',
    file: 'o-nas.md',
    showCompanyDetails: false,
  },
  {
    title: 'Dostawa i płatności',
    slug: 'dostawa-i-platnosci',
    lead: 'Jak dostarczamy meble i w jaki sposób można zapłacić za zamówienie.',
    file: 'dostawa-i-platnosci.md',
    showCompanyDetails: false,
  },
  {
    title: 'Zwroty i reklamacje',
    slug: 'zwroty-i-reklamacje',
    lead: 'Co zrobić, jeśli chcesz zwrócić mebel albo coś jest z nim nie tak.',
    file: 'zwroty-i-reklamacje.md',
    showCompanyDetails: true,
  },
  {
    title: 'Regulamin sklepu',
    slug: 'regulamin',
    lead: 'Zasady składania zamówień, płatności, dostawy, zwrotów i reklamacji.',
    file: 'regulamin.md',
    showCompanyDetails: true,
  },
  {
    title: 'Polityka prywatności',
    slug: 'polityka-prywatnosci',
    lead: 'Jakie dane zbieramy, po co i jakie masz w związku z tym prawa.',
    file: 'polityka-prywatnosci.md',
    showCompanyDetails: true,
  },
]

export const DETAIL_IMAGES: SeedImage[] = [
  { file: 'detal-wypelnienie', alt: 'Zbliżenie pikowanego siedziska i oparcia sofy' },
  { file: 'detal-wykonanie', alt: 'Zbliżenie pikowanego oparcia i wypustki na boku sofy' },
  { file: 'detal-tkanina', alt: 'Zbliżenie tkaniny na boku sofy' },
]

export const HOMEPAGE = {
  hero: {
    eyebrow: 'Meble tapicerowane',
    title: 'Sofy, na których chce się zostać *dłużej*',
    text: 'Sprężyste wypełnienie, staranne szwy i funkcja spania, która działa bez wysiłku. Meble tapicerowane do codziennego wypoczynku.',
    primaryLabel: 'Zobacz sofy',
    primaryUrl: '/sklep',
    secondaryLabel: 'Poznaj jakość',
    secondaryUrl: '/#jakosc',
    imageFile: 'lund-01',
  },
  usps: [
    { title: 'Funkcja spania', text: 'W każdej sofie z naszej oferty' },
    { title: 'Dostawa w całej Polsce', text: 'Termin ustalamy telefonicznie' },
    { title: '14 dni na zwrot', text: 'Na zasadach opisanych w regulaminie' },
    { title: 'Pomoc w wyborze', text: 'Odpowiemy na pytania o wymiary i tkaniny' },
  ],
  collection: {
    eyebrow: 'Kolekcja',
    title: 'Trzy sofy, każda rozkłada się do spania',
    text: 'Różne charaktery, ta sama dbałość o wygodę i wykonanie.',
  },
  functions: {
    eyebrow: 'Funkcje',
    title: 'Jedna sofa, *kilka* ustawień',
    text: 'Zobacz, jak zmienia się Bergen: od sofy z opuszczonymi zagłówkami po wygodne łóżko.',
    productSlug: 'sofa-rozkladana-bergen',
  },
  quality: {
    eyebrow: 'Jakość',
    title: 'Jakość, którą czuć od *pierwszego dotyku*',
    text: 'Dobry mebel poznaje się po detalach, których na co dzień się nie zauważa.',
    items: [
      {
        title: 'Wypełnienie',
        text: 'Sprężyste siedziska i oparcia: miękkie, kiedy siadasz, i stabilne, kiedy siedzisz dłużej. Wracają do kształtu, gdy wstajesz.',
        imageFile: 'detal-wypelnienie',
      },
      {
        title: 'Wykonanie',
        text: 'Równe szwy, starannie prowadzone wypustki i pikowania. To detale, które decydują o tym, jak mebel wygląda po latach.',
        imageFile: 'detal-wykonanie',
      },
      {
        title: 'Tkanina',
        text: 'Miękkie w dotyku tkaniny o przyjemnej strukturze, dobrane z myślą o codziennym użytkowaniu.',
        imageFile: 'detal-tkanina',
      },
    ],
  },
  story: {
    eyebrow: 'O marce',
    title: 'Meble, z których *sami* chcielibyśmy korzystać',
    text: 'Sofa ma być wygodna na co dzień i od święta. Dlatego stawiamy na staranne wykonanie i wypełnienia dobrej jakości, a nie na krótkotrwały efekt.',
    linkLabel: 'Poznaj nas',
    linkUrl: '/o-nas',
  },
  contact: {
    title: 'Masz pytania przed zakupem?',
    text: 'Pomożemy dobrać sofę do Twojego wnętrza, podamy wymiary i opowiemy o tkaninach.',
  },
}

export const SETTINGS = {
  storeName: 'VELURO',
  tagline: 'Meble tapicerowane',
  headerNav: [
    { label: 'Sofy', url: '/sklep' },
    { label: 'Jakość', url: '/#jakosc' },
    { label: 'O nas', url: '/o-nas' },
    { label: 'Kontakt', url: '/kontakt' },
  ],
  footerNav: [
    { label: 'Dostawa i płatności', url: '/dostawa-i-platnosci' },
    { label: 'Zwroty i reklamacje', url: '/zwroty-i-reklamacje' },
    { label: 'Regulamin sklepu', url: '/regulamin' },
    { label: 'Polityka prywatności', url: '/polityka-prywatnosci' },
  ],
  footerText: 'Meble tapicerowane wykonane starannie, z myślą o codziennym wypoczynku.',
  seo: {
    title: 'VELURO — sofy rozkładane i meble tapicerowane',
    description:
      'Sofy rozkładane z funkcją spania: sprężyste wypełnienie, staranne wykonanie i tkaniny przyjemne w dotyku. Dostawa na terenie całej Polski.',
    imageFile: 'lund-01',
  },
}

/* ---------- Konfigurator (dane przykładowe — do sprawdzenia w panelu) ---------- */

export type SeedFabric = {
  slug: string
  name: string
  type: 'velvet' | 'boucle' | 'chenille' | 'corduroy' | 'weave' | 'leather'
  surchargePercent: number
  description: string
  features: Array<'easy_clean' | 'water_repellent' | 'pet_friendly' | 'durable' | 'soft' | 'fire_retardant' | 'oeko_tex' | 'recycled'>
  composition: string
  martindale: number | null
  weight: string
  supplier: string
  datasheetUrl: string | null
  link: string
  /** Nazwa koloru = numer z katalogu producenta; pliki zdjęć w seed/media/tkaniny (bez rozszerzenia). */
  colors: Array<{ name: string; swatchColor: string; swatchFile: string | null; photoFile: string | null }>
}

/** Biblioteka tkanin: kolekcje partnera Toptextil (src/seed/toptextil.ts). */
export const FABRICS: SeedFabric[] = TOPTEXTIL_FABRICS

/** Przykładowe tkaniny z pierwszej wersji konfiguratora — zastępowane tkaninami Toptextil przy wdrożeniu. */
export const LEGACY_SAMPLE_FABRICS = ['Welur hydrofobowy', 'Szenil', 'Bouclé', 'Sztruks', 'Plecionka']

export type SeedConfigurator = {
  /** Jeden, standardowy wymiar modelu (cm). */
  dimensions: {
    width: number
    depth: number
    height: number
    sleepWidth: number
    sleepLength: number
    bodyDepth?: number
    chaiseWidth?: number
  }
  /** Nazwy tkanin z FABRICS, w kolejności wyświetlania. */
  fabrics: string[]
  sideChoice?: boolean
  defaultSide?: 'left' | 'right'
  /** Tkanina i kolor, w których mebel jest na zdjęciach — wersja standardowa. */
  photo: { fabric: string; color: string }
  /** Kategoria inna niż domyślna (slug). */
  category?: string
}

export const CONFIGURATORS: Record<string, SeedConfigurator> = {
  'sofa-rozkladana-bergen': {
    dimensions: { width: 222, depth: 98, height: 92, sleepWidth: 150, sleepLength: 195 },
    fabrics: ['Greta', 'Rugia', 'Magic Velvet', 'Hygge', 'Baloo'],
    photo: { fabric: 'Greta', color: '884' },
  },
  'sofa-rozkladana-lund': {
    dimensions: { width: 214, depth: 96, height: 88, sleepWidth: 155, sleepLength: 195 },
    fabrics: ['Magic Velvet', 'Rugia', 'Baloo', 'Cord', 'Hygge', 'Greta'],
    photo: { fabric: 'Magic Velvet', color: '2297' },
  },
  'sofa-rozkladana-visby': {
    dimensions: { width: 208, depth: 92, height: 86, sleepWidth: 145, sleepLength: 190 },
    fabrics: ['Magic Velvet', 'Rugia', 'Baloo', 'Cord', 'Hygge', 'Greta'],
    photo: { fabric: 'Magic Velvet', color: '2226' },
  },
  'naroznik-rozkladany-oslo': {
    dimensions: { width: 275, depth: 170, height: 88, sleepWidth: 155, sleepLength: 210, bodyDepth: 95, chaiseWidth: 95 },
    fabrics: ['Hygge', 'Magic Velvet', 'Rugia', 'Baloo', 'Cord', 'Greta'],
    sideChoice: true,
    defaultSide: 'right',
    photo: { fabric: 'Hygge', color: '2554' },
    category: 'narozniki',
  },
  'lozko-tapicerowane-molde-160x200': {
    dimensions: { width: 174, depth: 220, height: 115, sleepWidth: 160, sleepLength: 200 },
    fabrics: ['Magic Velvet', 'Rugia', 'Hygge', 'Cord', 'Baloo', 'Greta'],
    photo: { fabric: 'Magic Velvet', color: '2225' },
    category: 'lozka',
  },
  'lozko-tapicerowane-kiruna-160x200': {
    dimensions: { width: 190, depth: 230, height: 105, sleepWidth: 160, sleepLength: 200 },
    fabrics: ['Baloo', 'Hygge', 'Magic Velvet', 'Rugia', 'Cord', 'Greta'],
    photo: { fabric: 'Baloo', color: '2074' },
    category: 'lozka',
  },
  'lozko-tapicerowane-ribe-140x200': {
    dimensions: { width: 154, depth: 220, height: 110, sleepWidth: 140, sleepLength: 200 },
    fabrics: ['Rugia', 'Magic Velvet', 'Hygge', 'Greta', 'Cord', 'Baloo'],
    photo: { fabric: 'Rugia', color: '218.16' },
    category: 'lozka',
  },
  'lozko-tapicerowane-odense-180x200': {
    dimensions: { width: 196, depth: 221, height: 128, sleepWidth: 180, sleepLength: 200 },
    fabrics: ['Magic Velvet', 'Hygge', 'Rugia', 'Cord', 'Baloo', 'Greta'],
    photo: { fabric: 'Magic Velvet', color: '2263' },
    category: 'lozka',
  },
}

export const CORNER_CATEGORY = {
  title: 'Narożniki',
  slug: 'narozniki',
  description: 'Narożniki rozkładane z szezlongiem i pojemnikami na pościel. Stronę szezlonga i tkaninę wybierasz przy zamówieniu.',
}

export const BED_CATEGORY = {
  title: 'Łóżka tapicerowane',
  slug: 'lozka',
  description: 'Łóżka z miękkim zagłówkiem pod standardowe materace 140, 160 i 180 × 200 cm. Tkaninę wybierasz z próbnika.',
}

/** Nowe sekcje strony głównej i odświeżone teksty — wgrywane, dopóki teksty są oznaczone „do sprawdzenia”. */
export const HOMEPAGE_V2 = {
  hero: {
    eyebrow: 'Sofy i narożniki szyte na zamówienie',
    title: 'Twój wymiar. Twoja tkanina. *Twoja sofa.*',
    text: 'Wybierz model, a potem dopasuj wymiar, tkaninę i nóżki. Cenę widzisz od razu, a mebel szyjemy specjalnie dla Ciebie.',
    primaryLabel: 'Skonfiguruj sofę',
    primaryUrl: '/sklep',
    secondaryLabel: 'Zamów próbki tkanin',
    secondaryUrl: '/tkaniny',
  },
  usps: [
    { title: 'Szyte na zamówienie', text: 'Wymiar, tkanina i nóżki według Twojego wyboru' },
    { title: 'Bezpłatne próbki tkanin', text: 'Zobacz kolor na żywo, zanim zamówisz' },
    { title: 'Funkcja spania', text: 'W każdym modelu: na co dzień sofa, w razie potrzeby łóżko' },
    { title: '14 dni na zwrot', text: 'Na zasadach opisanych w regulaminie' },
  ],
  collection: {
    eyebrow: 'Modele',
    title: 'Wybierz model, *resztę* dopasujesz',
    text: 'Każdy w kilku wymiarach i wielu kolorach tkanin. Cena zmienia się na bieżąco, gdy konfigurujesz.',
  },
  categories: {
    eyebrow: 'Kategorie',
    title: 'Czego szukasz?',
    text: '',
  },
  steps: {
    eyebrow: 'Jak to działa',
    title: 'Twoja sofa w *trzech* krokach',
    text: 'Wszystko wybierasz na stronie, a cenę widzisz od razu — bez wizyty w salonie i bez czekania na wycenę.',
    items: [
      {
        title: 'Wybierz model i wymiar',
        text: 'Każdy model ma kilka szerokości. Rysunek z wymiarami pomoże sprawdzić, czy zmieści się w Twoim salonie.',
      },
      {
        title: 'Dobierz tkaninę i kolor',
        text: 'Welur, szenil, bouclé, sztruks albo plecionka — tkaniny Toptextil. Zamów bezpłatne próbki i zobacz kolor w swoim wnętrzu.',
      },
      {
        title: 'Szyjemy i dostarczamy',
        text: 'Mebel powstaje na Twoje zamówienie. Termin dostawy potwierdzimy telefonicznie.',
      },
    ],
  },
  fabrics: {
    eyebrow: 'Próbnik tkanin',
    title: 'Dotknij, *zanim* wybierzesz',
    text: 'Kolor na ekranie to nie to samo co tkanina pod dłonią. Zaznacz kilka próbek — wyślemy je bezpłatnie.',
  },
}

export const SETTINGS_V2 = {
  announcement: 'Szyjemy na zamówienie · Bezpłatne próbki tkanin · Dostawa w całej Polsce',
  headerNav: [
    { label: 'Sofy', url: '/sklep/sofy' },
    { label: 'Narożniki', url: '/sklep/narozniki' },
    { label: 'Tkaniny', url: '/tkaniny' },
    { label: 'O nas', url: '/o-nas' },
    { label: 'Kontakt', url: '/kontakt' },
  ],
}

/* ---------- Sklep wolumenowy (dane przykładowe — do sprawdzenia w panelu) ---------- */

/**
 * Ceny z krótkiego okresu „edycji limitowanych” (sklep był wtedy w trybie testowym).
 * Produkt przykładowy z taką ceną wraca do cen sklepu wolumenowego przy wdrożeniu.
 */
export const PRESTIGE_PRICES: Record<string, number> = {
  'sofa-rozkladana-bergen': 28900,
  'sofa-rozkladana-lund': 24500,
  'sofa-rozkladana-visby': 21900,
  'naroznik-rozkladany-oslo': 38500,
}

/** Przykładowe promocje z terminem — pokazują, jak działa sekcja „Promocje” i licznik czasu. */
export const SAMPLE_PROMOTIONS: Record<string, { salePrice: number; days: number }> = {
  'sofa-rozkladana-lund': { salePrice: 3290, days: 21 },
  'naroznik-rozkladany-oslo': { salePrice: 4390, days: 14 },
}

/** Wartości z okresu edycji limitowanych — zmieniamy je tylko wtedy, gdy nikt ich nie ruszał. */
export const PRESTIGE_SETTINGS = {
  announcement: 'Kolekcja I · Każdy model w nakładzie do 50 numerowanych egzemplarzy',
  headerNav: [
    { label: 'Kolekcja', url: '/sklep' },
    { label: 'Materiały', url: '/tkaniny' },
    { label: 'Atelier', url: '/o-nas' },
    { label: 'Lista prywatna', url: '/#lista-prywatna' },
    { label: 'Kontakt', url: '/kontakt' },
  ],
  tagline: 'Meble tapicerowane w numerowanych edycjach',
  footerText: 'Meble tapicerowane wydawane w numerowanych edycjach. Każdy egzemplarz ma numer, certyfikat i właściciela.',
  whiteGlove: { name: 'Dostawa z wniesieniem i ustawieniem', price: 0 },
}

export const SETTINGS_V4 = {
  announcement: 'Darmowa dostawa · Płatność przy odbiorze · 14 dni na zwrot',
  headerNav: [
    { label: 'Sofy', url: '/sklep/sofy' },
    { label: 'Narożniki', url: '/sklep/narozniki' },
    { label: 'Promocje', url: '/sklep?filtr=promocje' },
    { label: 'Tkaniny', url: '/tkaniny' },
    { label: 'O nas', url: '/o-nas' },
    { label: 'Kontakt', url: '/kontakt' },
  ],
}

export const HOMEPAGE_V4 = {
  hero: {
    eyebrow: 'Sofy i narożniki z funkcją spania',
    title: 'Wygodne sofy w *dobrych* cenach',
    text: 'Wybierz model, wymiar i tkaninę — cenę widzisz od razu. Dostawa jest darmowa, a za zamówienie możesz zapłacić przy odbiorze.',
    primaryLabel: 'Zobacz promocje',
    primaryUrl: '/sklep?filtr=promocje',
    secondaryLabel: 'Wszystkie sofy',
    secondaryUrl: '/sklep',
  },
  usps: [
    { title: 'Darmowa dostawa', text: 'Na każde zamówienie, w całej Polsce' },
    { title: 'Płatność przy odbiorze', text: 'Albo szybki przelew — jak wolisz' },
    { title: '14 dni na zwrot', text: 'Na zasadach opisanych w regulaminie' },
    { title: 'Bezpłatne próbki tkanin', text: 'Zobacz kolor na żywo, zanim zamówisz' },
  ],
  promotions: {
    eyebrow: 'Promocje',
    title: 'Teraz *taniej*',
    text: 'Obniżki obowiązują do końca odliczania. Przy każdej cenie pokazujemy też najniższą cenę z 30 dni przed obniżką.',
  },
  categories: {
    eyebrow: 'Kategorie',
    title: 'Czego szukasz?',
    text: '',
  },
  collection: {
    eyebrow: 'Polecane',
    title: 'Polecane *modele*',
    text: 'Każdy w kilku wymiarach i wielu kolorach tkanin. Cena zmienia się na bieżąco, gdy konfigurujesz.',
  },
  newsletter: {
    eyebrow: 'Newsletter',
    title: 'Promocje i nowości *prosto* na e-mail',
    text: 'Zapisz się, a damy znać o nowych obniżkach, wyprzedażach i modelach, zanim pojawią się na stronie głównej.',
    note: 'Piszemy rzadko i tylko z konkretami.',
  },
  contact: {
    title: 'Pomożemy wybrać *sofę*',
    text: 'Podpowiemy wymiar i tkaninę, sprawdzimy termin dostawy. Zadzwoń albo napisz — chętnie pomożemy.',
  },
}

/* ---------- Standardowe wymiary i łóżka (dane przykładowe — do sprawdzenia w panelu) ---------- */

/** Numer ostatniej jednorazowej aktualizacji danych startowych (Ustawienia → pole ukryte `seedVersion`). */
/** Numer najnowszej jednorazowej aktualizacji danych startowych (patrz `upgradeSeed`). */
export const SEED_VERSION = 10

/** Wspólne dane techniczne łóżek; zdjęcia to wizualizacje, więc mówimy o tym wprost. */
const BED_SPECS = [
  { label: 'Stelaż pod materac', value: 'w zestawie' },
  { label: 'Materac', value: 'nie wchodzi w skład zestawu' },
  { label: 'Zdjęcia', value: 'wizualizacje modelu' },
]

const bedImages = (file: string, name: string, color: string): SeedImage[] => [
  { file: `${file}-01`, alt: `Łóżko ${name} w kolorze ${color}, widok pod kątem z prawej strony` },
  { file: `${file}-02`, alt: `Łóżko ${name} w kolorze ${color}, widok z przodu` },
  { file: `${file}-03`, alt: `Łóżko ${name} w kolorze ${color}, widok pod kątem z lewej strony` },
  { file: `${file}-04`, alt: `Zbliżenie zagłówka łóżka ${name}` },
]

export const BEDS: SeedProduct[] = [
  {
    title: 'Łóżko tapicerowane Molde 160×200',
    slug: 'lozko-tapicerowane-molde-160x200',
    shortDescription: 'Zagłówek z pionowymi przeszyciami i proste, smukłe boki. Do materaca 160 × 200 cm.',
    price: 2290,
    leadTime: 'Realizacja zamówienia: 3–5 tygodni',
    sortOrder: 50,
    variant: { name: 'Butelkowa zieleń', swatchColor: '#0A4A3C', images: bedImages('molde', 'Molde', 'butelkowej zieleni') },
    functionViews: [],
    features: [
      { title: 'Pionowe przeszycia', text: 'Równe, wypukłe pasy dodają wnętrzu wysokości i są miękkie pod plecami.' },
      { title: 'Smukłe boki', text: 'Rama jest tylko o kilka centymetrów szersza od materaca, więc łóżko zmieści się w mniejszej sypialni.' },
      { title: 'Standardowy materac', text: 'Pasuje do każdego materaca 160 × 200 cm.' },
    ],
    description: `Molde ma prostą ramę i zagłówek przeszyty w pionowe pasy. Wygląda elegancko w welurze, ale dobrze wypada też w spokojnych, jasnych tkaninach.

Wysoki, miękki zagłówek to wygodne oparcie, gdy czytasz albo pijesz kawę w łóżku.`,
    specs: [{ label: 'Pojemnik na pościel', value: 'nie' }, { label: 'Nóżki', value: 'niskie, czarne' }, ...BED_SPECS],
    care: CARE,
  },
  {
    title: 'Łóżko tapicerowane Kiruna 160×200',
    slug: 'lozko-tapicerowane-kiruna-160x200',
    shortDescription: 'Zaokrąglony zagłówek i miękka, obła rama w kremowym bouclé. Do materaca 160 × 200 cm.',
    price: 2590,
    leadTime: 'Realizacja zamówienia: 3–5 tygodni',
    sortOrder: 60,
    variant: { name: 'Kremowy', swatchColor: '#E6D9C6', images: bedImages('kiruna', 'Kiruna', 'kremowym') },
    functionViews: [],
    features: [
      { title: 'Obłe kształty', text: 'Zaokrąglone narożniki i grubo wyściełana rama — bez ostrych krawędzi.' },
      { title: 'Tkanina bouclé', text: 'Pętelkowa faktura jest ciepła w dotyku i ociepla całą sypialnię.' },
      { title: 'Drewniane nóżki', text: 'Lekko unoszą ramę, dzięki czemu łatwiej odkurzyć pod łóżkiem.' },
    ],
    description: `Kiruna to łóżko o łagodnych liniach: szeroki, zaokrąglony zagłówek i gruba, miękka rama. W kremowym bouclé pasuje do jasnych, spokojnych sypialni.

Grubo wyściełane boki są przyjemne w dotyku i nie mają ostrych krawędzi, o które można się uderzyć w nocy.`,
    specs: [{ label: 'Pojemnik na pościel', value: 'nie' }, { label: 'Nóżki', value: 'drewniane, okrągłe' }, ...BED_SPECS],
    care: CARE,
  },
  {
    title: 'Łóżko tapicerowane Ribe 140×200 z pojemnikiem',
    slug: 'lozko-tapicerowane-ribe-140x200',
    shortDescription: 'Zagłówek z dużych, miękkich kwadratów i pojemnik na pościel pod materacem. Do materaca 140 × 200 cm.',
    price: 2190,
    leadTime: 'Realizacja zamówienia: 3–5 tygodni',
    sortOrder: 70,
    variant: {
      name: 'Beżowoszary',
      swatchColor: '#B9AFA3',
      images: [...bedImages('ribe', 'Ribe', 'beżowoszarym'), { file: 'ribe-05', alt: 'Łóżko Ribe z podniesionym stelażem i otwartym pojemnikiem na pościel' }],
    },
    functionViews: [
      { label: 'Łóżko', caption: 'Zwarta bryła, która zmieści się także w mniejszej sypialni.', file: 'ribe-01' },
      { label: 'Pojemnik', caption: 'Stelaż z materacem podnosi się na siłownikach, a pod spodem jest miejsce na pościel i koce.', file: 'ribe-05' },
    ],
    features: [
      { title: 'Pojemnik na pościel', text: 'Całe miejsce pod materacem to schowek na kołdry, koce i poduszki.' },
      { title: 'Łatwe otwieranie', text: 'Siłowniki pomagają unieść stelaż razem z materacem i utrzymują go w górze.' },
      { title: 'Do mniejszych sypialni', text: 'Łóżko ma 154 cm szerokości i zastępuje dodatkową komodę.' },
    ],
    description: `Ribe łączy łóżko ze schowkiem. Pod materacem 140 × 200 cm jest duży pojemnik na pościel, do którego sięgasz, unosząc stelaż na siłownikach.

Zagłówek z dużych, miękko wypełnionych kwadratów to wygodne oparcie, gdy czytasz albo oglądasz film.`,
    specs: [{ label: 'Pojemnik na pościel', value: 'tak, na całej powierzchni łóżka' }, { label: 'Otwieranie', value: 'od strony nóg, na siłownikach' }, ...BED_SPECS],
    care: CARE,
  },
  {
    title: 'Łóżko tapicerowane Odense 180×200',
    slug: 'lozko-tapicerowane-odense-180x200',
    shortDescription: 'Wysoki, pikowany guzikami zagłówek z bocznymi skrzydłami. Do materaca 180 × 200 cm.',
    price: 2890,
    leadTime: 'Realizacja zamówienia: 3–5 tygodni',
    sortOrder: 80,
    variant: { name: 'Zgaszony róż', swatchColor: '#A9756A', images: bedImages('odense', 'Odense', 'zgaszonego różu') },
    functionViews: [],
    features: [
      { title: 'Zagłówek ze skrzydłami', text: 'Boczne „uszy” osłaniają poduszki i sprawiają, że łóżko jest bardziej przytulne.' },
      { title: 'Pikowanie guzikami', text: 'Guziki układają tkaninę w miękkie fałdy na całej wysokości zagłówka.' },
      { title: 'Dużo miejsca', text: 'Materac 180 × 200 cm to wygoda dla dwojga.' },
    ],
    description: `Odense to największe łóżko w naszej ofercie. Wysoki zagłówek z guzikami i bocznymi skrzydłami jest ozdobą sypialni i wygodnym oparciem.

Krawędzie ramy podkreśla cienka wypustka z tej samej tkaniny.`,
    specs: [{ label: 'Pojemnik na pościel', value: 'nie' }, { label: 'Nóżki', value: 'niskie, czarne' }, ...BED_SPECS],
    care: CARE,
  },
]

export const SETTINGS_V5 = {
  announcement: 'Darmowa dostawa · Płatność przy odbiorze · Bezpłatne próbki tkanin',
  headerNav: [
    { label: 'Sofy', url: '/sklep/sofy' },
    { label: 'Narożniki', url: '/sklep/narozniki' },
    { label: 'Łóżka', url: '/sklep/lozka' },
    { label: 'Promocje', url: '/sklep?filtr=promocje' },
    { label: 'Tkaniny', url: '/tkaniny' },
    { label: 'O nas', url: '/o-nas' },
    { label: 'Kontakt', url: '/kontakt' },
  ],
  seo: {
    title: 'VELURO — sofy, narożniki i łóżka tapicerowane',
    description:
      'Sofy i narożniki z funkcją spania oraz łóżka tapicerowane w dobrych cenach. Wybierz tkaninę z próbnika, zamów bezpłatne próbki. Darmowa dostawa w całej Polsce.',
  },
}

export const HOMEPAGE_V5 = {
  hero: {
    eyebrow: 'Sofy, narożniki i łóżka tapicerowane',
    title: 'Wygodne meble w *dobrej* cenie',
    text: 'Wybierz model i tkaninę — cenę widzisz od razu. Dostawa jest darmowa, a za zamówienie możesz zapłacić przy odbiorze.',
    primaryLabel: 'Zobacz promocje',
    primaryUrl: '/sklep?filtr=promocje',
    secondaryLabel: 'Zobacz łóżka',
    secondaryUrl: '/sklep/lozka',
  },
  usps: [
    { title: 'Darmowa dostawa', text: 'Na każde zamówienie, w całej Polsce' },
    { title: 'Płatność przy odbiorze', text: 'Albo szybki przelew — jak wolisz' },
    { title: 'Bezpłatne próbki tkanin', text: 'Zobacz kolor na żywo, zanim zamówisz' },
    { title: '14 dni na zwrot', text: 'Dla mebli w kolorach ze zdjęć' },
  ],
  collection: {
    eyebrow: 'Polecane',
    title: 'Polecane *modele*',
    text: 'Standardowe wymiary i duży wybór kolorów. Cenę w wybranej tkaninie widzisz od razu.',
  },
  steps: {
    eyebrow: 'Jak to działa',
    title: 'Twój mebel w *trzech* krokach',
    text: 'Wszystko wybierasz na stronie, a cenę widzisz od razu — bez wizyty w salonie i bez czekania na wycenę.',
    items: [
      { title: 'Wybierz model', text: 'Każdy ma jeden, standardowy wymiar. Rysunek pomoże sprawdzić, czy mebel zmieści się w Twoim wnętrzu.' },
      {
        title: 'Dobierz tkaninę i kolor',
        text: 'Weź kolor ze zdjęć albo wybierz inny z próbnika Toptextil. Bezpłatne próbki pokażą, jak wygląda u Ciebie.',
      },
      { title: 'Szyjemy i dostarczamy', text: 'Mebel powstaje po złożeniu zamówienia. Termin dostawy potwierdzimy telefonicznie.' },
    ],
  },
  contact: {
    title: 'Pomożemy wybrać *mebel*',
    text: 'Podpowiemy tkaninę, sprawdzimy wymiary i termin dostawy. Zadzwoń albo napisz — chętnie pomożemy.',
  },
}

/** Skróty (sha256) treści stron wgranych przez poprzednie wersje — taką stronę wolno podmienić, bo nikt jej nie zmieniał. */
export const SHIPPED_PAGES: Record<string, string[]> = {
  regulamin: [
    'f7099cf273a3b0549220e23159cd039886e9533e742b45f0fd04dc38c84e95ef',
    '9eeed7eb9cfc93bd7fd0273e15ee21ddc3b7208e9e5ebc9cea221f67aaed0740',
    '3fd3e6a72b8620001d4bd26430c219634e98f4572655a5312386e0425d2ee91f',
  ],
  'zwroty-i-reklamacje': [
    '327a1d725d1272411fc871328d6bc804bac46d4773a90a0fb397dca3d7c3a5fb',
    '45869794be5353d186d84a695daabd497cef54c2066a96492898010c6f055bc6',
    '20482006acc7b4f6abfdea3ba81235216123b495760d4d660b6a3c058e6d74df',
  ],
  'dostawa-i-platnosci': [
    '32f7fa3477fffcfe36acc82640031b89aa4b6d9e78ed4fd2b3b75050d05cc7cf',
    '1c0c2fc63237269f77566f2a40a66908d4d3cfccd4680ebe69976bfdc6898057',
    'c2181dc3e7b28aa5e95f4e7d3bcbd04efb133cd4d79be9e1d0eb1e2fe7ffe5ec',
  ],
  'o-nas': ['8a302673a869466b0d37b4b0b0981e27ee5dafb2a23722ef2fdfef8a8ebce70e'],
  'polityka-prywatnosci': [
    '05da86836798e3fa38db709ea6d7187417d4bb7cb0da956c0be5ea3088e0a9d1',
    '167b5b87087b5389c3ef1940abbef34dcc994f64f319c71847e15e4aa9608d14',
  ],
}
