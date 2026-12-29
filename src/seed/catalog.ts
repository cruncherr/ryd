/**
 * Pełna oferta sklepu (dane startowe, wersja 6): kategorie, pomieszczenia i produkty do całego domu.
 * To propozycja do sprawdzenia: wszystkie produkty są oznaczone „Dane przykładowe”, a zdjęcia to wizualizacje modeli.
 */
import type { Room } from '@/lib/constants'

import type { SeedProduct } from './data'

export type SeedCategory = { title: string; slug: string; description: string; sortOrder: number; rooms: Room[] }

export const CATALOG_CATEGORIES: SeedCategory[] = [
  {
    title: 'Sofy',
    slug: 'sofy',
    description: 'Sofy rozkładane z funkcją spania i stałe, do codziennego wypoczynku. Tkaninę wybierasz z próbnika.',
    sortOrder: 10,
    rooms: ['salon'],
  },
  {
    title: 'Narożniki',
    slug: 'narozniki',
    description: 'Narożniki rozkładane z pojemnikami na pościel i stałe, o niskiej, modułowej linii. Stronę i tkaninę wybierasz przy zamówieniu.',
    sortOrder: 20,
    rooms: ['salon'],
  },
  {
    title: 'Fotele',
    slug: 'fotele',
    description: 'Uszak do czytania, okrągły fotel z bouclé albo prosta kostka ze sztruksu — każdy w tkaninie, którą wybierzesz.',
    sortOrder: 25,
    rooms: ['salon', 'sypialnia'],
  },
  {
    title: 'Łóżka tapicerowane',
    slug: 'lozka',
    description: 'Łóżka z miękkim zagłówkiem pod standardowe materace 140, 160 i 180 × 200 cm. Tkaninę wybierasz z próbnika.',
    sortOrder: 30,
    rooms: ['sypialnia'],
  },
  {
    title: 'Materace',
    slug: 'materace',
    description: 'Materace w rozmiarach naszych łóżek: 140, 160 i 180 × 200 cm.',
    sortOrder: 35,
    rooms: ['sypialnia'],
  },
  {
    title: 'Krzesła i hokery',
    slug: 'krzesla',
    description: 'Tapicerowane krzesła do jadalni i hokery do wyspy kuchennej. Wygodne także po długiej kolacji.',
    sortOrder: 40,
    rooms: ['jadalnia'],
  },
  {
    title: 'Stoliki i stoły',
    slug: 'stoliki-i-stoly',
    description: 'Dębowe stoliki kawowe, stolik pomocniczy i stół dla sześciu osób — dobrane do naszych mebli tapicerowanych.',
    sortOrder: 50,
    rooms: ['salon', 'jadalnia'],
  },
  {
    title: 'Pufy i podnóżki',
    slug: 'pufy',
    description: 'Dodatkowe miejsce do siedzenia, podnóżek do fotela albo schowek na koce — w tej samej tkaninie co sofa.',
    sortOrder: 60,
    rooms: ['salon', 'sypialnia', 'przedpokoj'],
  },
  {
    title: 'Ławki',
    slug: 'lawki',
    description: 'Ławki do przedpokoju i w nogach łóżka. Z półką na buty, z pojemnikiem albo na lekkim, metalowym stelażu.',
    sortOrder: 70,
    rooms: ['sypialnia', 'przedpokoj'],
  },
  {
    title: 'Panele ścienne',
    slug: 'panele-scienne',
    description: 'Miękkie panele, które osłaniają ścianę przy ławce lub łóżku i ocieplają wnętrze.',
    sortOrder: 80,
    rooms: ['sypialnia', 'przedpokoj'],
  },
  {
    title: 'Poduszki dekoracyjne',
    slug: 'poduszki',
    description: 'Poduszki szyte z tych samych tkanin co nasze meble — najprostszy sposób, żeby połączyć kolory w całość.',
    sortOrder: 90,
    rooms: ['salon', 'sypialnia'],
  },
]

export const ALL_FABRICS = ['Magic Velvet', 'Rugia', 'Hygge', 'Cord', 'Baloo', 'Greta']
/** Wszystkie tkaniny, zaczynając od tej ze zdjęć. */
const startingWith = (name: string) => [name, ...ALL_FABRICS.filter((item) => item !== name)]

type Shot = 'skos' | 'lewo' | 'przod' | 'tyl' | 'detal' | 'gora' | 'otwarte'

const SHOT_ALT: Record<Shot, string> = {
  skos: 'widok pod kątem',
  lewo: 'widok pod kątem z drugiej strony',
  przod: 'widok z przodu',
  tyl: 'widok z tyłu',
  detal: 'zbliżenie',
  gora: 'widok z góry',
  otwarte: 'z otwartym pojemnikiem',
}

export const CARE_FABRIC =
  'Odkurzaj tkaninę miękką końcówką odkurzacza.\nŚwieże plamy osuszaj czystą, lekko wilgotną ściereczką — bez pocierania.\nNie używaj wybielaczy ani silnych detergentów.'
const CARE_WOOD =
  'Przecieraj blat miękką, lekko wilgotną ściereczką i od razu wycieraj do sucha.\nPod gorące naczynia podkładaj podstawki.\nNie stawiaj mebla tuż przy grzejniku.'
const CARE_MATTRESS =
  'Używaj ochraniacza — łatwiej utrzymać materac w czystości.\nCo kilka miesięcy obróć materac o 180 stopni.\nWietrz materac przy każdej zmianie pościeli.'

const VISUALS = { label: 'Zdjęcia', value: 'wizualizacje modelu' }

export type CatalogProduct = {
  slug: string
  category: string
  product: Omit<SeedProduct, 'slug'>
  dimensions: {
    width: number
    depth: number
    height: number
    seatHeight?: number
    seatDepth?: number
    sleepWidth?: number
    sleepLength?: number
    bodyDepth?: number
    chaiseWidth?: number
  }
  fabrics: string[]
  photo?: { fabric: string; color: string }
  sideChoice?: 'left' | 'right'
  featured?: boolean
  matches: string[]
}

type Input = {
  slug: string
  category: string
  title: string
  short: string
  price: number
  lead: string
  order: number
  /** Nazwa plików ze zdjęciami i ujęcia w kolejności: falun-01, falun-02… */
  images: string
  shots: Shot[]
  /** Tkanina ze zdjęć: nazwa kolekcji, numer koloru, próbka i słowny opis koloru do opisów zdjęć. */
  photo?: { fabric: string; color: string; hex: string; words: string }
  /** Dla produktów bez wyboru tkaniny: nazwa i próbka wykończenia. */
  finish?: { name: string; hex: string }
  fabrics?: string[]
  size: CatalogProduct['dimensions']
  features: Array<[title: string, text: string]>
  description: string
  specs: Array<[label: string, value: string]>
  care?: string
  side?: 'left' | 'right'
  featured?: boolean
  matches: string[]
}

function item(input: Input): CatalogProduct {
  const { photo, finish } = input
  const words = photo ? `, ${photo.words}` : ''
  return {
    slug: input.slug,
    category: input.category,
    product: {
      title: input.title,
      shortDescription: input.short,
      price: input.price,
      leadTime: `Realizacja zamówienia: ${input.lead}`,
      sortOrder: input.order,
      variant: {
        name: photo?.color ?? finish?.name ?? 'Standard',
        fabric: photo?.fabric,
        swatchColor: photo?.hex ?? finish?.hex ?? '#C8A77A',
        images: input.shots.map((shot, index) => ({
          file: `${input.images}-0${index + 1}`,
          alt: `${input.title}${words}, ${SHOT_ALT[shot]}`,
        })),
      },
      functionViews: input.shots.includes('otwarte')
        ? [
            { label: 'Zamknięta', caption: 'Miękkie siedzisko, na którym wygodnie usiądziesz.', file: `${input.images}-01` },
            { label: 'Otwarta', caption: 'Pod siedziskiem jest miejsce na koce, buty albo zabawki.', file: `${input.images}-0${input.shots.indexOf('otwarte') + 1}` },
          ]
        : [],
      features: input.features.map(([title, text]) => ({ title, text })),
      description: input.description,
      specs: [...input.specs.map(([label, value]) => ({ label, value })), VISUALS],
      care: input.care ?? CARE_FABRIC,
    },
    dimensions: input.size,
    fabrics: input.fabrics ?? (photo ? startingWith(photo.fabric) : []),
    photo: photo ? { fabric: photo.fabric, color: photo.color } : undefined,
    sideChoice: input.side,
    featured: input.featured,
    matches: input.matches,
  }
}

const GREEN = { fabric: 'Magic Velvet', color: '2225', hex: '#07453A', words: 'butelkowa zieleń' }
const ROSE = { fabric: 'Magic Velvet', color: '2263', hex: '#AA7569', words: 'zgaszony róż' }
const HONEY = { fabric: 'Magic Velvet', color: '2214', hex: '#BA844B', words: 'miodowy' }
const CREAM_VELVET = { fabric: 'Magic Velvet', color: '2246', hex: '#DFD5C8', words: 'kremowy' }
const BOUCLE = { fabric: 'Baloo', color: '2074', hex: '#E1D3C5', words: 'kremowe bouclé' }
const GREIGE = { fabric: 'Rugia', color: '218.16', hex: '#B4AEA2', words: 'szarobeżowy' }
const GREY = { fabric: 'Rugia', color: '218.17', hex: '#A9A9A7', words: 'jasnoszary' }
const OLIVE_CORD = { fabric: 'Cord', color: '205.20', hex: '#424928', words: 'oliwkowy sztruks' }
const CAMEL_CORD = { fabric: 'Cord', color: '205.17', hex: '#BB9F88', words: 'beżowy sztruks' }
const SAND_CORD = { fabric: 'Cord', color: '205.16', hex: '#CAB5A2', words: 'piaskowy sztruks' }
const LINEN = { fabric: 'Hygge', color: '2535', hex: '#DED0C5', words: 'kremowy' }
const SAGE = { fabric: 'Hygge', color: '2557', hex: '#7B7E63', words: 'szałwiowy' }
const BEIGE = { fabric: 'Hygge', color: '2532', hex: '#BDAA99', words: 'ciepły beż' }

const OAK = { name: 'Dąb naturalny', hex: '#C8A77A' }

export const CATALOG: CatalogProduct[] = [
  // --- Sofy i narożniki bez funkcji spania --------------------------------------
  item({
    slug: 'sofa-dwuosobowa-arendal',
    category: 'sofy',
    title: 'Sofa dwuosobowa Arendal',
    short: 'Zaokrąglona sofa z miękkiego bouclé. Niewielka, więc zmieści się też w mniejszym salonie.',
    price: 2490,
    lead: '3–5 tygodni',
    order: 32,
    images: 'arendal',
    shots: ['skos', 'przod', 'lewo'],
    photo: BOUCLE,
    size: { width: 190, depth: 92, height: 76, seatHeight: 42 },
    features: [
      ['Zaokrąglona linia', 'Oparcie płynnie przechodzi w boki, bez kantów i ostrych narożników.'],
      ['190 cm szerokości', 'Dwie osoby siedzą swobodnie, a pokój nie wydaje się zastawiony.'],
      ['Ładna z każdej strony', 'Tył jest wykończony tą samą tkaniną, więc sofa może stać na środku pokoju.'],
    ],
    description: `Arendal to sofa do rozmów i popołudniowej kawy. Niskie, obłe oparcie otula plecy, a miękkie poduchy siedziska dają swobodę: możesz usiąść prosto albo podwinąć nogi.

To model bez funkcji spania. Jeśli potrzebujesz łóżka dla gości, zobacz nasze sofy rozkładane.`,
    specs: [['Funkcja spania', 'nie'], ['Poduszka ozdobna', 'jedna, w zestawie'], ['Nóżki', 'niskie, czarne']],
    matches: ['fotel-aarhus', 'stoliki-kawowe-ask', 'pufa-tromso', 'poduszki-dekoracyjne-hygge'],
  }),
  item({
    slug: 'sofa-trzyosobowa-halden',
    category: 'sofy',
    title: 'Sofa trzyosobowa Halden',
    short: 'Klasyczna sofa z luźnymi poduchami na dębowych nóżkach. Głęboka i wygodna dla całej rodziny.',
    price: 2790,
    lead: '3–5 tygodni',
    order: 34,
    images: 'halden',
    shots: ['skos', 'przod', 'lewo'],
    photo: BEIGE,
    size: { width: 226, depth: 94, height: 85, seatHeight: 44 },
    features: [
      ['Miejsce dla trzech osób', '226 cm szerokości i głębokie siedzisko, na którym można się wyciągnąć.'],
      ['Luźne poduchy', 'Poduchy oparcia poprawisz jednym ruchem i ułożysz tak, jak lubisz.'],
      ['Dębowe nóżki', 'Podnoszą sofę nad podłogę — łatwo pod nią odkurzyć.'],
    ],
    description: `Halden ma spokojny, ponadczasowy kształt, który pasuje do większości wnętrz. Wąskie boki nie zabierają miejsca do siedzenia, a jasne nóżki dodają sofie lekkości.

To model bez funkcji spania. Jeśli potrzebujesz łóżka dla gości, zobacz nasze sofy rozkładane.`,
    specs: [['Funkcja spania', 'nie'], ['Poduchy oparcia', 'luźne'], ['Poduszki ozdobne', 'dwie, w zestawie'], ['Nóżki', 'dębowe']],
    matches: ['stoliki-kawowe-ask', 'fotel-malmo', 'pufa-voss', 'poduszki-dekoracyjne-hygge'],
  }),
  item({
    slug: 'naroznik-stavanger',
    category: 'narozniki',
    title: 'Narożnik Stavanger',
    short: 'Narożnik z długim szezlongiem do wyciągnięcia nóg. Wysokie poduchy wygodnie podpierają plecy.',
    price: 3990,
    lead: '4–6 tygodni',
    order: 42,
    images: 'stavanger',
    shots: ['skos', 'przod', 'detal'],
    photo: GREY,
    size: { width: 270, depth: 172, height: 87, seatHeight: 44, bodyDepth: 95, chaiseWidth: 98 },
    side: 'left',
    features: [
      ['Szezlong z lewej lub prawej', 'Stronę wybierasz przy zamówieniu, tak żeby pasowała do Twojego salonu.'],
      ['Wysokie oparcie', 'Miękkie poduchy podpierają całe plecy podczas długiego seansu.'],
      ['Osobne poduchy', 'Każde miejsce ma własną poduchę, a dwie ozdobne poduszki są w zestawie.'],
    ],
    description: `Stavanger to narożnik dla domowników, którzy lubią siedzieć razem, a każdy po swojemu. Na szezlongu wyciągniesz nogi, a obok zostaje miejsce dla dwóch osób.

To model bez funkcji spania. Narożnik z łóżkiem dla gości znajdziesz w tej samej kategorii.`,
    specs: [['Funkcja spania', 'nie'], ['Szezlong', 'lewy lub prawy'], ['Poduszki ozdobne', 'dwie, w zestawie'], ['Nóżki', 'czarne, metalowe']],
    matches: ['stoliki-kawowe-ask', 'pufa-z-pojemnikiem-bodo', 'fotel-aarhus', 'poduszki-dekoracyjne-hygge'],
  }),
  item({
    slug: 'naroznik-modulowy-kalmar',
    category: 'narozniki',
    title: 'Narożnik modułowy Kalmar',
    short: 'Niski, głęboki narożnik ze sztruksu o swobodnej, modułowej linii. Do leżenia, nie tylko do siedzenia.',
    price: 4790,
    lead: '4–6 tygodni',
    order: 44,
    images: 'kalmar',
    shots: ['skos', 'przod', 'gora'],
    photo: SAND_CORD,
    size: { width: 282, depth: 188, height: 78, seatHeight: 42, bodyDepth: 94, chaiseWidth: 94 },
    side: 'right',
    features: [
      ['Głębokie siedziska', 'Każde ma ponad 90 cm — zmieścisz się z podwiniętymi nogami i kocem.'],
      ['Niska linia', 'Narożnik nie zasłania okna i nie przytłacza pokoju.'],
      ['Miękki sztruks', 'Wyraźny prążek ładnie odbija światło i jest przyjemny w dotyku.'],
    ],
    description: `Kalmar zaprasza, żeby się położyć. Ma niskie oparcia, bardzo głębokie siedziska i miękkie krawędzie, a dodatkowe poduszki są w zestawie.

Najlepiej wygląda w większym salonie, także ustawiony na środku pokoju. To model bez funkcji spania.`,
    specs: [['Funkcja spania', 'nie'], ['Część narożna', 'z lewej lub z prawej strony'], ['Poduszki ozdobne', 'dwie, w zestawie']],
    matches: ['pufa-voss', 'stoliki-kawowe-ask', 'fotel-malmo', 'poduszki-dekoracyjne-cord'],
  }),

  // --- Fotele -------------------------------------------------------------------
  item({
    slug: 'fotel-uszak-falun',
    category: 'fotele',
    title: 'Fotel uszak Falun',
    short: 'Wysoki fotel z „uszami” i pikowanym oparciem. Stworzony do czytania i wieczornego odpoczynku.',
    price: 1290,
    lead: '3–4 tygodnie',
    order: 100,
    images: 'falun',
    shots: ['skos', 'przod', 'detal'],
    photo: GREEN,
    featured: true,
    size: { width: 82, depth: 79, height: 108, seatHeight: 45 },
    features: [
      ['Oparcie na całe plecy', '108 cm wysokości: możesz oprzeć także głowę.'],
      ['Boczne „uszy”', 'Osłaniają od przeciągów i dają przytulny kąt do czytania.'],
      ['Podnóżek do pary', 'Falun ma dopasowany podnóżek w tej samej tkaninie.'],
    ],
    description: `Falun to klasyczny uszak w lżejszej wersji: ma smukłe, dębowe nóżki i oparcie pikowane guzikami. Zajmuje niewiele miejsca, więc zmieści się przy oknie albo w rogu sypialni.

Dodaj podnóżek Falun, a powstanie wygodny kącik do odpoczynku.`,
    specs: [['Nóżki', 'dębowe'], ['Oparcie', 'pikowane guzikami']],
    matches: ['podnozek-falun', 'stolik-pomocniczy-ask', 'poduszki-dekoracyjne-magic-velvet', 'lozko-tapicerowane-molde-160x200'],
  }),
  item({
    slug: 'fotel-aarhus',
    category: 'fotele',
    title: 'Fotel Aarhus',
    short: 'Okrągły fotel z bouclé, który otula plecy i boki. Miękki akcent w salonie i sypialni.',
    price: 1190,
    lead: '3–4 tygodnie',
    order: 102,
    images: 'aarhus',
    shots: ['skos', 'przod', 'tyl'],
    photo: BOUCLE,
    featured: true,
    size: { width: 86, depth: 79, height: 75, seatHeight: 43 },
    features: [
      ['Otulające oparcie', 'Jedna, łagodna linia prowadzi od lewego do prawego boku.'],
      ['Ładny z każdej strony', 'Tył jest wykończony tak samo starannie jak przód.'],
      ['Miękkie bouclé', 'Tkanina o pętelkowym splocie jest ciepła i przyjemna w dotyku.'],
    ],
    description: `Aarhus nie ma ani jednego ostrego kąta. Zaokrąglone oparcie obejmuje siedzisko, a niski, czarny cokół sprawia, że fotel wydaje się lekko unosić.

W parze z pufą Tromso tworzy miękki zestaw do salonu.`,
    specs: [['Podstawa', 'niski, czarny cokół']],
    matches: ['pufa-tromso', 'stolik-pomocniczy-ask', 'sofa-dwuosobowa-arendal', 'panele-scienne-kwadratowe'],
  }),
  item({
    slug: 'fotel-malmo',
    category: 'fotele',
    title: 'Fotel Malmo',
    short: 'Prosty, głęboki fotel ze sztruksu na dębowych nóżkach. Pasuje do sof o prostych bokach.',
    price: 990,
    lead: '3–4 tygodnie',
    order: 104,
    images: 'malmo',
    shots: ['skos', 'przod', 'detal'],
    photo: OLIVE_CORD,
    size: { width: 81, depth: 79, height: 83, seatHeight: 44 },
    features: [
      ['Szerokie podłokietniki', 'Odłożysz na nich książkę albo pilota.'],
      ['Miękka poducha siedziska', 'Sprężysta, a po wstaniu łatwo ją wyrównać dłonią.'],
      ['Dębowe nóżki', 'Jasne drewno ociepla prostą formę.'],
    ],
    description: `Malmo to fotel bez zbędnych ozdób: równe boki, wygodna poducha i materiał, którego chce się dotknąć. Dobrze wygląda sam, a jeszcze lepiej w parze po obu stronach stolika.`,
    specs: [['Nóżki', 'dębowe']],
    matches: ['stolik-pomocniczy-ask', 'pufa-voss', 'poduszki-dekoracyjne-cord', 'sofa-trzyosobowa-halden'],
  }),
  item({
    slug: 'fotel-narvik',
    category: 'fotele',
    title: 'Fotel Narvik',
    short: 'Fotel z pionowymi przeszyciami na okrągłej podstawie. Elegancki akcent do salonu, sypialni i garderoby.',
    price: 1390,
    lead: '3–4 tygodnie',
    order: 106,
    images: 'narvik',
    shots: ['skos', 'przod', 'tyl'],
    photo: ROSE,
    size: { width: 86, depth: 78, height: 88, seatHeight: 45 },
    features: [
      ['Pionowe przeszycia', 'Miękkie kanały układają się w regularny rysunek i podkreślają połysk weluru.'],
      ['Okrągła podstawa', 'Czarna, stabilna i wygodna przy odkurzaniu.'],
      ['Wysokość w sam raz', 'Oparcie kończy się pod łopatkami, więc łatwo się obrócić i wstać.'],
    ],
    description: `Narvik wygląda jak fotel z hotelowego lobby. Kanałowe oparcie obejmuje siedzisko półkolem, a welur zmienia odcień razem ze światłem.

Pasuje do łóżka Odense: na zdjęciach oba meble są w tej samej tkaninie.`,
    specs: [['Podstawa', 'okrągła, czarna'], ['Oparcie', 'przeszycia pionowe']],
    matches: ['stolik-pomocniczy-ask', 'poduszki-dekoracyjne-magic-velvet', 'lozko-tapicerowane-odense-180x200', 'pufa-tromso'],
  }),

  // --- Materace -----------------------------------------------------------------
  ...([140, 160, 180] as const).map((width, index) =>
    item({
      slug: `materac-fjord-${width}x200`,
      category: 'materace',
      title: `Materac Fjord ${width} × 200 cm`,
      short: `Pikowany materac o wysokości 22 cm. Pasuje do łóżek na materac ${width} × 200 cm.`,
      price: [990, 1090, 1190][index] ?? 1090,
      lead: '1–2 tygodnie',
      order: 90 + index * 2,
      images: `fjord-${width}`,
      shots: ['skos', 'detal'],
      finish: { name: 'Biały', hex: '#F3F1EC' },
      size: { width, depth: 200, height: 22, sleepWidth: width, sleepLength: 200 },
      features: [
        ['Dopasowany rozmiar', `Mieści się w ramie ${width === 140 ? 'łóżka Ribe' : width === 160 ? 'łóżek Molde i Kiruna' : 'łóżka Odense'} bez szczelin.`],
        ['Pikowany pokrowiec', 'Miękki w dotyku, z szarym pasem na bokach.'],
      ],
      description: `Fjord dobraliśmy do naszych łóżek, więc nie trzeba szukać materaca osobno. Pikowany pokrowiec jest miękki, a wysokość 22 cm ułatwia siadanie i wstawanie.`,
      specs: [['Wysokość', '22 cm'], ['Rozmiar', `${width} × 200 cm`], ['Pokrowiec', 'pikowany']],
      care: CARE_MATTRESS,
      matches:
        width === 140
          ? ['lozko-tapicerowane-ribe-140x200', 'lawka-z-pojemnikiem-ribe', 'poduszki-dekoracyjne-hygge']
          : width === 160
            ? ['lozko-tapicerowane-molde-160x200', 'lozko-tapicerowane-kiruna-160x200', 'lawka-tapicerowana-molde']
            : ['lozko-tapicerowane-odense-180x200', 'fotel-narvik', 'lawka-tapicerowana-molde'],
    }),
  ),

  // --- Krzesła i hokery -----------------------------------------------------------
  item({
    slug: 'krzeslo-tapicerowane-viborg',
    category: 'krzesla',
    title: 'Krzesło tapicerowane Viborg',
    short: 'Krzesło z otulającym oparciem na czarnych, metalowych nogach. Wygodne także po długiej kolacji.',
    price: 449,
    lead: '3–4 tygodnie',
    order: 140,
    images: 'viborg',
    shots: ['skos', 'przod', 'tyl'],
    photo: HONEY,
    featured: true,
    size: { width: 63, depth: 58, height: 86, seatHeight: 48 },
    features: [
      ['Otulające oparcie', 'Miękko obejmuje plecy i zastępuje podłokietniki.'],
      ['Metalowe nogi', 'Smukłe, czarne i stabilne.'],
      ['Hoker do pary', 'Ten sam kształt znajdziesz w wyższej wersji do wyspy kuchennej.'],
    ],
    description: `Viborg to krzesło, z którego goście nie wstają zaraz po deserze. Grube siedzisko i zaokrąglone oparcie są miękkie, a wąskie nogi nie zabierają miejsca pod stołem.

Cena dotyczy jednej sztuki.`,
    specs: [['Nogi', 'metalowe, czarne'], ['Cena', 'za 1 sztukę']],
    matches: ['stol-ask-160x90', 'hoker-tapicerowany-viborg', 'lawka-tapicerowana-molde'],
  }),
  item({
    slug: 'krzeslo-tapicerowane-skagen',
    category: 'krzesla',
    title: 'Krzesło tapicerowane Skagen',
    short: 'Zaokrąglone krzesło z bouclé na dębowych nogach. Lekkie, jasne i miękkie.',
    price: 499,
    lead: '3–4 tygodnie',
    order: 142,
    images: 'skagen',
    shots: ['skos', 'przod', 'tyl'],
    photo: BOUCLE,
    size: { width: 61, depth: 58, height: 83, seatHeight: 48 },
    features: [
      ['Miękkie bouclé', 'Ciepła tkanina o pętelkowym splocie, przyjemna przez cały rok.'],
      ['Dębowe nogi', 'Pasują do stołu Ask i jasnych podłóg.'],
    ],
    description: `Skagen łączy to, co najlepsze w skandynawskich jadalniach: jasne drewno, miękką tkaninę i łagodne kształty. Dobrze wygląda przy stole, biurku i toaletce.

Cena dotyczy jednej sztuki.`,
    specs: [['Nogi', 'dębowe'], ['Cena', 'za 1 sztukę']],
    matches: ['stol-ask-160x90', 'krzeslo-z-podlokietnikami-alta', 'poduszki-dekoracyjne-hygge'],
  }),
  item({
    slug: 'krzeslo-z-podlokietnikami-alta',
    category: 'krzesla',
    title: 'Krzesło z podłokietnikami Alta',
    short: 'Szerokie krzesło z tapicerowanymi podłokietnikami. Na szczyt stołu, do biurka i do sypialni.',
    price: 549,
    lead: '3–4 tygodnie',
    order: 144,
    images: 'alta',
    shots: ['skos', 'przod', 'tyl'],
    photo: GREIGE,
    size: { width: 71, depth: 60, height: 84, seatHeight: 48 },
    features: [
      ['Miękkie podłokietniki', 'Wygodnie oprzesz ręce podczas pracy i przy stole.'],
      ['Szerokie siedzisko', 'Więcej miejsca niż w zwykłym krześle, blisko wygody fotela.'],
    ],
    description: `Alta jest pomiędzy krzesłem a fotelem. Ma szerokie siedzisko i miękkie podłokietniki, ale nadal mieści się przy stole.

Ustaw dwie sztuki na szczytach stołu, a po bokach krzesła Skagen. Cena dotyczy jednej sztuki.`,
    specs: [['Nogi', 'dębowe'], ['Cena', 'za 1 sztukę']],
    matches: ['stol-ask-160x90', 'krzeslo-tapicerowane-skagen', 'pufa-z-pojemnikiem-bodo'],
  }),
  item({
    slug: 'hoker-tapicerowany-viborg',
    category: 'krzesla',
    title: 'Hoker tapicerowany Viborg',
    short: 'Hoker z oparciem i podnóżkiem, do wyspy kuchennej o wysokości około 90 cm.',
    price: 529,
    lead: '3–4 tygodnie',
    order: 146,
    images: 'viborg-hoker',
    shots: ['skos', 'przod'],
    photo: HONEY,
    size: { width: 63, depth: 58, height: 98, seatHeight: 66 },
    features: [
      ['Siedzisko na 66 cm', 'Wygodna wysokość do blatu na około 90 cm.'],
      ['Podpórka pod stopy', 'Metalowa poprzeczka daje oparcie nogom.'],
    ],
    description: `Hoker Viborg ma to samo miękkie, otulające oparcie co krzesło. Dzięki temu jadalnia i wyspa kuchenna wyglądają jak jeden zestaw.

Zanim zamówisz, zmierz wysokość blatu. Cena dotyczy jednej sztuki.`,
    specs: [['Wysokość siedziska', '66 cm'], ['Nogi', 'metalowe, czarne'], ['Cena', 'za 1 sztukę']],
    matches: ['krzeslo-tapicerowane-viborg', 'stol-ask-160x90'],
  }),

  // --- Stoliki i stoły ------------------------------------------------------------
  item({
    slug: 'stoliki-kawowe-ask',
    category: 'stoliki-i-stoly',
    title: 'Stoliki kawowe Ask, zestaw 2 szt.',
    short: 'Dwa okrągłe stoliki, które wsuwają się jeden pod drugi. Razem do kawy, osobno, gdy przychodzą goście.',
    price: 799,
    lead: '3–4 tygodnie',
    order: 180,
    images: 'ask-stoliki',
    shots: ['skos', 'gora'],
    finish: OAK,
    size: { width: 80, depth: 80, height: 48.5 },
    features: [
      ['Dwa w zestawie', 'Większy ma 80 cm średnicy, mniejszy 50 cm.'],
      ['Różne wysokości', '41,5 i 48,5 cm — blaty lekko na siebie nachodzą.'],
    ],
    description: `Stoliki Ask pasują do każdej naszej sofy. Większy stoi przed nią na stałe, a mniejszy przesuniesz tam, gdzie akurat jest potrzebny.`,
    specs: [['Większy stolik', 'średnica 80 cm, wysokość 41,5 cm'], ['Mniejszy stolik', 'średnica 50 cm, wysokość 48,5 cm'], ['Wykończenie', 'dąb naturalny']],
    care: CARE_WOOD,
    matches: ['sofa-trzyosobowa-halden', 'fotel-aarhus', 'pufa-tromso', 'stolik-pomocniczy-ask'],
  }),
  item({
    slug: 'stolik-pomocniczy-ask',
    category: 'stoliki-i-stoly',
    title: 'Stolik pomocniczy Ask',
    short: 'Mały, okrągły stolik na książkę, kubek i lampkę. Do fotela i przy łóżku.',
    price: 299,
    lead: '3–4 tygodnie',
    order: 182,
    images: 'ask-pomocniczy',
    shots: ['skos', 'przod'],
    finish: OAK,
    size: { width: 45, depth: 45, height: 52 },
    features: [
      ['Wysokość podłokietnika', '52 cm — sięgniesz po kubek bez schylania się.'],
      ['Mały i stabilny', 'Średnica 45 cm i ciężka, czarna podstawa.'],
    ],
    description: `Każdy fotel potrzebuje miejsca na kubek. Ask zajmuje mniej niż pół metra, więc zmieści się obok fotela, sofy i łóżka.`,
    specs: [['Blat', 'dąb naturalny'], ['Podstawa', 'metalowa, czarna']],
    care: CARE_WOOD,
    matches: ['fotel-uszak-falun', 'fotel-aarhus', 'stoliki-kawowe-ask'],
  }),
  item({
    slug: 'stol-ask-160x90',
    category: 'stoliki-i-stoly',
    title: 'Stół Ask 160 × 90 cm',
    short: 'Dębowy stół dla sześciu osób, z zaokrąglonymi narożnikami blatu.',
    price: 1890,
    lead: '4–6 tygodni',
    order: 184,
    images: 'ask-stol',
    shots: ['skos', 'przod'],
    finish: OAK,
    size: { width: 160, depth: 90, height: 75 },
    features: [
      ['Sześć osób', 'Po dwie na dłuższych bokach i po jednej na szczytach.'],
      ['Zaokrąglone narożniki', 'Przyjazne dla bioder i biegających dzieci.'],
      ['Nogi w narożnikach', 'Nie przeszkadzają osobom siedzącym przy dłuższych bokach.'],
    ],
    description: `Ask to stół na co dzień i na święta. Prosta forma pasuje do wszystkich naszych krzeseł: z miodowym welurem Viborg wygląda elegancko, a z jasnym Skagen — swobodnie i skandynawsko.`,
    specs: [['Wykończenie', 'dąb naturalny'], ['Liczba miejsc', '6']],
    care: CARE_WOOD,
    matches: ['krzeslo-tapicerowane-viborg', 'krzeslo-tapicerowane-skagen', 'krzeslo-z-podlokietnikami-alta', 'lawka-tapicerowana-molde'],
  }),

  // --- Pufy i podnóżki --------------------------------------------------------------
  item({
    slug: 'pufa-tromso',
    category: 'pufy',
    title: 'Pufa Tromso',
    short: 'Okrągła pufa z bouclé. Dodatkowe siedzenie, podnóżek i stolik w jednym.',
    price: 249,
    lead: '2–3 tygodnie',
    order: 120,
    images: 'tromso',
    shots: ['skos', 'gora'],
    photo: BOUCLE,
    size: { width: 45, depth: 45, height: 42 },
    features: [
      ['Lekka', 'Przeniesiesz ją jedną ręką z salonu do sypialni.'],
      ['Do pary z Aarhus', 'Ta sama tkanina i te same obłe kształty co w fotelu.'],
    ],
    description: `Tromso przydaje się wszędzie: przy toaletce, przed sofą i wtedy, gdy przyjdzie jeden gość więcej. Postaw na niej tacę, a będzie stolikiem.`,
    specs: [['Kształt', 'okrągły, średnica 45 cm']],
    matches: ['fotel-aarhus', 'sofa-dwuosobowa-arendal', 'stoliki-kawowe-ask'],
  }),
  item({
    slug: 'podnozek-falun',
    category: 'pufy',
    title: 'Podnóżek Falun',
    short: 'Podnóżek do fotela uszak Falun, z tą samą wypustką i dębowymi nóżkami.',
    price: 349,
    lead: '3–4 tygodnie',
    order: 122,
    images: 'falun-podnozek',
    shots: ['skos', 'gora'],
    photo: GREEN,
    size: { width: 56, depth: 42, height: 43 },
    features: [
      ['Wysokość fotela', 'Dopasowany do siedziska Falun, więc nogi leżą wygodnie.'],
      ['Może stać sam', 'Sprawdzi się też jako mała ławeczka przy łóżku.'],
    ],
    description: `Fotel z podnóżkiem to zupełnie inny wieczór. Podnóżek Falun ma te same dębowe nóżki i wykończenie co fotel, więc wyglądają jak jeden mebel.`,
    specs: [['Nóżki', 'dębowe']],
    matches: ['fotel-uszak-falun', 'stolik-pomocniczy-ask', 'poduszki-dekoracyjne-magic-velvet'],
  }),
  item({
    slug: 'pufa-z-pojemnikiem-bodo',
    category: 'pufy',
    title: 'Pufa z pojemnikiem Bodo',
    short: 'Tapicerowana kostka ze schowkiem pod siedziskiem. Schowasz w niej koce, zabawki albo czapki.',
    price: 329,
    lead: '2–3 tygodnie',
    order: 124,
    images: 'bodo',
    shots: ['skos', 'otwarte'],
    photo: GREIGE,
    size: { width: 45, depth: 45, height: 45 },
    features: [
      ['Schowek w środku', 'Zdejmujesz siedzisko i chowasz to, co zwykle leży na wierzchu.'],
      ['Kostka 45 cm', 'Dwie sztuki obok siebie zastąpią ławkę.'],
    ],
    description: `Bodo porządkuje pokój i przy okazji daje miejsce do siedzenia. W przedpokoju zmieści czapki i rękawiczki, w salonie koce, a w pokoju dziecka klocki.`,
    specs: [['Pojemnik', 'tak, pod zdejmowanym siedziskiem']],
    matches: ['lawka-z-pojemnikiem-ribe', 'lawka-do-przedpokoju-lillesand', 'naroznik-stavanger'],
  }),
  item({
    slug: 'pufa-voss',
    category: 'pufy',
    title: 'Pufa Voss',
    short: 'Duża, prostokątna pufa ze sztruksu. Przedłuży sofę albo zastąpi stolik kawowy.',
    price: 549,
    lead: '3–4 tygodnie',
    order: 126,
    images: 'voss',
    shots: ['skos', 'gora'],
    photo: CAMEL_CORD,
    size: { width: 92, depth: 62, height: 40 },
    features: [
      ['Przedłużenie sofy', 'Przystawiona do siedziska działa jak szezlong.'],
      ['Miejsce dla dwojga', '92 cm szerokości — usiądą na niej dwie osoby.'],
    ],
    description: `Voss to pufa, która zmienia sofę w miejsce do leżenia. Cztery miękkie pola i gruby sztruks wyglądają swobodnie, a na tacy postawisz kawę.`,
    specs: [['Siedzisko', 'dzielone na cztery pola']],
    matches: ['naroznik-modulowy-kalmar', 'fotel-malmo', 'poduszki-dekoracyjne-cord', 'sofa-trzyosobowa-halden'],
  }),

  // --- Ławki -----------------------------------------------------------------------
  item({
    slug: 'lawka-tapicerowana-molde',
    category: 'lawki',
    title: 'Ławka tapicerowana Molde',
    short: 'Ławka z pionowymi przeszyciami na czarnym stelażu. Do łóżka Molde, przedpokoju i jadalni.',
    price: 549,
    lead: '3–4 tygodnie',
    order: 160,
    images: 'molde-lawka',
    shots: ['skos', 'przod'],
    photo: GREEN,
    size: { width: 120, depth: 42, height: 48 },
    features: [
      ['Do pary z łóżkiem', 'Te same przeszycia i ta sama tkanina co w zagłówku łóżka Molde.'],
      ['Lekki stelaż', 'Smukły metal sprawia, że ławka nie zagraca pokoju.'],
    ],
    description: `Ławka w nogach łóżka to miejsce na narzutę, ubranie na jutro i na to, żeby spokojnie założyć skarpetki. Molde ma 120 cm, więc pasuje do łóżek 140, 160 i 180.`,
    specs: [['Stelaż', 'metalowy, czarny'], ['Siedzisko', 'przeszycia pionowe']],
    matches: ['lozko-tapicerowane-molde-160x200', 'panele-scienne-pionowe', 'poduszki-dekoracyjne-magic-velvet'],
  }),
  item({
    slug: 'lawka-z-pojemnikiem-ribe',
    category: 'lawki',
    title: 'Ławka z pojemnikiem Ribe',
    short: 'Długa ławka ze schowkiem pod siedziskiem. Na pościel, koce albo buty całej rodziny.',
    price: 649,
    lead: '3–4 tygodnie',
    order: 162,
    images: 'ribe-lawka',
    shots: ['skos', 'otwarte'],
    photo: GREIGE,
    size: { width: 140, depth: 45, height: 48 },
    features: [
      ['Pojemnik na całą długość', '140 cm schowka: zmieści kołdrę albo zimowe buty.'],
      ['Siedzisko dla trojga', 'Miękkie i szerokie, wygodne także na dłużej.'],
    ],
    description: `Ribe to ławka, która sprząta za Ciebie. W sypialni pomieści pościel, w przedpokoju buty i torby, a po zamknięciu jest po prostu wygodnym siedziskiem.`,
    specs: [['Pojemnik', 'tak, pod podnoszonym siedziskiem']],
    matches: ['pufa-z-pojemnikiem-bodo', 'panele-scienne-kwadratowe', 'lozko-tapicerowane-ribe-140x200'],
  }),
  item({
    slug: 'lawka-do-przedpokoju-lillesand',
    category: 'lawki',
    title: 'Ławka z półką na buty Lillesand',
    short: 'Wąska ławka do przedpokoju z półką na buty. Usiądziesz, założysz buty i odłożysz torbę.',
    price: 599,
    lead: '3–4 tygodnie',
    order: 164,
    images: 'lillesand',
    shots: ['skos', 'przod'],
    photo: SAGE,
    size: { width: 100, depth: 36, height: 49 },
    features: [
      ['Półka na buty', 'Codzienne pary mają swoje miejsce i nie leżą na środku.'],
      ['Tylko 36 cm głębokości', 'Zmieści się nawet w wąskim korytarzu.'],
    ],
    description: `Lillesand rozwiązuje poranny problem przedpokoju. Na miękkim siedzisku wygodnie zawiążesz buty, a pozostałe pary czekają na półce poniżej.`,
    specs: [['Stelaż', 'metalowy, czarny'], ['Półka', 'dębowa']],
    matches: ['panele-scienne-pionowe', 'pufa-z-pojemnikiem-bodo', 'poduszki-dekoracyjne-hygge'],
  }),

  // --- Panele ścienne -----------------------------------------------------------------
  item({
    slug: 'panele-scienne-pionowe',
    category: 'panele-scienne',
    title: 'Panele ścienne 30 × 70 cm, 4 szt.',
    short: 'Zestaw czterech pionowych paneli z weluru. Razem osłaniają 120 × 70 cm ściany.',
    price: 299,
    lead: '2–3 tygodnie',
    order: 210,
    images: 'panele-pion',
    shots: ['skos', 'przod'],
    photo: CREAM_VELVET,
    size: { width: 120, depth: 4, height: 70 },
    features: [
      ['Cztery w zestawie', 'Ułożysz je obok siebie albo w dwóch rzędach.'],
      ['Miękka osłona ściany', 'Chronią ją przed otarciami przy ławce i łóżku.'],
    ],
    description: `Kilka paneli zmienia zwykłą ścianę w miękkie oparcie. W przedpokoju osłonią miejsce nad ławką, a w sypialni zastąpią zagłówek.

Podany wymiar dotyczy całego zestawu ułożonego w jednym rzędzie.`,
    specs: [['Wymiar jednego panelu', '30 × 70 cm'], ['Liczba sztuk', '4']],
    matches: ['lawka-do-przedpokoju-lillesand', 'lawka-tapicerowana-molde', 'pufa-z-pojemnikiem-bodo'],
  }),
  item({
    slug: 'panele-scienne-kwadratowe',
    category: 'panele-scienne',
    title: 'Panele ścienne 40 × 40 cm, 6 szt.',
    short: 'Zestaw sześciu kwadratowych paneli z bouclé. Razem osłaniają 120 × 80 cm ściany.',
    price: 349,
    lead: '2–3 tygodnie',
    order: 212,
    images: 'panele-kwadrat',
    shots: ['skos', 'przod'],
    photo: BOUCLE,
    size: { width: 120, depth: 4, height: 80 },
    features: [
      ['Sześć w zestawie', 'Prostokąt, linia albo schodki — układ wybierasz przy montażu.'],
      ['Ciepła faktura', 'Bouclé ładnie łapie boczne światło.'],
    ],
    description: `Kwadratowe panele łatwo dopasować do miejsca: nad ławkę, za łóżko albo do kącika do czytania.

Podany wymiar dotyczy całego zestawu ułożonego w dwóch rzędach po trzy sztuki.`,
    specs: [['Wymiar jednego panelu', '40 × 40 cm'], ['Liczba sztuk', '6']],
    matches: ['lawka-z-pojemnikiem-ribe', 'lozko-tapicerowane-kiruna-160x200', 'fotel-aarhus'],
  }),

  // --- Poduszki dekoracyjne -------------------------------------------------------------
  item({
    slug: 'poduszki-dekoracyjne-hygge',
    category: 'poduszki',
    title: 'Poduszki dekoracyjne Hygge, 2 szt.',
    short: 'Dwie poduszki 45 × 45 cm z miękkiej tkaniny Hygge.',
    price: 129,
    lead: '1–2 tygodnie',
    order: 200,
    images: 'poduszki-len',
    shots: ['skos', 'przod'],
    photo: LINEN,
    fabrics: ['Hygge'],
    size: { width: 45, depth: 14, height: 45 },
    features: [
      ['Komplet dwóch sztuk', 'Obie z wypełnieniem, gotowe do położenia na sofie.'],
      ['Tkanina z próbnika', 'Ta sama Hygge, z której szyjemy sofy i łóżka.'],
    ],
    description: `Spokojne, jasne poduszki, które pasują prawie do wszystkiego. Wybierz kolor o ton jaśniejszy albo ciemniejszy od sofy.`,
    specs: [['Wymiar', '45 × 45 cm'], ['Liczba sztuk', '2'], ['Wypełnienie', 'w zestawie']],
    matches: ['sofa-trzyosobowa-halden', 'lawka-do-przedpokoju-lillesand', 'fotel-uszak-falun'],
  }),
  item({
    slug: 'poduszki-dekoracyjne-magic-velvet',
    category: 'poduszki',
    title: 'Poduszki dekoracyjne Magic Velvet, 2 szt.',
    short: 'Dwie poduszki 45 × 45 cm z welurowej tkaniny Magic Velvet.',
    price: 139,
    lead: '1–2 tygodnie',
    order: 202,
    images: 'poduszki-welur',
    shots: ['skos', 'przod'],
    photo: GREEN,
    fabrics: ['Magic Velvet'],
    size: { width: 45, depth: 14, height: 45 },
    features: [
      ['Komplet dwóch sztuk', 'Obie z wypełnieniem, gotowe do położenia na sofie.'],
      ['Połysk weluru', 'Kolor zmienia się razem ze światłem w pokoju.'],
    ],
    description: `Welurowe poduszki dodają koloru jasnej sofie i łączą ją z fotelem albo łóżkiem w tej samej tkaninie.`,
    specs: [['Wymiar', '45 × 45 cm'], ['Liczba sztuk', '2'], ['Wypełnienie', 'w zestawie']],
    matches: ['fotel-uszak-falun', 'lozko-tapicerowane-molde-160x200', 'sofa-dwuosobowa-arendal'],
  }),
  item({
    slug: 'poduszki-dekoracyjne-cord',
    category: 'poduszki',
    title: 'Poduszki dekoracyjne Cord, 2 szt.',
    short: 'Dwie poduszki 45 × 45 cm z miękkiego sztruksu Cord.',
    price: 139,
    lead: '1–2 tygodnie',
    order: 204,
    images: 'poduszki-sztruks',
    shots: ['skos', 'przod'],
    photo: CAMEL_CORD,
    fabrics: ['Cord'],
    size: { width: 45, depth: 14, height: 45 },
    features: [
      ['Komplet dwóch sztuk', 'Obie z wypełnieniem, gotowe do położenia na sofie.'],
      ['Wyraźny prążek', 'Dodaje faktury gładkim meblom.'],
    ],
    description: `Sztruksowe poduszki ocieplają prostą sofę. Dobrze wyglądają obok gładkiej tkaniny i lnianej narzuty.`,
    specs: [['Wymiar', '45 × 45 cm'], ['Liczba sztuk', '2'], ['Wypełnienie', 'w zestawie']],
    matches: ['naroznik-modulowy-kalmar', 'fotel-malmo', 'pufa-voss'],
  }),
]

/** „Dobierz do kompletu” dla modeli z poprzednich wersji danych startowych. */
export const EXISTING_MATCHES: Record<string, string[]> = {
  'sofa-rozkladana-bergen': ['stoliki-kawowe-ask', 'fotel-aarhus', 'pufa-tromso', 'poduszki-dekoracyjne-hygge'],
  'sofa-rozkladana-lund': ['stoliki-kawowe-ask', 'fotel-narvik', 'pufa-voss', 'poduszki-dekoracyjne-magic-velvet'],
  'sofa-rozkladana-visby': ['stoliki-kawowe-ask', 'fotel-uszak-falun', 'pufa-tromso', 'poduszki-dekoracyjne-magic-velvet'],
  'naroznik-rozkladany-oslo': ['stoliki-kawowe-ask', 'pufa-voss', 'fotel-malmo', 'poduszki-dekoracyjne-hygge'],
  'lozko-tapicerowane-molde-160x200': ['materac-fjord-160x200', 'lawka-tapicerowana-molde', 'fotel-uszak-falun', 'poduszki-dekoracyjne-magic-velvet'],
  'lozko-tapicerowane-kiruna-160x200': ['materac-fjord-160x200', 'pufa-tromso', 'fotel-aarhus', 'panele-scienne-kwadratowe'],
  'lozko-tapicerowane-ribe-140x200': ['materac-fjord-140x200', 'lawka-z-pojemnikiem-ribe', 'pufa-z-pojemnikiem-bodo', 'poduszki-dekoracyjne-hygge'],
  'lozko-tapicerowane-odense-180x200': ['materac-fjord-180x200', 'fotel-narvik', 'lawka-tapicerowana-molde', 'poduszki-dekoracyjne-magic-velvet'],
}

/** Modele, które schodzą z sekcji „Polecane” na stronie głównej, żeby zmieściły się w niej także fotele i krzesła. */
export const NO_LONGER_FEATURED = ['sofa-rozkladana-visby', 'lozko-tapicerowane-ribe-140x200', 'lozko-tapicerowane-odense-180x200']

/** Zdjęcia zestawów mebli do kafelków pomieszczeń. */
export const ROOM_IMAGES: Array<{ room: Room; file: string; alt: string }> = [
  { room: 'salon', file: 'pokoj-salon', alt: 'Zestaw do salonu: sofa Arendal, fotel Aarhus, stoliki Ask i pufa Tromso' },
  { room: 'sypialnia', file: 'pokoj-sypialnia', alt: 'Zestaw do sypialni: łóżko Molde, ławka Molde i fotel Falun' },
  { room: 'jadalnia', file: 'pokoj-jadalnia', alt: 'Zestaw do jadalni: stół Ask i krzesła Viborg' },
  { room: 'przedpokoj', file: 'pokoj-przedpokoj', alt: 'Zestaw do przedpokoju: ławka Lillesand, panele ścienne i pufa Bodo' },
]

/** Darmowa dostawa od progu: przy poduszkach za 129 zł dostawa gratis zjadłaby cały zysk. */
export const SHIPPING_V6 = { name: 'Dostawa kurierska', price: 19, freeFrom: 299 }

export const DISCOUNTS_V6 = { extraItemEnabled: true, extraItemPercent: 10 }

export const SETTINGS_V6 = {
  tagline: 'Meble tapicerowane do całego domu',
  announcement: 'Darmowa dostawa od 299 zł · Płatność przy odbiorze · Bezpłatne próbki tkanin',
  headerNav: [
    { label: 'Produkty', url: '/sklep' },
    { label: 'Salon', url: '/pomieszczenie/salon' },
    { label: 'Sypialnia', url: '/pomieszczenie/sypialnia' },
    { label: 'Jadalnia', url: '/pomieszczenie/jadalnia' },
    { label: 'Przedpokój', url: '/pomieszczenie/przedpokoj' },
    { label: 'Promocje', url: '/sklep?filtr=promocje' },
    { label: 'Tkaniny', url: '/tkaniny' },
  ],
  footerNavFirst: { label: 'O nas', url: '/o-nas' },
  seo: {
    title: 'VELURO — meble tapicerowane do całego domu',
    description:
      'Sofy, narożniki, fotele, łóżka, krzesła, pufy i ławki w dobrych cenach. Wybierz tkaninę z próbnika i zamów bezpłatne próbki. Darmowa dostawa od 299 zł.',
  },
}

export const HOMEPAGE_V6 = {
  hero: {
    eyebrow: 'Meble tapicerowane do całego domu',
    text: 'Od sofy po krzesła, wszystko w tkaninie, którą wybierzesz. Dostawa jest darmowa od 299 zł, a za zamówienie możesz zapłacić przy odbiorze.',
    secondaryLabel: 'Cała oferta',
    secondaryUrl: '/sklep',
  },
  usps: [
    { title: 'Darmowa dostawa od 299 zł', text: 'W całej Polsce; mniejsze zakupy 19 zł' },
    { title: 'Płatność przy odbiorze', text: 'Albo szybki przelew — jak wolisz' },
    { title: 'Bezpłatne próbki tkanin', text: 'Zobacz kolor na żywo, zanim zamówisz' },
    { title: '14 dni na zwrot', text: 'Dla mebli w kolorach ze zdjęć' },
  ],
  categories: { eyebrow: 'Kategorie', title: 'Czego *szukasz*?', text: 'Wszystkie meble tapicerowane w jednym miejscu — i dodatki, które do nich pasują.' },
  storyText: 'Mebel ma być wygodny na co dzień i od święta. Dlatego stawiamy na staranne wykonanie i wypełnienia dobrej jakości, a nie na krótkotrwały efekt.',
  rooms: {
    eyebrow: 'Pomieszczenia',
    title: 'Urządź cały *pokój*',
    text: 'Zestawiliśmy meble, które dobrze razem wyglądają. Każdy zamówisz w tej samej tkaninie.',
  },
}
