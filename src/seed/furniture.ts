/**
 * Prawdziwe meble sklepu (dane startowe, wersja 7) — wybrane przez właściciela, na jego zdjęciach.
 *
 * Skąd są dane:
 *  - wymiary całego mebla, spanie i pojemnik podał właściciel; ceny też, a tam, gdzie ich nie było, ustalił je sklep
 *    (Monza XL, Modena Lux, Lunaro, Altezza, Grant, Luna) na wyraźne życzenie właściciela;
 *  - wymiary elementów (siedzisko, bok, nóżki, szezlong) są odczytane ze zdjęć, dlatego mają znacznik „orientacyjne”,
 *    a produkt zostaje oznaczony „do sprawdzenia”;
 *  - rodzaju i gęstości pianek nikt nie podał, więc tabela wypełnienia czeka pusta — sklep jej wtedy nie pokazuje.
 * Modele bez ceny, wymiarów albo zdjęć trafiają do panelu jako szkice i nie są widoczne w sklepie.
 */
import type { Product } from '@/payload-types'

import { CARE_FABRIC } from './catalog'

/** Czyszczenie mebli tapicerowanych — dla każdej tkaniny, bez obietnic zależnych od konkretnego materiału. */
export const CARE_UPHOLSTERY = [
  'Raz w tygodniu odkurz tkaninę miękką końcówką odkurzacza.',
  'Świeżą plamę od razu osusz białą ściereczką lub ręcznikiem papierowym. Dociskaj, nie pocieraj.',
  'Potem przetrzyj to miejsce ściereczką zwilżoną letnią wodą z odrobiną szarego mydła i zostaw do wyschnięcia.',
  'Każdy środek czyszczący wypróbuj najpierw w niewidocznym miejscu.',
  'Nie używaj wybielaczy, rozpuszczalników ani myjek parowych i nie susz tkaniny suszarką.',
].join('\n')

const KEEP_AWAY = 'Postaw mebel co najmniej 50 cm od grzejnika i chroń tkaninę przed ostrym słońcem.'
const CHECK_LEGS = 'Po pierwszym miesiącu sprawdź, czy nóżki są dobrze dokręcone.'
const FIRST_WEEKS = 'Przez pierwsze tygodnie nowy mebel może lekko pachnieć, a siedzisko dopasowuje się do domowników. To normalne.'

export const USAGE_SLEEPER = [
  'Ustaw mebel na równej podłodze, tak żeby każda nóżka stała stabilnie.',
  'Przed rozłożeniem odsuń stolik i dywan. Ciągnij za uchwyt obiema rękami, równo i bez szarpania.',
  'Nie siadaj na bokach, zagłówkach ani oparciu i nie skacz po siedzisku.',
  'Do pojemnika wkładaj suchą pościel i co jakiś czas go wietrz.',
  KEEP_AWAY,
  FIRST_WEEKS,
  CHECK_LEGS,
].join('\n')

const USAGE_BED = [
  'Ustaw łóżko na równej podłodze, tak żeby każda nóżka stała stabilnie.',
  'Rano odsłoń materac na kilkanaście minut, żeby odparował.',
  'Nie siadaj na zagłówku i nie przesuwaj łóżka, ciągnąc za zagłówek.',
  'Do pojemnika wkładaj suchą pościel i co jakiś czas go wietrz.',
  KEEP_AWAY,
  CHECK_LEGS,
].join('\n')

const USAGE_SEAT = [
  'Ustaw mebel na równej podłodze. Pod nóżki przyklej filcowe podkładki, jeśli stoi na panelach lub parkiecie.',
  'Przenoś go we dwie osoby albo podnoś — nie przesuwaj po podłodze.',
  'Nie siadaj na bokach ani oparciu.',
  KEEP_AWAY,
  CHECK_LEGS,
].join('\n')

/** „Użytkowanie” dla przykładowych produktów z danych startowych, według kategorii. */
export const USAGE_BY_CATEGORY: Record<string, string> = {
  sofy: USAGE_SLEEPER,
  narozniki: USAGE_SLEEPER,
  lozka: USAGE_BED,
  fotele: USAGE_SEAT,
  krzesla: USAGE_SEAT,
  pufy: USAGE_SEAT,
  lawki: USAGE_SEAT,
  materace: 'Połóż materac na stelażu z listwami albo na równej, przewiewnej podstawie.\nPo rozpakowaniu daj mu dobę, żeby wrócił do pełnej grubości.\nPrzy każdej zmianie pościeli zostaw go na chwilę odkrytego.',
  'stoliki-i-stoly': `Ustaw mebel na równej podłodze.\nNie siadaj na blacie.\n${CHECK_LEGS}`,
  'panele-scienne': 'Przed montażem sprawdź, czy ściana jest sucha i równa.\nNie montuj paneli tuż przy grzejniku ani kominku.',
  poduszki: 'Strzep poduszkę raz na kilka dni, żeby wypełnienie się nie zbiło.\nChroń tkaninę przed ostrym słońcem.',
}

/** Teksty o czyszczeniu z wcześniejszej wersji — tylko takie podmieniamy na pełniejsze. */
export const SHIPPED_CARE = new Set([CARE_FABRIC])

const SAFETY_SLEEPER = [
  'Podczas rozkładania i zamykania pojemnika uważaj na palce i nie pozwalaj dzieciom bawić się mechanizmem.',
  'Nie zbliżaj do mebla otwartego ognia ani żarzących się papierosów.',
].join('\n')
const SAFETY_BED = [
  'Przy otwieraniu i zamykaniu pojemnika trzymaj ręce z dala od podnośników i nie pozwalaj dzieciom bawić się mechanizmem.',
  'Nie zbliżaj do mebla otwartego ognia ani żarzących się papierosów.',
].join('\n')

type Photo = { file: string; alt: string }

export type Furniture = {
  slug: string
  category: 'sofy' | 'narozniki' | 'lozka'
  title: string
  shortDescription: string
  /** Brak ceny, wymiarów albo zdjęć = szkic w panelu, niewidoczny w sklepie. */
  price?: number
  color?: { name: string; swatch: string }
  photos: Photo[]
  views?: Array<{ label: string; caption: string; file: string }>
  dimensions?: NonNullable<Product['dimensions']>
  side?: 'left' | 'right'
  features: Array<{ title: string; text: string }>
  description: string
  specs: Array<{ label: string; value: string }>
  fillings?: Array<{ part: string; material: string }>
  materials?: string
  usage: string
  safety: string
  sortOrder: number
  matches?: string[]
}

/** Szkic staje się produktem dopiero z ceną, wymiarami i zdjęciem. */
export const isComplete = (item: Furniture): boolean => Boolean(item.price && item.dimensions?.width && item.dimensions.depth && item.photos.length > 0)

const HEADRESTS = { title: 'Regulowane zagłówki', text: 'Każdy podnosisz osobno: do czytania wyżej, do rozmowy niżej.' }
const CHAISE = { title: 'Szezlong', text: 'Miejsce, w którym można wyciągnąć nogi. Stronę wybierasz przy zamówieniu.' }

export const FURNITURE: Furniture[] = [
  {
    slug: 'naroznik-auris-max',
    category: 'narozniki',
    title: 'Narożnik rozkładany Auris Max',
    shortDescription: 'Narożnik z miejscem do spania 200 × 130 cm, dużym pojemnikiem w szezlongu i zagłówkami, które ustawiasz osobno.',
    price: 4500,
    color: { name: 'Musztardowy', swatch: '#BE7D1C' },
    photos: [
      { file: 'auris-max-01', alt: 'Narożnik Auris Max w kolorze musztardowym, widok pod kątem od strony boku' },
      { file: 'auris-max-03', alt: 'Narożnik Auris Max z podniesionymi zagłówkami, widok z przodu' },
      { file: 'auris-max-05', alt: 'Narożnik Auris Max rozłożony do spania, widok z przodu' },
      { file: 'auris-max-06', alt: 'Narożnik Auris Max z otwartym pojemnikiem na pościel w szezlongu' },
      { file: 'auris-max-07', alt: 'Zbliżenie boku narożnika Auris Max i drewnianej nóżki' },
      { file: 'auris-max-02', alt: 'Narożnik Auris Max z opuszczonymi zagłówkami, widok z przodu' },
      { file: 'auris-max-04', alt: 'Narożnik Auris Max z wysuniętą dolną częścią siedziska' },
    ],
    views: [
      { label: 'Narożnik', caption: 'Zagłówki opuszczone, szezlong po prawej.', file: 'auris-max-02' },
      { label: 'Zagłówki', caption: 'Każdy podnosisz osobno, zależnie od tego, jak siedzisz.', file: 'auris-max-03' },
      { label: 'Wysuwanie', caption: 'Dolna część wyjeżdża spod siedziska na kółkach.', file: 'auris-max-04' },
      { label: 'Spanie', caption: 'Unosisz ją za uchwyt do poziomu siedziska: 200 × 130 cm.', file: 'auris-max-05' },
      { label: 'Pojemnik', caption: 'Siedzisko szezlonga unosi się na podnośnikach.', file: 'auris-max-06' },
    ],
    dimensions: {
      width: 280,
      depth: 200,
      height: 100,
      sleepWidth: 200,
      sleepLength: 130,
      seatHeight: 45,
      bodyDepth: 100,
      chaiseWidth: 105,
      armWidth: 25,
      armHeight: 65,
      legHeight: 12,
      approximate: true,
    },
    side: 'right',
    features: [
      { title: 'Spanie 200 × 130 cm', text: 'Wysuwasz dolną część spod siedziska i unosisz ją do góry. Bez zdejmowania poduch.' },
      { title: 'Pojemnik na pościel', text: 'Całe siedzisko szezlonga unosi się na podnośnikach. W środku mieści się pościel i koce.' },
      HEADRESTS,
      CHAISE,
    ],
    description: `Auris Max to duży narożnik na co dzień i dla gości. Ma szezlong do wyciągnięcia nóg, miękko zaokrąglony bok i zagłówki, które podnosisz, kiedy chcesz oprzeć głowę.

Wieczorem wysuwasz dolną część siedziska i masz miejsce do spania. Pościel chowasz w szezlongu, pod siedziskiem na podnośnikach.

Na zdjęciach narożnik jest w kolorze musztardowym, na nóżkach z jasnego drewna.`,
    specs: [
      { label: 'Funkcja spania', value: 'tak, 200 × 130 cm' },
      { label: 'Pojemnik na pościel', value: 'tak, w szezlongu' },
      { label: 'Zagłówki', value: 'regulowane' },
      { label: 'Nóżki', value: 'drewniane, jasne' },
    ],
    usage: USAGE_SLEEPER,
    safety: SAFETY_SLEEPER,
    sortOrder: 1,
    matches: ['stoliki-kawowe-ask', 'pufa-voss', 'fotel-aarhus', 'poduszki-dekoracyjne-hygge'],
  },
  {
    slug: 'naroznik-velaro-grand',
    category: 'narozniki',
    title: 'Narożnik rozkładany Velaro Grand',
    shortDescription: 'Jasny narożnik na smukłych czarnych nóżkach, z miejscem do spania, pojemnikiem na pościel i regulowanymi zagłówkami.',
    price: 5500,
    color: { name: 'Jasnoszary', swatch: '#CDD0CF' },
    photos: [
      { file: 'velaro-grand-01', alt: 'Narożnik Velaro Grand w kolorze jasnoszarym, widok pod kątem' },
      { file: 'velaro-grand-02', alt: 'Narożnik Velaro Grand w kolorze jasnoszarym, widok z przodu' },
    ],
    dimensions: {
      width: 280,
      depth: 200,
      height: 100,
      sleepWidth: 200,
      sleepLength: 130,
      seatHeight: 43,
      bodyDepth: 100,
      chaiseWidth: 100,
      armWidth: 35,
      armHeight: 60,
      legHeight: 10,
      approximate: true,
    },
    side: 'left',
    features: [
      { title: 'Spanie 200 × 130 cm', text: 'Siedzisko rozkłada się w miejsce do spania dla gości albo na co dzień.' },
      { title: 'Pojemnik na pościel', text: 'Kołdra i poduszki mają swoje miejsce w środku mebla.' },
      HEADRESTS,
      CHAISE,
    ],
    description: `Velaro Grand to jasny, spokojny narożnik do dużego salonu. Proste poduchy, szeroki, miękko zaokrąglony bok i smukłe czarne nóżki sprawiają, że mimo rozmiaru wygląda lekko.

Zagłówki podnosisz osobno, a siedzisko rozkładasz do spania. Pościel chowasz w pojemniku.

Na zdjęciach narożnik jest w kolorze jasnoszarym, z szezlongiem po lewej stronie.`,
    specs: [
      { label: 'Funkcja spania', value: 'tak, 200 × 130 cm' },
      { label: 'Pojemnik na pościel', value: 'tak' },
      { label: 'Zagłówki', value: 'regulowane' },
      { label: 'Nóżki', value: 'czarne' },
    ],
    usage: USAGE_SLEEPER,
    safety: SAFETY_SLEEPER,
    sortOrder: 2,
    matches: ['stoliki-kawowe-ask', 'fotel-malmo', 'pufa-tromso', 'poduszki-dekoracyjne-magic-velvet'],
  },
  {
    slug: 'naroznik-torino-max',
    category: 'narozniki',
    title: 'Narożnik rozkładany Torino Max',
    shortDescription: 'Miękko pikowany narożnik z miejscem do spania 200 × 130 cm, pojemnikiem na pościel i regulowanymi zagłówkami.',
    price: 5800,
    color: { name: 'Ciemnoszary melanż', swatch: '#5E6066' },
    photos: [
      { file: 'torino-max-01', alt: 'Narożnik Torino Max w ciemnoszarym melanżu, widok pod kątem' },
      { file: 'torino-max-03', alt: 'Narożnik Torino Max rozłożony do spania' },
      { file: 'torino-max-02', alt: 'Narożnik Torino Max z wysuniętą dolną częścią siedziska' },
    ],
    views: [
      { label: 'Narożnik', caption: 'Szezlong po lewej, dwa zagłówki podniesione.', file: 'torino-max-01' },
      { label: 'Wysuwanie', caption: 'Dolna część wyjeżdża spod siedziska na kółkach.', file: 'torino-max-02' },
      { label: 'Spanie', caption: 'Unosisz ją za uchwyt do poziomu siedziska: 200 × 130 cm.', file: 'torino-max-03' },
    ],
    dimensions: {
      width: 270,
      depth: 200,
      height: 100,
      sleepWidth: 200,
      sleepLength: 130,
      seatHeight: 43,
      bodyDepth: 100,
      chaiseWidth: 100,
      armWidth: 35,
      armHeight: 60,
      legHeight: 10,
      approximate: true,
    },
    side: 'left',
    features: [
      { title: 'Spanie 200 × 130 cm', text: 'Wysuwasz dolną część spod siedziska i unosisz ją za uchwyt. Bez zdejmowania poduch.' },
      { title: 'Pikowane siedzisko', text: 'Delikatne pikowanie trzyma poduchy na miejscu i dobrze wygląda także po całym dniu.' },
      { title: 'Pojemnik na pościel', text: 'Kołdra i poduszki mają swoje miejsce w środku mebla.' },
      HEADRESTS,
    ],
    description: `Torino Max ma miękko pikowane siedzisko i oparcia, szeroki bok i czarne nóżki. Ciemnoszary melanż dobrze znosi codzienność: okruszki i drobne ślady mniej rzucają się na nim w oczy.

Zagłówki podnosisz osobno. Na noc wysuwasz dolną część siedziska i unosisz ją za uchwyt, a pościel wyjmujesz z pojemnika.

Na zdjęciach szezlong jest po lewej stronie.`,
    specs: [
      { label: 'Funkcja spania', value: 'tak, 200 × 130 cm' },
      { label: 'Pojemnik na pościel', value: 'tak' },
      { label: 'Zagłówki', value: 'regulowane' },
      { label: 'Nóżki', value: 'czarne' },
    ],
    usage: USAGE_SLEEPER,
    safety: SAFETY_SLEEPER,
    sortOrder: 3,
    matches: ['stoliki-kawowe-ask', 'fotel-uszak-falun', 'pufa-voss', 'poduszki-dekoracyjne-hygge'],
  },

  // --- Szkice (brakuje wymiarów albo zdjęć) i Modena Lux, która ma już komplet ---
  {
    slug: 'naroznik-monza-xl',
    category: 'narozniki',
    title: 'Narożnik Monza XL',
    shortDescription: 'Głęboki, pikowany narożnik z regulowanymi zagłówkami, na smukłych czarnych nóżkach.',
    price: 5200,
    color: { name: 'Granatowy', swatch: '#123B6B' },
    photos: [
      { file: 'monza-xl-01', alt: 'Narożnik Monza XL w kolorze granatowym, widok pod kątem' },
      { file: 'monza-xl-03', alt: 'Narożnik Monza XL z podniesionymi zagłówkami, widok z przodu' },
      { file: 'monza-xl-02', alt: 'Narożnik Monza XL z opuszczonymi zagłówkami, widok z przodu' },
      { file: 'monza-xl-04', alt: 'Zbliżenie pikowanego siedziska narożnika Monza XL' },
    ],
    views: [
      { label: 'Zagłówki niżej', caption: 'Niska, spokojna linia na co dzień.', file: 'monza-xl-02' },
      { label: 'Zagłówki wyżej', caption: 'Każdy podnosisz osobno.', file: 'monza-xl-03' },
    ],
    side: 'right',
    features: [{ title: 'Pikowane siedzisko', text: 'Duże, miękkie kwadraty pikowania na całym siedzisku i szezlongu.' }, HEADRESTS, CHAISE],
    description: `Monza XL to rozłożysty narożnik z miękkim, pikowanym siedziskiem. Zagłówki podnosisz osobno, a smukłe czarne nóżki dodają mu lekkości.

Na zdjęciach narożnik jest w kolorze granatowym, z szezlongiem po prawej stronie.`,
    specs: [
      { label: 'Zagłówki', value: 'regulowane' },
      { label: 'Nóżki', value: 'czarne' },
    ],
    usage: USAGE_SLEEPER,
    safety: SAFETY_SLEEPER,
    sortOrder: 4,
  },
  {
    slug: 'naroznik-bergamo-xl',
    category: 'narozniki',
    title: 'Narożnik rozkładany Bergamo XL',
    shortDescription: 'Pikowany narożnik w kontrastowych kolorach, z funkcją spania, pojemnikiem na pościel i dwiema pufami w boku.',
    price: 4800,
    color: { name: 'Grafit i biel', swatch: '#45444B' },
    photos: [
      { file: 'bergamo-xl-01', alt: 'Narożnik Bergamo XL w graficie z białymi pasami, z pufami schowanymi w boku' },
      { file: 'bergamo-xl-03', alt: 'Narożnik Bergamo XL rozłożony do spania' },
      { file: 'bergamo-xl-02', alt: 'Narożnik Bergamo XL z podniesionym bokiem, widok z przodu' },
    ],
    views: [
      { label: 'Narożnik', caption: 'Zagłówki i bok ustawiasz tak, jak lubisz.', file: 'bergamo-xl-02' },
      { label: 'Spanie', caption: 'Siedzisko wysuwasz za pętlę i unosisz do góry.', file: 'bergamo-xl-03' },
    ],
    side: 'left',
    features: [
      { title: 'Dwie pufy w boku', text: 'Wysuwasz je, gdy przychodzą goście, a potem chowasz z powrotem.' },
      { title: 'Pojemnik na pościel', text: 'Kołdra i poduszki mają swoje miejsce w środku mebla.' },
      HEADRESTS,
      { title: 'Ruchomy bok', text: 'Górę boku podnosisz i opuszczasz, żeby wygodnie oprzeć rękę albo głowę.' },
    ],
    description: `Bergamo XL łączy ciemne, pikowane siedzisko z jasnymi pasami. W boku mieszczą się dwie pufy, a górną część boku można podnieść.

Na noc rozkładasz siedzisko, a pościel chowasz w pojemniku.`,
    specs: [
      { label: 'Funkcja spania', value: 'tak' },
      { label: 'Pojemnik na pościel', value: 'tak' },
      { label: 'Zagłówki', value: 'regulowane' },
    ],
    usage: USAGE_SLEEPER,
    safety: SAFETY_SLEEPER,
    sortOrder: 5,
  },
  {
    slug: 'naroznik-modena-lux',
    category: 'narozniki',
    title: 'Narożnik Modena Lux',
    shortDescription: 'Bardzo duży narożnik do wypoczynku, 320 × 320 cm, z prostym bokiem i regulowanymi zagłówkami.',
    price: 6900,
    color: { name: 'Szarobeżowy', swatch: '#A8A399' },
    photos: [
      { file: 'modena-lux-01', alt: 'Narożnik Modena Lux w kolorze szarobeżowym, widok pod kątem' },
      { file: 'modena-lux-02', alt: 'Narożnik Modena Lux z podniesionymi zagłówkami, widok pod kątem' },
      { file: 'modena-lux-03', alt: 'Narożnik Modena Lux, widok z przodu' },
      { file: 'modena-lux-04', alt: 'Narożnik Modena Lux z dostawioną pufą, widok z przodu' },
    ],
    views: [
      { label: 'Narożnik', caption: 'Szezlong po lewej, prosty bok po prawej.', file: 'modena-lux-03' },
      { label: 'Z pufą', caption: 'Dostawiona pufa daje drugie miejsce do wyciągnięcia nóg.', file: 'modena-lux-04' },
    ],
    dimensions: { width: 320, depth: 320, height: 100, legHeight: 13 },
    side: 'left',
    features: [{ title: 'Miejsce dla całej rodziny', text: 'Dwa ramiona po 320 cm: każdy znajdzie swój kąt.' }, HEADRESTS, CHAISE],
    description: `Modena Lux to duży narożnik do wypoczynku, bez funkcji spania. Ma proste, spokojne kształty, regulowane zagłówki i czarne, prostokątne nóżki.

Na zdjęciach narożnik jest w kolorze szarobeżowym.`,
    specs: [
      { label: 'Funkcja spania', value: 'nie' },
      { label: 'Pojemnik na pościel', value: 'nie' },
      { label: 'Zagłówki', value: 'regulowane' },
      { label: 'Nóżki', value: 'czarne, 13 cm' },
    ],
    usage: USAGE_SLEEPER.split('\n')
      .filter((line) => !/rozłożeniem|pojemnika/.test(line))
      .join('\n'),
    safety: 'Nie zbliżaj do mebla otwartego ognia ani żarzących się papierosów.',
    sortOrder: 6,
  },
  {
    slug: 'naroznik-lunaro',
    category: 'narozniki',
    title: 'Narożnik Lunaro',
    shortDescription: 'Symetryczny narożnik z drewnianą listwą przy podstawie i smukłymi czarnymi nóżkami.',
    price: 5400,
    color: { name: 'Szaroniebieski', swatch: '#A9B4B4' },
    photos: [{ file: 'lunaro-01', alt: 'Narożnik Lunaro w kolorze szaroniebieskim z zielonymi poduszkami' }],
    features: [{ title: 'Drewniana listwa', text: 'Jasne drewno biegnie dookoła podstawy i ociepla cały mebel.' }],
    description: 'Lunaro to narożnik o dwóch równych ramionach. Jasna listwa z drewna biegnie dookoła podstawy, a całość stoi na smukłych czarnych nóżkach.',
    specs: [{ label: 'Nóżki', value: 'czarne' }],
    usage: USAGE_SLEEPER.split('\n')
      .filter((line) => !/rozłożeniem|pojemnika/.test(line))
      .join('\n'),
    safety: 'Nie zbliżaj do mebla otwartego ognia ani żarzących się papierosów.',
    sortOrder: 7,
  },
  {
    slug: 'sofa-altezza',
    category: 'sofy',
    title: 'Sofa rozkładana Altezza',
    shortDescription: 'Sofa z miejscem do spania 200 × 140 cm i miękkim, sprężystym siedziskiem.',
    price: 2990,
    photos: [],
    dimensions: { width: 240, depth: 95, height: 90, seatHeight: 45, seatDepth: 55, sleepWidth: 200, sleepLength: 140 },
    features: [{ title: 'Spanie 200 × 140 cm', text: 'Rozkładasz ją w wygodne miejsce do spania dla dwóch osób.' }],
    description: 'Altezza to rozkładana sofa do salonu. W siedzisku ma sprężynę falistą i piankę wysokoelastyczną, dlatego jest miękka, ale dobrze podpiera.',
    specs: [{ label: 'Funkcja spania', value: 'tak, 200 × 140 cm' }],
    fillings: [
      { part: 'Siedzisko', material: 'sprężyna falista' },
      { part: 'Siedzisko', material: 'pianka wysokoelastyczna HR' },
    ],
    usage: USAGE_SLEEPER.split('\n')
      .filter((line) => !/pojemnika/.test(line))
      .join('\n'),
    safety: SAFETY_SLEEPER,
    sortOrder: 8,
  },
  {
    slug: 'sofa-grant',
    category: 'sofy',
    title: 'Sofa rozkładana Grant',
    shortDescription: 'Sofa do codziennego spania, 200 × 140 cm, z pojemnikiem na pościel.',
    price: 2790,
    photos: [],
    dimensions: { width: 230, depth: 93, height: 90, seatHeight: 45, seatDepth: 55, sleepWidth: 200, sleepLength: 140 },
    features: [
      { title: 'Spanie 200 × 140 cm', text: 'Miejsce do spania, z którego można korzystać na co dzień.' },
      { title: 'Pojemnik na pościel', text: 'Kołdra i poduszki mają swoje miejsce w środku sofy.' },
    ],
    description: 'Grant to rozkładana sofa do codziennego spania. Ma pojemnik na pościel i stelaż z drewna i sklejki.',
    specs: [
      { label: 'Funkcja spania', value: 'tak, 200 × 140 cm' },
      { label: 'Pojemnik na pościel', value: 'tak' },
    ],
    materials: 'Stelaż: lite drewno i sklejka.',
    usage: USAGE_SLEEPER,
    safety: SAFETY_SLEEPER,
    sortOrder: 9,
  },
  {
    slug: 'lozko-luna-160x200',
    category: 'lozka',
    title: 'Łóżko tapicerowane Luna 160×200',
    shortDescription: 'Łóżko pod materac 160 × 200 cm, z miękkim zagłówkiem i pojemnikiem na pościel na podnośnikach. Bez materaca.',
    price: 2190,
    photos: [],
    dimensions: { width: 175, depth: 215, height: 110, sleepWidth: 160, sleepLength: 200 },
    features: [
      { title: 'Pojemnik na podnośnikach', text: 'Podnośniki pomagają unieść stelaż z materacem i masz dostęp do całego wnętrza łóżka.' },
      { title: 'Miękki zagłówek', text: 'Ma 110 cm wysokości, więc wygodnie oprzesz się o niego wieczorem.' },
    ],
    description: 'Luna to tapicerowane łóżko z miękkim zagłówkiem i pojemnikiem na pościel. Materac kupisz osobno — pasuje każdy o wymiarach 160 × 200 cm.',
    specs: [
      { label: 'Materac', value: '160 × 200 cm, nie jest w cenie' },
      { label: 'Pojemnik na pościel', value: 'tak, na podnośnikach gazowych' },
    ],
    usage: USAGE_BED,
    safety: SAFETY_BED,
    sortOrder: 10,
  },
]

/** Przykładowe narożniki, które znikają ze sklepu, bo zastępują je prawdziwe. Zostają w panelu jako szkice. */
export const REPLACED_SAMPLES = ['naroznik-rozkladany-oslo', 'naroznik-stavanger', 'naroznik-modulowy-kalmar']

export const CORNERS_V7 = 'Narożniki rozkładane z dużym miejscem do spania i pojemnikiem na pościel. Stronę i tkaninę wybierasz przy zamówieniu.'

export const HOMEPAGE_V7 = {
  heroImage: 'auris-max-01',
  functions: {
    title: 'Jeden narożnik, *kilka* ustawień',
    text: 'Zobacz, jak zmienia się Auris Max: podniesione zagłówki, miejsce do spania i pojemnik na pościel.',
    productSlug: 'naroznik-auris-max',
  },
}
