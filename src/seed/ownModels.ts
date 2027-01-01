/**
 * Modele wybrane przez właściciela w ankiecie (dane startowe, wersja 11), na jego zdjęciach.
 *
 * Skąd są dane:
 *  - opisy mówią tylko o tym, co widać na zdjęciach albo co właściciel zapisał przy modelu (Retro, Marco XL, Altezza 2);
 *  - ceny ustalił sklep, na życzenie właściciela;
 *  - wymiary znamy na razie dla Retro, Marco XL i Luxora. Pozostałe modele są w sklepie z ceną i zdjęciami, ale kupić je można
 *    dopiero po wpisaniu wymiarów (`awaitsDimensions` w src/lib/catalog.ts, strona /praca/wymiary).
 */
import type { Furniture } from './furniture'
import { photoViews, STUDIO_LIVE, studioPhotos, studioViews } from './studio'
import { SAFETY_BED, SAFETY_SEAT, SAFETY_SLEEPER, USAGE_BED, USAGE_SEAT, USAGE_SLEEPER } from './furnitureTexts'

type Category = Furniture['category']
/** Numer zdjęcia i to, co na nim widać; początek opisu dokłada `model`. */
type Shot = [number: number, alt: string]
export type Model = Omit<Furniture, 'photos' | 'views' | 'usage' | 'safety' | 'colors' | 'color'> & {
  /** Początek nazwy plików w seed/media, np. `bianca` → bianca-01.jpg. */
  stem: string
  colors: Array<{ name: string; swatch: string; shots: Shot[] }>
  /** Mebel się rozkłada albo ma pojemnik — dochodzą wskazówki o mechanizmie. */
  moving?: boolean
}

const SEATS: Category[] = ['fotele', 'krzesla']

/** Ujęcie, na którym widać tylko kawałek mebla. Poznajemy je po opisie zdjęcia. */
export const isCloseUp = (alt: string) => /(^|[:,] )zbliżenie/i.test(alt)

/** Plansze złożone drugi raz, po nowej obróbce zdjęć. */
export const BOARDS_REDONE = ['varsovia', 'contessa', 'trapani', 'conca', 'regina', 'mezza']
export const boardFile = (stem: string) => `${stem}-plansza${BOARDS_REDONE.includes(stem) ? '-2' : ''}`

export function model({ stem, colors, moving, ...item }: Model): Furniture {
  const file = (number: number) => `${stem}-${String(number).padStart(2, '0')}`
  const texts = item.category === 'lozka' ? [USAGE_BED, SAFETY_BED] : moving && !SEATS.includes(item.category) ? [USAGE_SLEEPER, SAFETY_SLEEPER] : [USAGE_SEAT, moving ? SAFETY_SLEEPER : SAFETY_SEAT]
  const [first, ...rest] = colors.map(({ name, swatch, shots }, index) => ({
    name,
    swatch,
    // Zdjęcia studyjne (gdy są włączone) otwierają galerię, a za nimi są prawdziwe zdjęcia mebla.
    // W galerii mebel jest zawsze cały; zbliżenia (`isCloseUp`) pokazuje podpisana plansza.
    photos: [...studioPhotos(stem, item.title, name, index === 0), ...shots.filter(([, alt]) => !isCloseUp(alt)).map(([number, alt]) => ({ file: file(number), alt: `${item.title}, ${name.toLowerCase()}: ${alt}` }))],
  }))
  // Plansza z widokami i funkcjami zamyka galerię pierwszego koloru.
  const board = { file: boardFile(stem), alt: `${item.title}: widoki, funkcje i detale na jednej planszy` }
  return {
    ...item,
    badge: 'Nowość',
    photos: [...(first?.photos ?? []), board],
    colors: first ? [{ ...first, photos: [...first.photos, board] }, ...rest] : [],
    views: STUDIO_LIVE ? studioViews(stem) : photoViews(stem, first?.photos ?? []),
    usage: texts[0]!,
    safety: texts[1]!,
  }
}

export const HEADRESTS = { title: 'Regulowane zagłówki', text: 'Podnosisz je wtedy, gdy chcesz oprzeć głowę, a na co dzień mogą zostać opuszczone.' }
export const STORAGE = { title: 'Pojemnik na pościel', text: 'Kołdra i poduszki chowają się w środku, więc rano salon od razu wygląda jak salon.' }
export const SLEEPING = { label: 'Funkcja spania', value: 'tak' }
export const STORED = { label: 'Pojemnik na pościel', value: 'tak' }
export const NO_MATTRESS = { label: 'Materac', value: 'nie jest w cenie' }
export const VISUALS = { label: 'Zdjęcia', value: 'wizualizacje modelu' }
export const CORNER_MATCHES = ['pufa-voss', 'stoliki-kawowe-ask']
export const CHAIR_MATCHES = ['stol-ask-160x90']

export const OWN_MODELS: Furniture[] = [
  // --- Sofy ---
  model({
    slug: 'sofa-retro',
    stem: 'retro',
    category: 'sofy',
    title: 'Sofa rozkładana Retro',
    shortDescription: 'Rolowane boki, guziki na poduchach i miejsce do spania 190 × 140 cm. Sofa z charakterem, która na noc zmienia się w łóżko.',
    price: 3690,
    colors: [
      { name: 'Miodowy', swatch: '#C98A2D', shots: [[1, 'widok pod kątem'], [4, 'zbliżenie poduch z guzikami'], [5, 'zbliżenie dolnej części i nóżek']] },
      { name: 'Petrol', swatch: '#14455A', shots: [[2, 'widok pod kątem'], [3, 'widok pod kątem od strony boku']] },
    ],
    dimensions: { width: 250, depth: 95, height: 90, seatHeight: 45, seatDepth: 55, sleepWidth: 190, sleepLength: 140, legHeight: 10 },
    features: [
      { title: 'Spanie 190 × 140 cm', text: 'Na co dzień sofa trzyosobowa, na noc miejsce dla dwojga.' },
      STORAGE,
      { title: 'Rolowane boki', text: 'Miękkie, okrągłe podłokietniki nadają sofie styl i wygodnie się o nie oprzeć.' },
    ],
    description: 'Retro łączy klasyczny kształt z tym, czego potrzebujesz na co dzień: szerokim siedziskiem, spaniem i pojemnikiem na pościel. Trzy duże poduchy z guzikami układasz tak, jak lubisz.',
    specs: [SLEEPING, STORED],
    moving: true,
    sortOrder: 11,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'sofa-bianca',
    stem: 'bianca',
    category: 'sofy',
    title: 'Sofa rozkładana Bianca',
    shortDescription: 'Kremowa boucle, dwie duże poduchy i smukłe czarne nóżki. Wygląda dobrze z każdej strony, więc może stać na środku pokoju.',
    price: 3290,
    colors: [
      {
        name: 'Kremowy',
        swatch: '#E2D8C8',
        shots: [[1, 'widok pod kątem'], [2, 'widok z przodu'], [3, 'rozłożona do spania'], [4, 'widok z drugiej strony'], [5, 'widok z tyłu']],
      },
    ],
    features: [
      { title: 'Rozkładana', text: 'Siedzisko wysuwasz do przodu, a poduchy odkładasz na bok.' },
      { title: 'Ładna z każdej strony', text: 'Tył jest obity tą samą tkaniną, więc sofa nie musi stać pod ścianą.' },
      { title: 'Miękka boucle', text: 'Tkanina o wyraźnym, pętelkowym splocie, przyjemna w dotyku.' },
    ],
    description: 'Bianca jest jasna, prosta i miękka. Smukłe nóżki unoszą ją nad podłogę, dzięki czemu nawet duża sofa wygląda lekko.',
    specs: [SLEEPING, { label: 'Nóżki', value: 'czarne' }],
    moving: true,
    sortOrder: 12,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'sofa-verde',
    stem: 'verde',
    category: 'sofy',
    title: 'Sofa rozkładana Verde',
    shortDescription: 'Pikowana sofa w głębokiej zieleni, z miejscem do spania i pojemnikiem na pościel.',
    price: 2990,
    colors: [
      {
        name: 'Ciemnozielony',
        swatch: '#2F402B',
        shots: [[1, 'widok z przodu'], [2, 'widok pod kątem'], [3, 'rozłożona do spania'], [4, 'z otwartym pojemnikiem na pościel'], [5, 'zbliżenie pikowanych poduch'], [6, 'zbliżenie boku i drewnianej nóżki']],
      },
    ],
    features: [
      { title: 'Rozkładana', text: 'Siedzisko wysuwasz do przodu i masz równą powierzchnię do spania.' },
      STORAGE,
      { title: 'Pikowane siedzisko', text: 'Przeszycia trzymają kształt i dodają sofie elegancji.' },
    ],
    description: 'Verde to prosta sofa z wyraźnymi bokami i pikowaniem, które robi całą robotę. Drewniana nóżka ociepla ciemną tkaninę.',
    specs: [SLEEPING, STORED, { label: 'Nóżki', value: 'jasne drewno' }],
    moving: true,
    sortOrder: 13,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'sofa-perla',
    stem: 'perla',
    category: 'sofy',
    title: 'Sofa rozkładana Perla',
    shortDescription: 'Szara sofa na smukłych czarnych nóżkach. Rozkłada się do spania i ma pojemnik na pościel.',
    price: 3090,
    colors: [
      {
        name: 'Szary',
        swatch: '#6A6D74',
        shots: [[1, 'widok pod kątem'], [2, 'bez poduch oparcia'], [3, 'rozłożona do spania'], [4, 'z otwartym pojemnikiem na pościel'], [5, 'zbliżenie pikowanej poduchy'], [6, 'zbliżenie czarnych nóżek']],
      },
    ],
    features: [
      { title: 'Rozkładana', text: 'Odkładasz poduchy, wysuwasz siedzisko i łóżko jest gotowe.' },
      STORAGE,
      { title: 'Lekka bryła', text: 'Smukłe nóżki odsłaniają podłogę i ułatwiają odkurzanie.' },
    ],
    description: 'Perla pasuje do większości wnętrz: jest szara, spokojna i ma delikatne pikowanie. W dzień to wygodna sofa, a w nocy łóżko.',
    specs: [SLEEPING, STORED, { label: 'Nóżki', value: 'czarne' }],
    moving: true,
    sortOrder: 14,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'sofa-solara',
    stem: 'solara',
    category: 'sofy',
    title: 'Sofa rozkładana Solara',
    shortDescription: 'Trzy miejsca, ciepła musztarda i dużo schowka. Rozkładana sofa z pojemnikiem na pościel.',
    price: 2990,
    colors: [
      {
        name: 'Musztardowy',
        swatch: '#BE8A32',
        shots: [[1, 'widok pod kątem'], [2, 'widok z drugiej strony'], [3, 'rozłożona do spania'], [4, 'z otwartym pojemnikiem na pościel'], [5, 'zbliżenie siedziska i poduch'], [6, 'zbliżenie boku']],
      },
    ],
    features: [
      { title: 'Rozkładana', text: 'Siedzisko wysuwasz do przodu i powstaje szerokie miejsce do spania.' },
      STORAGE,
      { title: 'Trzy miejsca', text: 'Każdy siada na swoim, z osobną poduchą pod plecami.' },
    ],
    description: 'Solara ma prostą formę i ciepły kolor, który ożywia cały salon. Sprawdzi się tam, gdzie sofa bywa też łóżkiem dla gości.',
    specs: [SLEEPING, STORED],
    moving: true,
    sortOrder: 15,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'sofa-marina',
    stem: 'marina',
    category: 'sofy',
    title: 'Sofa Marina z regulowanym oparciem',
    shortDescription: 'Granatowa, głęboko pikowana sofa z zagłówkami, które podnosisz, gdy chcesz oprzeć głowę.',
    price: 3390,
    colors: [
      { name: 'Granatowy', swatch: '#33435F', shots: [[1, 'z podniesionymi zagłówkami'], [2, 'z opuszczonymi zagłówkami'], [3, 'zbliżenie pikowanego oparcia'], [4, 'zbliżenie metalowej nóżki']] },
    ],
    features: [HEADRESTS, { title: 'Głębokie pikowanie', text: 'Miękkie kwadraty na siedzisku i oparciu przyjemnie otulają.' }, { title: 'Szerokie boki', text: 'Wygodne pod rękę, a w razie potrzeby odłożysz na nich książkę.' }],
    description: 'Marina zachęca, żeby usiąść i zostać dłużej. Wysokie, pikowane oparcie dopasowujesz do siebie, a ozdobne nóżki dodają jej lekkości.',
    specs: [{ label: 'Zagłówki', value: 'regulowane' }],
    sortOrder: 16,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'sofa-smeralda',
    stem: 'smeralda',
    category: 'sofy',
    title: 'Sofa Smeralda',
    shortDescription: 'Butelkowa zieleń, zaokrąglone boki i dwie poduszki w komplecie. Sofa, która od razu ustawia nastrój w salonie.',
    price: 3190,
    colors: [{ name: 'Butelkowa zieleń', swatch: '#0F4F4C', shots: [[1, 'widok pod kątem'], [2, 'zbliżenie zaokrąglonego boku i poduszki'], [3, 'zbliżenie nóżek']] }],
    features: [
      { title: 'Zaokrąglone boki', text: 'Miękka linia z ozdobną lamówką zamiast ostrych kantów.' },
      { title: 'Dwie poduszki w komplecie', text: 'Uszyte z tej samej tkaniny co sofa.' },
      { title: 'Welurowy połysk', text: 'Kolor zmienia się delikatnie razem ze światłem.' },
    ],
    description: 'Smeralda ma miękkie, zaokrąglone boki i głęboki kolor. Dwie małe poduszki domykają całość i są w cenie.',
    specs: [{ label: 'Poduszki', value: '2 sztuki w komplecie' }, { label: 'Nóżki', value: 'czarne' }],
    sortOrder: 17,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'sofa-cubo',
    stem: 'cubo',
    category: 'sofy',
    title: 'Sofa Cubo ze sztruksu',
    shortDescription: 'Niska, głęboka bryła z grubego sztruksu. Dwa szerokie siedziska, w które można się zapaść.',
    price: 3890,
    colors: [
      { name: 'Musztardowy', swatch: '#AE781C', shots: [[1, 'widok pod kątem'], [2, 'widok z drugiej strony'], [3, 'zbliżenie sztruksu i przeszyć'], [4, 'zbliżenie dolnej krawędzi']] },
      { name: 'Ceglasty', swatch: '#A8502F', shots: [[5, 'widok pod kątem'], [6, 'widok z przodu'], [7, 'widok z drugiej strony']] },
    ],
    features: [
      { title: 'Gruby sztruks', text: 'Wyraźny prążek jest miękki w dotyku i dobrze wygląda z bliska.' },
      { title: 'Bryła do samej podłogi', text: 'Bez nóżek, więc nic nie wpada pod spód.' },
      { title: 'Przeszycia na krawędziach', text: 'Podkreślają kształt i nadają sofie wyraz.' },
    ],
    description: 'Cubo jest prosta i masywna, a jednocześnie bardzo miękka. Niskie boki i szerokie siedziska zapraszają, żeby usiąść z nogami.',
    specs: [{ label: 'Nóżki', value: 'bez nóżek' }],
    sortOrder: 18,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'wersalka-azzurra',
    stem: 'azzurra',
    category: 'sofy',
    title: 'Wersalka Azzurra',
    shortDescription: 'Klasyczna wersalka w nowym wydaniu: kobaltowy welur, pikowanie i jasne drewniane nóżki.',
    price: 1890,
    colors: [
      { name: 'Kobaltowy', swatch: '#1C3F8F', shots: [[1, 'widok pod kątem'], [2, 'widok z bliska pod kątem'], [3, 'rozłożona do spania'], [4, 'zbliżenie pikowania'], [5, 'zbliżenie drewnianej nóżki']] },
    ],
    features: [
      { title: 'Rozkładana jednym ruchem', text: 'Oparcie opada i razem z siedziskiem tworzy miejsce do spania.' },
      { title: 'Pikowanie', text: 'Równe przeszycia na siedzisku, oparciu i bokach.' },
      { title: 'Drewniane nóżki', text: 'Jasne drewno ładnie odbija kobalt.' },
    ],
    description: 'Azzurra to dobra propozycja do pokoju gościnnego, dla nastolatka albo do kawalerki. Zajmuje mało miejsca, a po rozłożeniu wygodnie się na niej śpi.',
    specs: [SLEEPING, { label: 'Nóżki', value: 'jasne drewno' }],
    moving: true,
    sortOrder: 19,
    matches: ['poduszki-dekoracyjne-magic-velvet'],
  }),
  model({
    slug: 'tapczan-rosalia',
    stem: 'rosalia',
    category: 'sofy',
    title: 'Tapczan narożny Rosalia',
    shortDescription: 'Tapczan z oparciem na dwóch bokach i pionowymi panelami. Wsuwasz go w róg i masz przytulny kąt do spania.',
    price: 1590,
    colors: [{ name: 'Pudrowy róż', swatch: '#AE6C66', shots: [[1, 'widok pod kątem'], [2, 'zbliżenie oparcia i poduszek'], [3, 'zbliżenie narożnika siedziska']] }],
    features: [
      { title: 'Oparcie na dwóch bokach', text: 'Chroni ścianę i pozwala wygodnie siedzieć w ciągu dnia.' },
      { title: 'Pionowe panele', text: 'Miękkie, równe pasy, modne i proste zarazem.' },
      { title: 'Dwie poduszki w komplecie', text: 'Uszyte z tej samej tkaniny.' },
    ],
    description: 'Rosalia sprawdzi się w pokoju dziecka, nastolatka albo w małej sypialni. W dzień to miejsce do czytania, a w nocy pełnoprawne łóżko.',
    specs: [{ label: 'Poduszki', value: '2 sztuki w komplecie' }],
    sortOrder: 20,
    matches: ['poduszki-dekoracyjne-hygge'],
  }),

  // --- Narożniki ---
  model({
    slug: 'naroznik-marco-xl',
    stem: 'marco',
    category: 'narozniki',
    title: 'Narożnik rozkładany Marco XL',
    shortDescription: 'Duży narożnik 260 × 260 cm ze spaniem 190 × 130 cm. W cenie są dwie pufy i szuflada ukryte w boku.',
    price: 4990,
    colors: [
      { name: 'Szary i grafitowy', swatch: '#8C8A87', shots: [[1, 'widok z przodu'], [2, 'zbliżenie oparcia i siedziska'], [3, 'zbliżenie boku z szufladą']] },
      {
        name: 'Niebieskoszary',
        swatch: '#5F6E7D',
        shots: [[4, 'z podniesionymi zagłówkami'], [5, 'widok z góry pod kątem'], [6, 'widok z lewej strony'], [7, 'z wysuwanym miejscem do spania'], [8, 'z otwartym pojemnikiem na pościel'], [9, 'z pufami w boku, widok od strony boku']],
      },
    ],
    dimensions: { width: 260, depth: 260, height: 90, sleepWidth: 190, sleepLength: 130 },
    features: [
      { title: 'Dwie pufy w cenie', text: 'Na co dzień chowają się w boku, a gdy przychodzą goście, masz dwa miejsca więcej.' },
      { title: 'Szuflada w boku', text: 'Na piloty, ładowarki i wszystko, co zwykle leży na wierzchu.' },
      HEADRESTS,
      STORAGE,
    ],
    description: 'Marco XL jest dla dużej rodziny i dla tych, którzy lubią mieć wszystko pod ręką. Zmieści domowników i gości, na noc zamieni się w łóżko, a drobiazgi schowa w boku.',
    specs: [SLEEPING, STORED, { label: 'Pufy', value: '2 sztuki w cenie' }, { label: 'Szuflada', value: 'w boku, w cenie' }, { label: 'Wysokość z podniesionymi zagłówkami', value: '105 cm' }],
    moving: true,
    sortOrder: 21,
    matches: ['stoliki-kawowe-ask'],
  }),
  model({
    slug: 'naroznik-luxor',
    stem: 'luxor',
    category: 'narozniki',
    title: 'Narożnik rozkładany Luxor',
    shortDescription: 'Granatowy welur, pionowe przeszycia i miejsce do spania. Zagłówki podnosisz do wygodnej wysokości.',
    price: 4690,
    colors: [
      {
        name: 'Granatowy',
        swatch: '#1F2239',
        shots: [[1, 'z podniesionymi zagłówkami'], [2, 'z opuszczonymi zagłówkami'], [3, 'rozłożony do spania'], [4, 'rozłożony do spania, widok z góry'], [5, 'zbliżenie pionowych przeszyć'], [6, 'zbliżenie metalowej nóżki']],
      },
      {
        name: 'Szary melanż',
        swatch: '#8D8E8F',
        shots: [[7, 'widok pod kątem'], [8, 'widok z przodu'], [9, 'rozłożony do spania'], [10, 'z otwartym pojemnikiem na pościel'], [11, 'z opuszczonymi zagłówkami']],
      },
    ],
    dimensions: { width: 260, depth: 190, height: 80, seatHeight: 45, seatDepth: 57, sleepWidth: 190, sleepLength: 125, legHeight: 10 },
    side: 'left',
    features: [{ title: 'Rozkładany', text: 'Wysuwasz dolną część za uchwyt i powstaje szerokie miejsce do spania.' }, HEADRESTS, { title: 'Pionowe przeszycia', text: 'Porządkują całą bryłę i nadają jej elegancji.' }],
    description: 'Luxor wygląda wytwornie, a na co dzień jest praktyczny. Ciemny welur, srebrne nóżki i równe przeszycia pasują do nowoczesnych salonów.',
    specs: [SLEEPING, { label: 'Zagłówki', value: 'regulowane' }],
    moving: true,
    sortOrder: 22,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'naroznik-plasa',
    stem: 'plasa',
    category: 'narozniki',
    title: 'Narożnik rozkładany Plasa',
    shortDescription: 'Pikowany narożnik z miękkimi zagłówkami i spaniem. Pokazujemy go w trzech kolorach.',
    price: 4890,
    colors: [
      { name: 'Petrol', swatch: '#23445C', shots: [[1, 'widok pod kątem'], [2, 'rozłożony do spania'], [18, 'widok z góry od strony szezlonga'], [6, 'zbliżenie pikowanego siedziska'], [7, 'zbliżenie nóżek']] },
      { name: 'Kobaltowy', swatch: '#2F367B', shots: [[3, 'widok pod kątem'], [4, 'rozłożony do spania']] },
      { name: 'Szarobrązowy', swatch: '#6E695E', shots: [[5, 'widok pod kątem, szezlong po lewej']] },
    ],
    side: 'right',
    features: [{ title: 'Rozkładany', text: 'Wysuwasz dolną część za uchwyt i łóżko jest gotowe.' }, HEADRESTS, { title: 'Otwarty bok', text: 'Można się na nim położyć albo usiąść z dwóch stron.' }],
    description: 'Plasa łączy głębokie pikowanie z prostą linią boku. Smukłe nóżki sprawiają, że duży narożnik wygląda lekko.',
    specs: [SLEEPING, { label: 'Zagłówki', value: 'regulowane' }, { label: 'Nóżki', value: 'czarne, metalowe' }],
    moving: true,
    sortOrder: 23,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'naroznik-fiorella-u',
    stem: 'fiorella',
    category: 'narozniki',
    title: 'Narożnik rozkładany Fiorella w kształcie U',
    shortDescription: 'Miejsce dla całej rodziny: dwa boki do leżenia, zagłówki i spanie pośrodku. Różowy welur i złote nóżki.',
    price: 6990,
    colors: [
      {
        name: 'Pudrowy róż',
        swatch: '#B5727A',
        shots: [[1, 'z podniesionymi zagłówkami'], [2, 'z opuszczonymi zagłówkami'], [3, 'rozłożony do spania'], [4, 'widok od strony boku'], [5, 'zbliżenie pikowanego siedziska'], [6, 'zbliżenie złotej nóżki']],
      },
    ],
    features: [{ title: 'Kształt U', text: 'Wszyscy siedzą blisko siebie, a dwie osoby mogą wyciągnąć nogi.' }, { title: 'Rozkładany', text: 'Środkowa część wysuwa się i tworzy duże miejsce do spania.' }, HEADRESTS],
    description: 'Fiorella jest stworzona do dużego salonu i długich wieczorów. Pikowane siedzisko, złote nóżki i miękki welur dają jej elegancki charakter.',
    specs: [SLEEPING, { label: 'Zagłówki', value: 'regulowane' }, { label: 'Nóżki', value: 'złote' }],
    moving: true,
    sortOrder: 24,
    matches: ['stoliki-kawowe-ask'],
  }),
  model({
    slug: 'naroznik-crema',
    stem: 'crema',
    category: 'narozniki',
    title: 'Narożnik Crema',
    shortDescription: 'Kremowa boucle na drewnianej listwie i smukłych czarnych nóżkach. Lekki narożnik do jasnego salonu.',
    price: 5490,
    colors: [
      {
        name: 'Kremowy',
        swatch: '#E8E1D3',
        shots: [[1, 'widok pod kątem od strony szezlonga'], [2, 'widok pod kątem z drugiej strony'], [3, 'widok z przodu'], [4, 'widok z tyłu'], [5, 'zbliżenie boucle i boku'], [6, 'zbliżenie drewnianej listwy i nóżki']],
      },
    ],
    side: 'left',
    features: [
      { title: 'Drewniana listwa', text: 'Biegnie wokół całego narożnika i ociepla jasną tkaninę.' },
      { title: 'Ładny z każdej strony', text: 'Plecy są wykończone tak samo jak przód, więc może stać na środku pokoju.' },
      { title: 'Wysokie nóżki', text: 'Odsłaniają podłogę i ułatwiają odkurzanie.' },
    ],
    description: 'Crema ma w sobie skandynawski spokój: jasną tkaninę, drewno i miękkie, zaokrąglone boki. Dobrze wygląda z każdej strony.',
    specs: [{ label: 'Wykończenie', value: 'drewniana listwa' }, { label: 'Nóżki', value: 'czarne' }],
    sortOrder: 25,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'naroznik-altezza-2',
    stem: 'altezza-2',
    category: 'narozniki',
    title: 'Narożnik Altezza 2',
    shortDescription: 'Głębokie pikowanie, zagłówki i otwarty bok. Duży narożnik do odpoczynku, w kolorze petrol.',
    price: 6290,
    colors: [
      {
        name: 'Petrol',
        swatch: '#10465A',
        shots: [[1, 'widok pod kątem'], [2, 'z podniesionymi zagłówkami'], [3, 'zbliżenie otwartego boku'], [4, 'zbliżenie siedziska z boku'], [5, 'zbliżenie podłokietnika i zagłówka'], [6, 'zbliżenie nóżek']],
      },
    ],
    side: 'right',
    features: [HEADRESTS, { title: 'Głębokie pikowanie', text: 'Miękkie, wypukłe kwadraty na całym siedzisku.' }, { title: 'Otwarty bok', text: 'Szeroki koniec bez podłokietnika, idealny do leżenia.' }],
    description: 'Altezza 2 to narożnik do prawdziwego odpoczynku. Siedzisko jest miękkie i głęboko pikowane, a całość unosi się na smukłych nóżkach.',
    specs: [{ label: 'Funkcja spania', value: 'nie' }, { label: 'Zagłówki', value: 'regulowane' }, { label: 'Nóżki', value: 'czarne, metalowe' }],
    sortOrder: 26,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'naroznik-corallo',
    stem: 'corallo',
    category: 'narozniki',
    title: 'Narożnik Corallo ze sztruksu',
    shortDescription: 'Koralowy sztruks i prosta bryła z dużym szezlongiem. Miękki, niski i bardzo przytulny.',
    price: 5190,
    colors: [
      {
        name: 'Koralowy',
        swatch: '#A9524E',
        shots: [[1, 'widok z przodu'], [2, 'widok pod kątem'], [3, 'widok od strony szezlonga'], [4, 'widok z boku'], [5, 'zbliżenie sztruksu'], [6, 'zbliżenie szezlonga']],
      },
    ],
    side: 'right',
    features: [
      { title: 'Miękki sztruks', text: 'Prążkowana tkanina jest przyjemna w dotyku i nadaje wnętrzu ciepła.' },
      { title: 'Duży szezlong', text: 'Wyciągasz nogi albo kładziesz się w całości.' },
      { title: 'Przeszycia na krawędziach', text: 'Podkreślają prostą bryłę.' },
    ],
    description: 'Corallo jest niski, szeroki i miękki. To narożnik do filmów, drzemek i leniwych niedziel, a jego kolor wystarczy za całą dekorację pokoju.',
    specs: [{ label: 'Nóżki', value: 'bez nóżek' }],
    sortOrder: 27,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'naroznik-basalto',
    stem: 'basalto',
    category: 'narozniki',
    title: 'Narożnik Basalto',
    shortDescription: 'Grafitowy narożnik o prostych liniach, z bardzo dużym szezlongiem. Stoi nisko, bez nóżek.',
    price: 5290,
    colors: [
      { name: 'Grafitowy', swatch: '#3C3C3D', shots: [[1, 'widok z przodu'], [2, 'widok pod kątem'], [3, 'widok od strony szezlonga'], [4, 'zbliżenie siedziska i przeszyć'], [5, 'zbliżenie szezlonga']] },
    ],
    side: 'right',
    features: [
      { title: 'Bardzo duży szezlong', text: 'Miejsce, w którym odpoczywa się na leżąco.' },
      { title: 'Prosta bryła', text: 'Bez ozdób i bez nóżek, pasuje do nowoczesnych wnętrz.' },
      { title: 'Luźne poduchy oparcia', text: 'Możesz je poprawić albo przełożyć tak, jak Ci wygodnie.' },
    ],
    description: 'Basalto nie rywalizuje z resztą salonu, tylko daje mu solidną podstawę. Ciemna tkanina i proste linie dobrze wyglądają obok drewna, betonu i bieli.',
    specs: [{ label: 'Nóżki', value: 'bez nóżek' }],
    sortOrder: 28,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'naroznik-notte',
    stem: 'notte',
    category: 'narozniki',
    title: 'Narożnik Notte',
    shortDescription: 'Czarny welur w głębokich, miękkich pikowaniach. Zagłówki podnosisz, a na szezlongu wyciągasz nogi.',
    price: 5590,
    colors: [{ name: 'Czarny', swatch: '#26272D', shots: [[1, 'z opuszczonymi zagłówkami'], [2, 'z podniesionymi zagłówkami'], [3, 'zbliżenie pikowanego siedziska'], [4, 'zbliżenie szezlonga']] }],
    side: 'right',
    features: [HEADRESTS, { title: 'Bardzo miękkie pikowanie', text: 'Duże, wypukłe poduchy na całym siedzisku.' }, { title: 'Szezlong', text: 'Miejsce, w którym można wyciągnąć nogi.' }],
    description: 'Notte jest ciemny, miękki i efektowny. Głębokie pikowania dają wrażenie, że siedzisz w środku mebla, a nie na nim.',
    specs: [{ label: 'Zagłówki', value: 'regulowane' }],
    sortOrder: 29,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'naroznik-oceano',
    stem: 'oceano',
    category: 'narozniki',
    title: 'Narożnik Oceano',
    shortDescription: 'Kobaltowy narożnik z wysokim, regulowanym oparciem i otwartym bokiem.',
    price: 4790,
    colors: [{ name: 'Kobaltowy', swatch: '#1E3A6B', shots: [[1, 'widok pod kątem'], [2, 'zbliżenie pikowanego oparcia'], [3, 'zbliżenie nóżek']] }],
    side: 'right',
    features: [HEADRESTS, { title: 'Pikowane siedzisko i oparcie', text: 'Miękkie kwadraty na każdej powierzchni, na której siadasz.' }, { title: 'Otwarty bok', text: 'Wygodnie się na nim położyć albo usiąść z boku.' }],
    description: 'Oceano daje dobre podparcie pleców i głowy, więc sprawdzi się przy długim oglądaniu. Intensywny granat ożywia jasne wnętrza.',
    specs: [{ label: 'Zagłówki', value: 'regulowane' }, { label: 'Nóżki', value: 'czarne' }],
    sortOrder: 30,
    matches: CORNER_MATCHES,
  }),
  model({
    slug: 'naroznik-modulo-soft',
    stem: 'modulo',
    category: 'narozniki',
    title: 'Narożnik Modulo Soft z pufą',
    shortDescription: 'Szenilowy narożnik z dużą pufą i luźnymi poduszkami w komplecie. Układasz go tak, jak chcesz odpoczywać.',
    price: 6490,
    colors: [{ name: 'Grafitowy melanż', swatch: '#5B656C', shots: [[1, 'narożnik z pufą i poduszkami'], [14, 'widok od strony boku, pufa z przodu'], [15, 'widok z góry, pufa z przodu'], [2, 'zbliżenie siedziska i poduszek'], [3, 'zbliżenie pufy']] }],
    side: 'left',
    features: [
      { title: 'Duża pufa w komplecie', text: 'Podnóżek, dodatkowe miejsce albo przedłużenie siedziska.' },
      { title: 'Luźne poduszki', text: 'Rozkładasz je tam, gdzie akurat siedzisz.' },
      { title: 'Miękki szenil', text: 'Tkanina o żywej, cieniowanej powierzchni.' },
    ],
    description: 'Modulo Soft jest niski, szeroki i swobodny. Pufę dosuwasz do siedziska i powstaje wielkie miejsce do leżenia, a gdy przychodzą goście, siada na niej ktoś jeszcze.',
    specs: [{ label: 'Pufa', value: 'w komplecie' }, { label: 'Poduszki', value: 'w komplecie' }, { label: 'Nóżki', value: 'bez nóżek' }],
    sortOrder: 31,
    matches: ['stoliki-kawowe-ask'],
  }),
  model({
    slug: 'naroznik-ambra',
    stem: 'ambra',
    category: 'narozniki',
    title: 'Narożnik Ambra',
    shortDescription: 'Niski, szeroki narożnik w ciepłym, bursztynowym kolorze. Luźne poduchy układasz tak, jak chcesz odpoczywać.',
    price: 6990,
    colors: [{ name: 'Bursztynowy', swatch: '#C97C32', shots: [[1, 'widok pod kątem']] }],
    side: 'right',
    features: [
      { title: 'Luźne poduchy', text: 'Przesuwasz je tam, gdzie akurat siedzisz.' },
      { title: 'Otwarty koniec', text: 'Z prawej strony nie ma boku, więc wygodnie się położysz i wyciągniesz nogi.' },
      { title: 'Szeroki, niski bok', text: 'Oprzesz na nim rękę albo odłożysz książkę.' },
    ],
    description: 'Ambra jest niska, prosta i bardzo szeroka. Stoi na cofniętym, czarnym cokole, więc wygląda, jakby unosiła się nad podłogą. Ciepły, bursztynowy kolor sam wystarczy za ozdobę salonu.',
    specs: [{ label: 'Poduszki', value: 'luźne' }, { label: 'Podstawa', value: 'czarny cokół' }, VISUALS],
    sortOrder: 59,
    matches: ['stoliki-kawowe-ask'],
  }),

  // --- Łóżka ---
  model({
    slug: 'lozko-duetto',
    stem: 'duetto',
    category: 'lozka',
    title: 'Łóżko tapicerowane Duetto',
    shortDescription: 'Dwie tkaniny w jednym łóżku: jasny zagłówek i cztery grafitowe wałki. Gruba, miękka rama dookoła.',
    price: 3290,
    colors: [{ name: 'Beżowy i grafitowy', swatch: '#C9B8A4', shots: [[1, 'widok pod kątem'], [2, 'widok z przodu'], [3, 'ustawione w sypialni']] }],
    features: [
      { title: 'Zagłówek z dwóch części', text: 'Gładka, jasna część łączy się z pionowymi, grafitowymi wałkami.' },
      { title: 'Miękka rama', text: 'Gruba i zaokrąglona, bez ostrych krawędzi.' },
      { title: 'Niskie, czarne nóżki', text: 'Prawie ich nie widać, więc łóżko wygląda lekko.' },
    ],
    description: 'Duetto łączy dwie tkaniny i dwa kształty. Zagłówek jest szerszy od materaca, a jego grafitowa część przyciąga wzrok od progu. Materac i pościel ze zdjęcia dobierasz osobno.',
    specs: [NO_MATTRESS, { label: 'Zagłówek', value: 'dwie tkaniny' }, { label: 'Nóżki', value: 'niskie, czarne' }, VISUALS],
    sortOrder: 60,
  }),
  model({
    slug: 'lozko-savona',
    stem: 'savona',
    category: 'lozka',
    title: 'Łóżko tapicerowane Savona z pojemnikiem',
    shortDescription: 'Beżowe łóżko z zagłówkiem w ramie i dużym pojemnikiem pod całym stelażem.',
    price: 2490,
    colors: [
      { name: 'Beżowy', swatch: '#B4A58D', shots: [[1, 'widok pod kątem'], [2, 'widok z drugiej strony'], [3, 'z podniesionym stelażem i otwartym pojemnikiem'], [4, 'zbliżenie zagłówka'], [5, 'zbliżenie stelaża z listew']] },
    ],
    features: [
      { title: 'Pojemnik pod całym łóżkiem', text: 'Stelaż unosi się na podnośnikach, a w środku zmieszczą się kołdry i walizki.' },
      { title: 'Zagłówek w ramie', text: 'Pionowe panele z miękkim obramowaniem.' },
      { title: 'Stelaż z listew', text: 'Sprężyste listwy podpierają materac na całej długości.' },
    ],
    description: 'Savona porządkuje sypialnię: jest prosta, jasna i chowa w sobie mnóstwo rzeczy. Materac dobierasz osobno, tak jak lubisz spać.',
    specs: [NO_MATTRESS, { label: 'Pojemnik na pościel', value: 'tak, na podnośnikach' }, { label: 'Stelaż', value: 'z listew, w komplecie' }],
    sortOrder: 32,
  }),
  model({
    slug: 'lozko-ravenna',
    stem: 'ravenna',
    category: 'lozka',
    title: 'Łóżko tapicerowane Ravenna',
    shortDescription: 'Grafitowe łóżko z pionowymi panelami na zagłówku i z przodu.',
    price: 2290,
    colors: [{ name: 'Grafitowy', swatch: '#4B4746', shots: [[1, 'widok pod kątem'], [2, 'widok pod kątem z bliska'], [3, 'zbliżenie przodu i materaca'], [4, 'zbliżenie paneli przy podłodze']] }],
    features: [
      { title: 'Panele z przodu i na zagłówku', text: 'Ten sam rytm przeszyć z obu stron łóżka.' },
      { title: 'Miękki zagłówek', text: 'Wygodnie się o niego oprzeć przy książce.' },
      { title: 'Ciemny, spokojny kolor', text: 'Dobrze wygląda z drewnem i jasną pościelą.' },
    ],
    description: 'Ravenna ma prostą ramę i równe, pionowe panele. Pasuje do sypialni, w których ma być spokojnie i ciepło. Materac ze zdjęcia dobierasz osobno.',
    specs: [NO_MATTRESS],
    sortOrder: 33,
  }),
  model({
    slug: 'lozko-quadro',
    stem: 'quadro',
    category: 'lozka',
    title: 'Łóżko tapicerowane Quadro',
    shortDescription: 'Prawie czarny granat i zagłówek z dużych, miękkich kwadratów.',
    price: 2090,
    colors: [{ name: 'Granatowoczarny', swatch: '#181B2B', shots: [[1, 'widok pod kątem'], [2, 'zbliżenie zagłówka w kwadraty'], [3, 'zbliżenie krawędzi ramy']] }],
    features: [
      { title: 'Zagłówek w kwadraty', text: 'Duże, miękkie pola zamiast drobnych pikowań.' },
      { title: 'Gładka rama', text: 'Bez ozdób, więc łatwo ją odkurzyć i dopasować do reszty sypialni.' },
    ],
    description: 'Quadro jest dla tych, którzy lubią ciemne, eleganckie sypialnie. Zagłówek jest prosty, a mimo to od razu przyciąga wzrok. Materac ze zdjęcia dobierasz osobno.',
    specs: [NO_MATTRESS],
    sortOrder: 34,
  }),
  model({
    slug: 'lozko-cremona',
    stem: 'cremona',
    category: 'lozka',
    title: 'Łóżko tapicerowane Cremona',
    shortDescription: 'Ciepły beż i wysoki zagłówek z pionowymi panelami. Delikatne łóżko do jasnej sypialni.',
    price: 1990,
    colors: [{ name: 'Beżoworóżowy', swatch: '#A58F82', shots: [[1, 'widok pod kątem'], [2, 'zbliżenie zagłówka'], [3, 'zbliżenie boku i stelaża']] }],
    features: [
      { title: 'Pionowe panele', text: 'Optycznie podwyższają zagłówek i porządkują ścianę za łóżkiem.' },
      { title: 'Stelaż z listew', text: 'Sprężyste listwy podpierają materac na całej długości.' },
    ],
    description: 'Cremona ma ciepły, neutralny kolor, który pasuje do drewna, bieli i lnu. Gładka rama podkreśla prosty zagłówek.',
    specs: [NO_MATTRESS, { label: 'Stelaż', value: 'z listew, w komplecie' }],
    sortOrder: 35,
  }),

  // --- Fotele ---
  model({
    slug: 'fotel-varsovia',
    stem: 'varsovia',
    category: 'fotele',
    title: 'Fotel Varsovia w stylu lat 60.',
    shortDescription: 'Drewniana rama, skośne nogi i turkusowy welur. Fotel, który pamiętasz z domu dziadków, w nowym wydaniu.',
    price: 1190,
    colors: [
      { name: 'Turkusowy', swatch: '#3F8089', shots: [[11, 'widok pod kątem'], [12, 'widok z drugiej strony'], [13, 'widok z góry'], [14, 'widok z tyłu'], [5, 'zbliżenie drewnianego podłokietnika'], [6, 'zbliżenie siedziska']] },
    ],
    features: [
      { title: 'Drewniane podłokietniki', text: 'Gładkie i szerokie, zmieści się na nich kubek z kawą.' },
      { title: 'Odchylone oparcie', text: 'Siedzi się w nim głęboko i swobodnie.' },
      { title: 'Ładny z każdej strony', text: 'Tył też jest obity, więc fotel może stać na środku pokoju.' },
    ],
    description: 'Varsovia nawiązuje do polskich foteli z lat 60. Lekka drewniana rama i kolorowa tkanina pasują zarówno do starej kamienicy, jak i do nowego mieszkania.',
    specs: [{ label: 'Rama', value: 'drewniana' }],
    sortOrder: 36,
    matches: ['stolik-pomocniczy-ask'],
  }),
  model({
    slug: 'fotel-contessa',
    stem: 'contessa',
    category: 'fotele',
    title: 'Fotel uszak Contessa',
    shortDescription: 'Klasyczny uszak z pikowanym oparciem, błyszczącymi guzikami i złotymi nóżkami.',
    price: 1290,
    colors: [{ name: 'Pudrowy róż', swatch: '#C2968A', shots: [[11, 'widok pod kątem'], [2, 'zbliżenie poduszki i guzików'], [3, 'zbliżenie złotej nóżki']] }],
    features: [
      { title: 'Wysokie oparcie z uszami', text: 'Osłania od przeciągu i daje oparcie dla głowy.' },
      { title: 'Poduszka pod plecy', text: 'Mała, pikowana, w komplecie z fotelem.' },
      { title: 'Błyszczące guziki', text: 'Drobny detal, który widać z bliska.' },
    ],
    description: 'Contessa to fotel do czytania, karmienia dziecka i długich rozmów. Wysokie boki otulają, a złote nóżki dodają mu elegancji.',
    specs: [{ label: 'Poduszka', value: 'w komplecie' }, { label: 'Nóżki', value: 'złote' }],
    sortOrder: 37,
    matches: ['stolik-pomocniczy-ask', 'podnozek-falun'],
  }),
  model({
    slug: 'fotel-comodo',
    stem: 'comodo',
    category: 'fotele',
    title: 'Fotel relaks Comodo z podnóżkiem',
    shortDescription: 'Szeroki fotel z podnóżkiem, który wysuwa się spod siedziska, i z oparciem dla głowy.',
    price: 1990,
    colors: [{ name: 'Szaroniebieski', swatch: '#707783', shots: [[1, 'widok pod kątem'], [2, 'z wysuniętym podnóżkiem'], [3, 'zbliżenie siedziska'], [4, 'zbliżenie boku i nóżki']] }],
    features: [
      { title: 'Wysuwany podnóżek', text: 'Chowa się pod siedziskiem, więc nie zajmuje miejsca.' },
      { title: 'Oparcie dla głowy', text: 'Wysoki zagłówek podpiera głowę i kark.' },
      { title: 'Zaokrąglone boki', text: 'Szerokie i miękkie, wygodne pod łokcie.' },
    ],
    description: 'Comodo to fotel po ciężkim dniu. Siadasz, wysuwasz podnóżek i masz własne miejsce do odpoczynku, filmu albo drzemki.',
    specs: [{ label: 'Podnóżek', value: 'wysuwany' }],
    moving: true,
    sortOrder: 38,
    matches: ['stolik-pomocniczy-ask'],
  }),

  // --- Krzesła ---
  model({
    slug: 'krzeslo-trapani',
    stem: 'trapani',
    category: 'krzesla',
    title: 'Krzesło tapicerowane Trapani',
    shortDescription: 'Miękkie siedzisko pikowane w kwadraty i czarne drewniane nogi. Do jadalni i do biurka.',
    price: 429,
    colors: [
      { name: 'Szmaragdowy', swatch: '#1F6B5C', shots: [[11, 'widok pod kątem']] },
      { name: 'Różowy', swatch: '#D3807A', shots: [[12, 'widok pod kątem'], [3, 'zbliżenie pikowanego oparcia'], [4, 'zbliżenie siedziska i nóg']] },
    ],
    features: [
      { title: 'Pikowanie w kwadraty', text: 'Siedzisko i oparcie tworzą jedną, miękką całość.' },
      { title: 'Wygięte oparcie', text: 'Podpiera plecy także podczas długiej kolacji.' },
    ],
    description: 'Trapani wygląda jak mały fotel, a zajmuje tyle miejsca co krzesło. Pokazujemy je w dwóch kolorach, a tkaninę możesz też wybrać z próbnika.',
    specs: [{ label: 'Nogi', value: 'czarne, drewniane' }],
    sortOrder: 39,
    matches: CHAIR_MATCHES,
  }),
  model({
    slug: 'krzeslo-conca',
    stem: 'conca',
    category: 'krzesla',
    title: 'Krzesło tapicerowane Conca',
    shortDescription: 'Zaokrąglone oparcie, które otula plecy, i jasne drewniane nogi.',
    price: 549,
    colors: [{ name: 'Szary', swatch: '#78787B', shots: [[11, 'widok pod kątem'], [2, 'zbliżenie zaokrąglonego oparcia'], [3, 'zbliżenie siedziska i nóg']] }],
    features: [
      { title: 'Oparcie jak muszla', text: 'Obejmuje plecy z trzech stron, więc siedzi się jak w małym fotelu.' },
      { title: 'Jasne drewno', text: 'Naturalne nogi pasują do drewnianych stołów.' },
    ],
    description: 'Conca zachęca, żeby zostać przy stole dłużej. Miękkie, okrągłe oparcie jest wygodne, a szara tkanina pasuje do wszystkiego.',
    specs: [{ label: 'Nogi', value: 'jasne drewno' }],
    sortOrder: 40,
    matches: CHAIR_MATCHES,
  }),
  model({
    slug: 'krzeslo-regina',
    stem: 'regina',
    category: 'krzesla',
    title: 'Krzesło tapicerowane Regina',
    shortDescription: 'Granatowy welur, przeszycia w karo i białe nogi. Eleganckie krzesło do jadalni.',
    price: 479,
    colors: [{ name: 'Granatowy', swatch: '#17285F', shots: [[11, 'widok pod kątem'], [2, 'zbliżenie przeszyć w karo'], [3, 'zbliżenie siedziska i białych nóg']] }],
    features: [
      { title: 'Przeszycia w karo', text: 'Zdobią oparcie i trzymają jego kształt.' },
      { title: 'Białe nogi', text: 'Mocny kontrast z granatem, dobry do jasnych jadalni.' },
    ],
    description: 'Regina ma szerokie, miękkie siedzisko i lekko zaokrąglone oparcie. Kilka sztuk przy białym lub drewnianym stole wystarczy, żeby jadalnia nabrała charakteru.',
    specs: [{ label: 'Nogi', value: 'białe' }],
    sortOrder: 41,
    matches: CHAIR_MATCHES,
  }),
  model({
    slug: 'krzeslo-mezza',
    stem: 'mezza',
    category: 'krzesla',
    title: 'Krzesło Mezza',
    shortDescription: 'Lekkie krzesło z jasnego drewna, z oparciem w kształcie półksiężyca i ciemną tkaniną ze złotym wzorem.',
    price: 399,
    colors: [{ name: 'Granatowy ze złotym wzorem', swatch: '#18223F', shots: [[11, 'widok pod kątem'], [2, 'zbliżenie oparcia'], [3, 'zbliżenie siedziska']] }],
    features: [
      { title: 'Oparcie w kształcie półksiężyca', text: 'Podpiera plecy dokładnie tam, gdzie trzeba.' },
      { title: 'Lekka rama z drewna', text: 'Łatwo je przestawić i dosunąć do stołu.' },
    ],
    description: 'Mezza jest smukła i lekka, więc nie przytłoczy nawet małej kuchni. Tkanina ze złotym wzorem robi z niej ozdobę.',
    specs: [{ label: 'Rama', value: 'jasne drewno' }],
    sortOrder: 42,
    matches: CHAIR_MATCHES,
  }),
]

/** Prawdziwe zdjęcia łóżka Luna — mebel był już w panelu, brakowało mu tylko zdjęć. */
export const LUNA_COLOR = {
  name: 'Granatowy',
  swatch: '#1C3759',
  photos: [
    ...studioPhotos('luna', 'Łóżko tapicerowane Luna', 'Granatowy', true),
    { file: 'luna-01', alt: 'Łóżko tapicerowane Luna, granatowe: widok pod kątem' },
    { file: 'luna-02', alt: 'Łóżko tapicerowane Luna, granatowe: stelaż z listew, widok z góry' },
    { file: 'luna-03', alt: 'Łóżko tapicerowane Luna, granatowe: widok od strony boku' },
    { file: 'luna-plansza', alt: 'Łóżko tapicerowane Luna: widoki i detale na jednej planszy' },
  ],
}

export const LUNA_SLUG = 'lozko-luna-160x200'

/** Nowa kolejność przykładowych sof: za prawdziwymi. */
export const SAMPLE_SOFAS: Record<string, number> = {
  'sofa-rozkladana-bergen': 44,
  'sofa-rozkladana-lund': 45,
  'sofa-rozkladana-visby': 46,
  'sofa-dwuosobowa-arendal': 47,
  'sofa-trzyosobowa-halden': 48,
}
