/**
 * Poradnik sklepu: treść leży w seed/content/poradnik/<key>.md, a `key` jest też adresem wpisu.
 * Wpis pokazuje się sam w dniu `on`. Nowe dopisujemy tutaj z datą w przyszłości.
 */
export type SeedArticle = {
  key: string
  title: string
  lead: string
  on: string
  /** Nazwa pliku zdjęcia z biblioteki, bez rozszerzenia. */
  image: string
  category: string
  products: string[]
  metaTitle?: string
}

export const ARTICLES: SeedArticle[] = [
  {
    key: 'jak-dobrac-materac',
    title: 'Jak dobrać materac do wagi i pozycji snu',
    lead: 'Twardość dobierz do wagi, a wypełnienie do pozycji, w której śpisz. Pokazujemy, jak zrobić to w pięć minut.',
    on: '2026-12-29',
    image: 'pokoj-sypialnia',
    category: 'materace',
    products: ['lozko-tapicerowane-molde-160x200', 'lozko-tapicerowane-kiruna-160x200'],
  },
  {
    key: 'jakie-lozko-140-160-czy-180',
    title: 'Łóżko 140, 160 czy 180 cm? Jaki rozmiar wybrać',
    lead: 'Dla dwojga najczęściej wystarcza 160 × 200 cm. Sprawdź, kiedy lepsze jest 140 albo 180 cm i ile miejsca zostawić wokół łóżka.',
    on: '2026-12-30',
    image: 'kiruna-01',
    category: 'lozka',
    products: ['lozko-tapicerowane-ribe-140x200', 'lozko-tapicerowane-kiruna-160x200', 'lozko-tapicerowane-odense-180x200'],
  },
  {
    key: 'naroznik-lewy-czy-prawy',
    title: 'Narożnik lewy czy prawy? Jak nie pomylić strony',
    lead: 'Stronę narożnika określa się, stojąc przed nim. Sprawdź, jak wybrać właściwą i o czym pamiętać przy ustawianiu.',
    on: '2026-12-31',
    image: 'auris-max-01',
    category: 'narozniki',
    products: ['naroznik-auris-max', 'naroznik-velaro-grand', 'naroznik-torino-max'],
  },
  {
    key: 'jak-zmierzyc-drzwi-przed-dostawa',
    title: 'Czy mebel zmieści się w drzwiach? Jak zmierzyć drogę do pokoju',
    lead: 'Zmierz drzwi, klatkę schodową i windę, a potem porównaj je z najmniejszym wymiarem mebla. Oto cała lista.',
    on: '2027-01-08',
    image: 'pokoj-przedpokoj',
    category: 'sofy',
    products: ['sofa-trzyosobowa-halden', 'sofa-dwuosobowa-arendal'],
  },
  {
    key: 'sofa-do-spania-na-co-dzien',
    title: 'Sofa do codziennego spania: na co zwrócić uwagę',
    lead: 'Liczy się równa powierzchnia, szerokość co najmniej 140 cm dla dwojga i rozkładanie bez odsuwania od ściany.',
    on: '2027-01-15',
    image: 'bergen-01',
    category: 'sofy',
    products: ['sofa-rozkladana-bergen', 'sofa-rozkladana-lund', 'sofa-rozkladana-visby'],
  },
  {
    key: 'jak-czyscic-sofe-tapicerowana',
    title: 'Jak czyścić sofę tapicerowaną: plamy z kawy, tłuszczu i sierść',
    lead: 'Najważniejsze są pierwsze dwie minuty: zbierz, dociśnij i nie pocieraj. Dalej zależy od plamy.',
    on: '2027-01-22',
    image: 'lund-01',
    category: 'sofy',
    products: ['sofa-rozkladana-lund', 'fotel-aarhus'],
  },
  {
    key: 'jaka-tkanina-na-sofe',
    title: 'Jaka tkanina na sofę: welur, boucle, sztruks czy plecionka',
    lead: 'Przy zwierzętach wybierz gładki welur, przy dzieciach średni kolor i łatwe czyszczenie. Próbkę sprawdź w swoim świetle.',
    on: '2027-01-29',
    image: 'detal-wykonanie',
    category: 'sofy',
    products: ['sofa-trzyosobowa-halden', 'fotel-malmo', 'fotel-narvik'],
  },
  {
    key: 'lozko-z-pojemnikiem-czy-warto',
    title: 'Łóżko z pojemnikiem: czy warto i jak uniknąć wilgoci',
    lead: 'Pojemnik zastępuje jedną szafę, ale materac trzeba częściej wietrzyć. Zobacz zalety, wady i na co patrzeć przy zakupie.',
    on: '2027-02-05',
    image: 'odense-01',
    category: 'lozka',
    products: ['lozko-tapicerowane-odense-180x200', 'lozko-tapicerowane-kiruna-160x200'],
  },
  {
    key: 'jak-ustawic-meble-w-malym-salonie',
    title: 'Mały salon: jak ustawić sofę, stolik i fotel',
    lead: 'Zostaw 70–80 cm w przejściu i 40–45 cm między sofą a stolikiem. Pięć zasad, które działają w każdym małym pokoju.',
    on: '2027-02-12',
    image: 'pokoj-salon',
    category: 'sofy',
    products: ['sofa-dwuosobowa-arendal', 'pufa-tromso', 'stoliki-kawowe-ask'],
  },
  {
    key: 'jak-dbac-o-materac',
    title: 'Jak dbać o materac, żeby służył 10 lat',
    lead: 'Obracaj, wietrz i chroń pokrowiec. Oto prosty plan na pierwszy dzień, miesiąc i rok.',
    on: '2027-02-19',
    image: 'pokoj-sypialnia',
    category: 'materace',
    products: ['lozko-tapicerowane-molde-160x200', 'lozko-tapicerowane-ribe-140x200'],
  },
]
