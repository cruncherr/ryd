/**
 * Krzesła od Moskała Meble (dane startowe, wersja 12), wybrane przez właściciela w ankiecie.
 *
 * Skąd są dane:
 *  - zdjęcia pochodzą od producenta, za jego zgodą; zmieniliśmy tylko tło, kadr i rozmiar;
 *  - opisy mówią tylko o tym, co widać na zdjęciach. Gatunek drewna podajemy tam, gdzie nazwał go producent;
 *  - obicie w tkaninie z próbnika: producent tapiceruje też w materiale powierzonym przez klienta (meblemoskala.pl);
 *  - ceny i nazwy ustalił sklep. Symbol producenta (`supplierCode`) widzi tylko właściciel;
 *  - wymiarów producent nie podaje na stronie, więc krzesła czekają na nie jak reszta nowych modeli (`awaitsDimensions`).
 */
import type { Furniture } from './furniture'
import { CHAIR_MATCHES, model } from './ownModels'

const MAKER = { name: 'Moskała Meble', address: 'Barwałd Średni 42, 34-124 Barwałd Średni', email: 'biuro@meblemoskala.pl' }
const LEAD_TIME = 'Realizacja zamówienia: 4–6 tygodni'
const PER_PIECE = { label: 'W cenie', value: 'jedno krzesło, bez stołu ze zdjęcia' }
const OAK = { label: 'Drewno', value: 'dąb' }

type Chair = Pick<Furniture, 'title' | 'shortDescription' | 'price' | 'features' | 'description' | 'specs'> & {
  name: string
  code: string
  color: { name: string; swatch: string }
  /** Co widać na zbliżeniach: zdjęcie 3 (góra) i 4 (dół). */
  details: [string, string]
  /** Drugi kolor, zdjęcie 5. */
  second?: { name: string; swatch: string }
  /** Producent nie ma zdjęcia tego krzesła przy stole. */
  alone?: boolean
}

const CHAIRS: Chair[] = [
  {
    name: 'ovale',
    code: 'KR-76',
    title: 'Krzesło dębowe Ovale',
    shortDescription: 'Owalne oparcie, miękkie siedzisko i dębowa rama. Lekkie krzesło do jasnej jadalni.',
    price: 749,
    color: { name: 'Kremowy', swatch: '#E4E1DA' },
    details: ['zbliżenie owalnego oparcia', 'zbliżenie siedziska i dębowych nóg'],
    features: [
      { title: 'Owalne oparcie', text: 'Szerokie i miękkie, podpiera plecy na całej szerokości.' },
      { title: 'Dębowa rama', text: 'Naturalny kolor drewna pasuje do dębowych stołów.' },
    ],
    description: 'Ovale ładnie wygląda także od tyłu, a przy stole to właśnie tył krzesła widać najczęściej. Jasna tkanina i dąb rozjaśniają całą jadalnię.',
    specs: [OAK],
  },
  {
    name: 'arco',
    code: 'KR-73',
    title: 'Krzesło dębowe Arco',
    shortDescription: 'Gięte oparcie z widocznym rysunkiem drewna i grube, tapicerowane siedzisko.',
    price: 799,
    color: { name: 'Beżowy', swatch: '#CFC8BE' },
    details: ['zbliżenie giętego, drewnianego oparcia', 'zbliżenie siedziska z lamówką'],
    features: [
      { title: 'Gięte oparcie', text: 'Drewno otula plecy, a wycięcie u dołu dodaje lekkości.' },
      { title: 'Grube siedzisko', text: 'Wykończone lamówką, miękkie na długie kolacje.' },
    ],
    description: 'Arco łączy drewno i tkaninę: oparcie przecierasz ściereczką, a siedzisko zostaje miękkie. Cztery sztuki przy okrągłym stole tworzą gotową jadalnię.',
    specs: [OAK],
  },
  {
    name: 'rondo',
    code: 'KR-71',
    title: 'Krzesło dębowe Rondo',
    shortDescription: 'Okrągłe, grube siedzisko, oparcie w kształcie wałka i mocne dębowe nogi.',
    price: 899,
    color: { name: 'Piaskowy', swatch: '#C6B69D' },
    details: ['zbliżenie oparcia w kształcie wałka', 'zbliżenie okrągłego siedziska i dębowej ramy'],
    features: [
      { title: 'Okrągłe siedzisko', text: 'Gruba poducha osadzona w dębowej obręczy.' },
      { title: 'Oparcie jak wałek', text: 'Zaokrąglone, obejmuje plecy z boków.' },
    ],
    description: 'Rondo jest bardziej małym fotelem niż krzesłem. Dobrze wygląda przy dużym stole, ale poradzi sobie też solo, przy toaletce albo w kącie do czytania.',
    specs: [OAK],
  },
  {
    name: 'stella',
    code: 'KR-69',
    title: 'Krzesło dębowe Stella',
    shortDescription: 'Czarna tkanina z jasnymi drobinkami, zaokrąglone oparcie i dębowe nogi.',
    price: 749,
    color: { name: 'Czarny', swatch: '#232222' },
    details: ['zbliżenie oparcia i czarnej tkaniny z jasnymi drobinkami', 'zbliżenie siedziska i dębowych nóg'],
    features: [
      { title: 'Ciemna tkanina', text: 'Jasne drobinki ożywiają czerń i ładnie grają z drewnem.' },
      { title: 'Zaokrąglone kształty', text: 'Szerokie oparcie i siedzisko bez ostrych krawędzi.' },
    ],
    description: 'Stella to czarne krzesło, które nie przytłacza. Naturalny dąb ociepla ciemną tkaninę, więc pasuje i do jasnego stołu, i do czarnych dodatków.',
    specs: [OAK],
  },
  {
    name: 'siena',
    code: 'KR-80',
    title: 'Krzesło tapicerowane Siena',
    shortDescription: 'Otwarte oparcie, ciemna drewniana rama i melanżowa tkanina w tym samym odcieniu.',
    price: 799,
    color: { name: 'Szarobrązowy', swatch: '#8E8678' },
    details: ['zbliżenie otwartego oparcia', 'zbliżenie siedziska i ciemnego drewna'],
    features: [
      { title: 'Otwarte oparcie', text: 'Krzesło wygląda lekko, a tapicerowana listwa podpiera plecy.' },
      { title: 'Jeden odcień', text: 'Drewno i tkanina są w tym samym tonie, więc całość jest spokojna.' },
    ],
    description: 'Siena dobrze czuje się w nowoczesnych wnętrzach z betonem, kamieniem i ciemnym drewnem. Skośne nogi i niskie oparcie nadają jej charakter.',
    specs: [{ label: 'Rama', value: 'drewniana, ciemna' }],
  },
  {
    name: 'parma',
    code: 'KR-68',
    title: 'Krzesło z podłokietnikami Parma',
    shortDescription: 'Miękkie oparcie przechodzi w podłokietniki, a całość trzyma jasna drewniana rama.',
    price: 899,
    color: { name: 'Biały', swatch: '#EFEEEC' },
    details: ['zbliżenie oparcia i podłokietników', 'zbliżenie siedziska i drewnianej ramy'],
    features: [
      { title: 'Miękkie podłokietniki', text: 'Oparcie obejmuje plecy i łokcie, jak w małym fotelu.' },
      { title: 'Drewniana rama', text: 'Proste, skośne nogi i widoczne słoje drewna.' },
    ],
    description: 'Parma zachęca do długiego siedzenia przy stole. Na zdjęciach ma białe obicie, a jeśli wolisz coś praktyczniejszego, wybierz ciemniejszą tkaninę z próbnika.',
    specs: [{ label: 'Rama', value: 'drewniana, jasna' }],
  },
  {
    name: 'torre',
    code: 'KR-61',
    title: 'Krzesło z podłokietnikami Torre',
    shortDescription: 'Szerokie drewniane boki, wałek pod plecy i miękkie siedzisko. Krzesło, które robi wrażenie.',
    price: 1190,
    color: { name: 'Pudrowy beż', swatch: '#D3C5BB' },
    details: ['zbliżenie oparcia i drewnianych podłokietników', 'zbliżenie siedziska i ramy'],
    features: [
      { title: 'Mocne boki', text: 'Szerokie drewniane listwy tworzą nogę i podłokietnik w jednym.' },
      { title: 'Wałek pod plecy', text: 'Zaokrąglone, miękkie oparcie wykończone lamówką.' },
    ],
    description: 'Torre to najbardziej wyrazisty model w tej kolekcji. Wystarczą dwa przy końcach stołu, żeby jadalnia wyglądała jak z magazynu.',
    specs: [{ label: 'Rama', value: 'drewniana, w ciepłym brązie' }],
  },
  {
    name: 'ansa',
    code: 'KR-60',
    title: 'Krzesło z podłokietnikami Ansa',
    shortDescription: 'Drewniane podłokietniki wygięte w łuk i jasne, miękkie obicie.',
    price: 1090,
    color: { name: 'Kremowy', swatch: '#E4DBD1' },
    details: ['zbliżenie oparcia i giętych podłokietników', 'zbliżenie siedziska i drewnianej ramy'],
    features: [
      { title: 'Podłokietniki w łuku', text: 'Gładkie, zaokrąglone drewno, przyjemne w dotyku.' },
      { title: 'Szerokie siedzisko', text: 'Miejsce, żeby usiąść swobodnie, nie tylko prosto.' },
    ],
    description: 'Ansa ma linię, którą trudno pomylić z innym krzesłem. Łuki podłokietników łagodzą wnętrze pełne prostych mebli.',
    specs: [{ label: 'Rama', value: 'drewniana, jasna' }],
  },
  {
    name: 'terni',
    code: 'KR-58',
    title: 'Krzesło z podłokietnikami Terni',
    shortDescription: 'Tapicerowane podłokietniki, szarobrązowa tkanina i smukłe nogi z ciemnego drewna.',
    price: 949,
    color: { name: 'Szarobrązowy', swatch: '#8F857C' },
    details: ['zbliżenie oparcia i tapicerowanego podłokietnika', 'zbliżenie siedziska i ciemnych nóg'],
    features: [
      { title: 'Miękko z każdej strony', text: 'Oparcie i podłokietniki tworzą jedną, tapicerowaną linię.' },
      { title: 'Ciemne nogi', text: 'Smukłe drewno odcina się od tkaniny.' },
    ],
    description: 'Terni jest eleganckie, ale nie sztywne. Dobrze pasuje do ciemnych, drewnianych stołów i do gabinetu.',
    specs: [{ label: 'Nogi', value: 'drewniane, ciemne' }],
  },
  {
    name: 'giro',
    code: 'KR-56',
    title: 'Krzesło obrotowe Giro',
    shortDescription: 'Dębowe boki, jasne obicie i czarna, obrotowa podstawa. Wstajesz od stołu bez odsuwania krzesła.',
    price: 1090,
    color: { name: 'Jasnoszary', swatch: '#DAD6D2' },
    details: ['zbliżenie oparcia i dębowych boków', 'zbliżenie siedziska i czarnej podstawy'],
    features: [
      { title: 'Obrotowa podstawa', text: 'Obracasz się w stronę rozmówcy albo wstajesz bez szurania.' },
      { title: 'Dębowe boki', text: 'Drewno łączy oparcie z siedziskiem i służy za podłokietnik.' },
    ],
    description: 'Giro łączy ciepły dąb z czarną podstawą. Sprawdzi się przy stole na metalowych nogach i przy domowym biurku.',
    specs: [OAK, { label: 'Podstawa', value: 'czarna, obrotowa' }],
  },
  {
    name: 'volta',
    code: 'KR-43',
    title: 'Krzesło obrotowe Volta',
    shortDescription: 'Szary melanż, wycięte oparcie i czarna, obrotowa podstawa. Do jadalni i do biurka.',
    price: 749,
    color: { name: 'Szary', swatch: '#BDBDBD' },
    details: ['zbliżenie wyciętego oparcia', 'zbliżenie siedziska i czarnej podstawy'],
    features: [
      { title: 'Obrotowa podstawa', text: 'Łatwo się obrócić i łatwo wstać, także w ciasnej jadalni.' },
      { title: 'Wycięte oparcie', text: 'Lżejszy wygląd i wygodny uchwyt do przestawiania.' },
    ],
    description: 'Volta pasuje do loftu, nowoczesnej jadalni i domowego biura. Melanżowa tkanina nie zdradza każdego okruszka.',
    specs: [{ label: 'Podstawa', value: 'czarna, obrotowa' }],
  },
  {
    name: 'lago',
    code: 'KR-39',
    title: 'Krzesło z podłokietnikami Lago',
    shortDescription: 'Kremowe, otulające krzesło z podłokietnikami, na czarnej podstawie z czterema ramionami.',
    price: 849,
    color: { name: 'Kremowy', swatch: '#D9CDC1' },
    details: ['zbliżenie oparcia i podłokietników', 'zbliżenie siedziska i czarnej podstawy'],
    features: [
      { title: 'Oparcie z podłokietnikami', text: 'Jedna miękka linia od pleców po łokcie.' },
      { title: 'Czarna podstawa', text: 'Cztery skośne ramiona nadają krzesłu nowoczesny wygląd.' },
    ],
    description: 'Na Lago siedzi się jak w fotelu, a zajmuje ono tyle miejsca co krzesło. Jasna tkanina i czarna podstawa pasują do stołów z metalowymi nogami.',
    specs: [{ label: 'Podstawa', value: 'czarna' }],
  },
  {
    name: 'luce',
    code: 'KR-15',
    title: 'Krzesło dębowe Luce',
    shortDescription: 'Zaokrąglone, wycięte oparcie i dębowe nogi. Proste krzesło, które pasuje do wszystkiego.',
    price: 649,
    color: { name: 'Kremowy', swatch: '#DFD4C3' },
    second: { name: 'Oliwkowy', swatch: '#6E6638' },
    details: ['zbliżenie wyciętego oparcia', 'zbliżenie siedziska i dębowych nóg'],
    features: [
      { title: 'Wycięte oparcie', text: 'Lekki wygląd i wygodny chwyt, gdy odsuwasz krzesło.' },
      { title: 'Miękko dookoła', text: 'Siedzisko i oparcie są obite tą samą tkaniną.' },
    ],
    description: 'Luce to dobry wybór, gdy szukasz kompletu krzeseł na lata. Wersja kremowa ma nogi z naturalnego dębu, a oliwkowa na zdjęciu stoi na czarnych.',
    specs: [OAK],
  },
  {
    name: 'ondina',
    code: 'KR-21',
    title: 'Krzesło tapicerowane Ondina',
    shortDescription: 'Turkusowe obicie, pionowe przeszycia na oparciu i czarne nogi.',
    price: 549,
    color: { name: 'Turkusowy', swatch: '#2A6F84' },
    details: ['zbliżenie przeszyć na oparciu', 'zbliżenie siedziska i czarnych nóg'],
    features: [
      { title: 'Pionowe przeszycia', text: 'Zdobią oparcie i podkreślają jego zaokrąglony kształt.' },
      { title: 'Otulające oparcie', text: 'Pełne, bez wycięcia, podpiera całe plecy.' },
    ],
    description: 'Ondina wnosi kolor do jadalni. Turkus dobrze wygląda przy jasnym dębie, a jeśli wolisz spokojniej, wybierz inną tkaninę z próbnika.',
    specs: [{ label: 'Nogi', value: 'czarne, drewniane' }],
  },
  {
    name: 'piega',
    code: 'KR-33',
    title: 'Krzesło z podłokietnikami Piega',
    shortDescription: 'Brązowe obicie jak skóra, marszczone oparcie i smukłe czarne nogi.',
    price: 699,
    color: { name: 'Brązowy', swatch: '#574C45' },
    details: ['zbliżenie marszczonego oparcia', 'zbliżenie siedziska i czarnych nóg'],
    features: [
      { title: 'Marszczone oparcie', text: 'Miękkie fałdy dodają wygody i charakteru.' },
      { title: 'Szerokie siedzisko', text: 'Z podłokietnikami, które osłaniają z boków.' },
    ],
    description: 'Piega wygląda jak krzesło z dobrej restauracji. Gładkie, ciemne obicie łatwo utrzymać w porządku na co dzień.',
    specs: [{ label: 'Nogi', value: 'czarne' }],
  },
  {
    name: 'nuvola',
    code: 'KR-08',
    title: 'Krzesło z podłokietnikami Nuvola',
    shortDescription: 'Kremowa, mięsista tkanina, delikatne przeszycia i czarne bukowe nogi.',
    price: 749,
    color: { name: 'Kremowy', swatch: '#D8D0C5' },
    details: ['zbliżenie oparcia z pionowymi przeszyciami', 'zbliżenie siedziska i podłokietnika'],
    alone: true,
    features: [
      { title: 'Otulający kształt', text: 'Oparcie łagodnie przechodzi w podłokietniki.' },
      { title: 'Pionowe przeszycia', text: 'Delikatnie rysują oparcie i dodają mu elegancji.' },
    ],
    description: 'Nuvola znaczy chmura i tak właśnie się na niej siedzi. Dobrze wygląda przy stole, przy toaletce i przy biurku.',
    specs: [{ label: 'Nogi', value: 'bukowe, czarne' }],
  },
]

export const PARTNER_CHAIRS: Furniture[] = CHAIRS.map(({ name, code, color, second, details, alone, specs, ...item }, index) => ({
  ...model({
    ...item,
    slug: `krzeslo-${name}`,
    stem: name,
    category: 'krzesla',
    colors: [
      { ...color, shots: [[1, 'widok pod kątem'], ...(alone ? [] : [[2, 'przy stole w jadalni'] as [number, string]]), [3, details[0]], [4, details[1]]] },
      ...(second ? [{ ...second, shots: [[5, 'widok pod kątem'] as [number, string]] }] : []),
    ],
    specs: [...specs, PER_PIECE],
    sortOrder: 43 + index,
    matches: CHAIR_MATCHES,
  }),
  maker: MAKER,
  supplierCode: code,
  leadTime: LEAD_TIME,
}))
