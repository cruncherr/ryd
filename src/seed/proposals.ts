/**
 * Wydatki proponowane właścicielowi. Ceny sprawdzone 31.12.2026 w podanych źródłach; przed zapłatą sprawdzamy je jeszcze raz.
 * Bez jego zgody w panelu (/praca/inwestycje) nic nie jest kupowane. Nową propozycję dopisujemy z nowym `key`.
 */
export type SeedProposal = {
  key: string
  priority: number
  title: string
  summary: string
  oneOff?: number
  monthly?: number
  costNote?: string
  benefits: string
  calculation?: string
  risk?: string
  steps: string
  sources: Array<{ label: string; url: string }>
}

const lines = (...items: string[]) => items.join('\n')

export const PROPOSALS: SeedProposal[] = [
  {
    key: 'hosting-pro',
    priority: 10,
    title: 'Hosting sklepu: plan do sprzedaży (Vercel Pro)',
    summary: 'Darmowy plan, na którym sklep działa teraz, jest tylko do użytku prywatnego. Skończył się też jego miesięczny limit wgrywania plików. Do prawdziwej sprzedaży potrzebny jest plan Pro.',
    monthly: 85,
    costNote: '20 USD za osobę, po kursie 4,15 zł. W cenie jest 20 USD na zużycie; duży ruch może kosztować więcej.',
    benefits: lines('Sklep działa zgodnie z regulaminem hostingu, więc nikt go nagle nie wyłączy', 'Odblokowany magazyn plików: w panelu znów wgrasz nowe zdjęcia i pliki faktur', 'Zapas mocy na dni z reklamą i Black Week', 'Jedna osoba na koncie wystarczy: pracownicy i Ty logujecie się do sklepu, nie do hostingu'),
    risk: 'Bez tego nie wolno uruchomić sprzedaży. To jedyny koszt z tej listy, bez którego sklep nie może ruszyć.',
    steps: lines('Podajesz kartę na swoim koncie Vercel i wybierasz plan Pro (robisz to tylko Ty)', 'Ja sprawdzam, czy sklep działa po zmianie, i ustawiam limit wydatków'),
    sources: [
      { label: 'Cennik Vercel', url: 'https://vercel.com/pricing' },
      { label: 'Zasady darmowego planu', url: 'https://vercel.com/docs/plans/hobby' },
    ],
  },
  {
    key: 'baza-kopie',
    priority: 20,
    title: 'Baza danych z kopiami z 7 dni (Neon Launch)',
    summary: 'W bazie są zamówienia, klienci, wypłaty i plan pracy. Darmowy plan pozwala cofnąć pomyłkę tylko z ostatnich 6 godzin.',
    monthly: 80,
    costNote: 'Płaci się za zużycie, bez opłaty stałej. 80 zł to baza włączona całą dobę; mały sklep zwykle zużywa mniej.',
    benefits: lines('Cofnięcie bazy do dowolnej chwili z ostatnich 7 dni, na przykład po przypadkowym usunięciu zamówień', 'Brak limitu 100 godzin pracy miesięcznie, po którym darmowa baza staje', 'Z czasem to samo miejsce pomieści całą historię firmy'),
    calculation: 'Baza najmniejszej wielkości przez 730 godzin: około 19 USD, czyli 80 zł.',
    risk: 'Bez tego: awaria zauważona następnego dnia oznacza powrót do kopii, którą pobierzesz samodzielnie w panelu Bezpieczeństwo.',
    steps: lines('Wybierasz plan Launch na swoim koncie Neon', 'Ja ustawiam okno kopii na 7 dni i robię próbę odtworzenia'),
    sources: [
      { label: 'Plany Neon', url: 'https://neon.com/docs/introduction/plans' },
      { label: 'Jak długo można cofnąć bazę', url: 'https://neon.com/docs/introduction/restore-window' },
    ],
  },
  {
    key: 'poczta-firmowa',
    priority: 30,
    title: 'Skrzynka e-mail sklep@veluro.com.pl',
    summary: 'Sklep musi wysyłać potwierdzenia zamówień z własnego adresu, na przykład sklep@veluro.com.pl. Bez skrzynki klient po zakupie nie dostanie żadnej wiadomości.',
    monthly: 38,
    costNote: 'Google Workspace, jedna skrzynka, płatność miesięczna 37,80 zł. Jeśli w home.pl masz już pocztę w pakiecie, koszt to 0 zł.',
    benefits: lines('Klient dostaje potwierdzenie, status zamówienia i dokumenty', 'Wiadomości z własnej domeny rzadziej wpadają do spamu', 'Ty dostajesz e-mail o każdym nowym zamówieniu'),
    steps: lines('Sprawdzasz w home.pl, czy masz pocztę w pakiecie. Jeśli tak, zakładasz tam skrzynkę', 'Hasło wpisujesz na stronie „Uruchomienie” w panelu, nie w rozmowie ze mną', 'Ja wysyłam zamówienie próbne i sprawdzam, czy wiadomości dochodzą'),
    sources: [{ label: 'Cennik Google Workspace', url: 'https://workspace.google.com/intl/pl/pricing' }],
  },
  {
    key: 'regulamin',
    priority: 40,
    title: 'Regulamin i polityka prywatności od prawników',
    summary: 'W sklepie jest mój szkic. Zanim ruszy sprzedaż, dokumenty powinien zatwierdzić ktoś, kto za nie odpowiada.',
    oneOff: 491,
    costNote: 'Gotowy pakiet 399 zł netto za rok z aktualizacjami. Indywidualnie u radcy prawnego: od 1997 zł netto.',
    benefits: lines('Mniejsze ryzyko sporu o zwrot mebla szytego na zamówienie', 'Aktualizacje przy zmianie przepisów przez rok', 'W pakiecie jest też wzór dokumentów o bezpieczeństwie produktów (GPSR)'),
    risk: 'Gotowy pakiet trzeba dopasować do mebli z wybraną tkaniną. Jeśli chcesz mieć pewność, wybierz indywidualny.',
    steps: lines('Wybierasz pakiet albo radcę prawnego i kupujesz na firmę', 'Ja wstawiam dokumenty do sklepu i porównuję je z tym, jak sklep naprawdę działa'),
    sources: [
      { label: 'Pakiet LegalGeek', url: 'https://kreator.legalgeek.pl/regulamin-sklepu-internetowego' },
      { label: 'Regulamin indywidualny', url: 'https://kingakonopelko.pl/regulamin-i-polityka-prywatnosci-sklepu-internetowego/' },
    ],
  },
  {
    key: 'platnosci-online',
    priority: 50,
    title: 'Płatności BLIK i kartą (Stripe)',
    summary: 'Sklep ma je gotowe do włączenia. Teraz klient może zapłacić tylko przelewem albo przy odbiorze.',
    costNote: 'Bez abonamentu. Od sprzedaży: BLIK 1,6% + 1 zł, karta 1,5% + 1 zł.',
    benefits: lines('Pieniądze przed szyciem mebla, a nie dopiero przy dostawie', 'Mniej zamówień porzuconych w ostatnim kroku', 'Zamówienie samo zmienia status na opłacone'),
    calculation: 'Sofa za 3290 zł opłacona BLIK-iem: prowizja około 54 zł.',
    risk: 'Stawki pochodzą z polskiej strony Stripe, ale przed założeniem konta sprawdź je w umowie.',
    steps: lines('Zakładasz konto Stripe na firmę (dane i konto bankowe podajesz tylko Ty)', 'Dwa klucze wpisujesz w ustawieniach hostingu', 'Ja robię płatność próbną i włączam BLIK w sklepie'),
    sources: [
      { label: 'Cennik Stripe', url: 'https://stripe.com/en-pl/pricing' },
      { label: 'Stripe: BLIK', url: 'https://stripe.com/en-pl/pricing/local-payment-methods' },
    ],
  },
  {
    key: 'allegro',
    priority: 60,
    title: 'Sprzedaż na Allegro: 10 najlepszych modeli',
    summary: 'Najszybszy sposób na pierwsze zamówienia, bo klienci już tam szukają. Opisy ofert są gotowe na Dysku.',
    costNote: 'Prowizja 9%, najwyżej 250 zł od sztuki w większości kategorii mebli. Abonament sprawdź przy zakładaniu konta.',
    benefits: lines('Sprzedaż bez czekania na pozycję w Google', 'Płacisz głównie wtedy, gdy coś sprzedasz', 'Opinie z Allegro budują zaufanie do marki'),
    calculation: 'Łóżko za 2190 zł: prowizja 197 zł. Narożnik za 4900 zł: 250 zł, czyli 5%.',
    risk: 'Konkurencja ceną. Wystawiamy tylko modele, na których zostaje zarobek po prowizji.',
    steps: lines('Zakładasz konto firmowe na Allegro', 'Ja przygotowuję 10 ofert z cenami, a Ty je zatwierdzasz', 'Zamówienia z Allegro dopisujemy do tego samego planu pracy'),
    sources: [{ label: 'Tabela prowizji Allegro od 2.03.2026', url: 'https://policies.allegro.com/doc/b9b01adcea5ce4104796e801719b63720dfcf1af4e6686696cf5d6b803465902' }],
  },
  {
    key: 'google-ads',
    priority: 70,
    title: 'Reklama w Google: miesiąc próby',
    summary: 'Zakupy Google pokazują zdjęcie i cenę mebla osobie, która właśnie go szuka. Plik z produktami sklep tworzy już sam.',
    oneOff: 1200,
    costNote: 'Budżet na 30 dni, po 40 zł dziennie. Bywa kupon „wydaj 1200 zł, dostań 1200 zł” dla nowych kont.',
    benefits: lines('Pierwsze wejścia od razu, bez czekania na wyniki w wyszukiwarce', 'Po miesiącu wiemy, ile naprawdę kosztuje jedno zamówienie', 'Kampanie zmieniają się razem z promocjami w sklepie'),
    calculation: 'Jeśli na meblu za 3000 zł zarabiasz 25%, zostaje 750 zł. Próba zwraca się przy 2 zamówieniach.',
    risk: 'Ceny kliknięcia dla mebli w Polsce nie znam i nie zgaduję: poznamy ją z próby. Stop, gdy po 600 zł nie ma ani jednego zapytania.',
    steps: lines('Najpierw domena, płatności i regulamin. Reklama niegotowego sklepu to strata pieniędzy', 'Zakładasz konto Google Ads i podpinasz kartę', 'Ja przygotowuję kampanię i raz w tygodniu podaję wynik'),
    sources: [
      { label: 'Kupon dla nowych kont (poradnik Shoper)', url: 'https://www.shoper.pl/learn/artykul/google-ads-promocja-jak-skorzystac-z-oferty-dla-nowych-reklamodawcow' },
      { label: 'Google: koszty reklamy', url: 'https://business.google.com/pl/resources/articles/google-ads-cost/' },
    ],
  },
  {
    key: 'zdjecia',
    priority: 80,
    title: 'Zdjęcia 8 najważniejszych mebli',
    summary: 'Część zdjęć w sklepie to wizualizacje. Prawdziwe zdjęcia gotowych mebli sprzedają lepiej i zmniejszają liczbę zwrotów.',
    oneOff: 1400,
    costNote: 'Szacunek: 24 zdjęcia po około 58 zł (średnia cena zdjęcia produktu). Za duże meble fotograf może policzyć więcej.',
    benefits: lines('Klient widzi dokładnie to, co dostanie', 'Te same zdjęcia działają w sklepie, na Allegro, w Google i na Instagramie', 'Mniej pytań o kolor i proporcje'),
    calculation: 'Tańsza wersja za 0 zł: robicie zdjęcia telefonem przy oknie, przed wydaniem mebla. Listę ujęć mam gotową.',
    steps: lines('Prosisz jednego lub dwóch fotografów z okolicy o wycenę 24 zdjęć w tapicerni', 'Pliki wrzucasz na Dysk do folderu „Wrzuć tutaj nowe produkty”', 'Ja podmieniam zdjęcia w sklepie'),
    sources: [{ label: 'Średnie ceny zdjęć produktów', url: 'https://kb.pl/cenniki/fotografia-podatkowa-packshot/' }],
  },
  {
    key: 'meta-ads',
    priority: 90,
    title: 'Reklama na Facebooku i Instagramie',
    summary: 'Przypomina o meblu osobom, które już oglądały sklep. Ma sens dopiero, gdy sklep ma ruch.',
    monthly: 600,
    costNote: 'Budżet ustalasz sam, 20 zł dziennie wystarczy na przypominanie.',
    benefits: lines('Mebel kupuje się tygodniami: reklama przypomina o sklepie w tym czasie', 'Posty na 90 dni są już napisane i leżą na Dysku'),
    calculation: 'Zwraca się, jeśli przyniesie jedno zamówienie w miesiącu.',
    risk: 'Nie wcześniej niż miesiąc po starcie i po wynikach z Google.',
    steps: lines('Czekamy na wynik próby w Google', 'Zakładasz konto reklamowe Meta, a ja przygotowuję reklamy'),
    sources: [],
  },
]

/** Poprawki propozycji, które są już w sklepie. Zmieniamy tylko te, na które właściciel jeszcze nie odpowiedział i których sam nie zmienił. */
export const PROPOSAL_UPDATES = [
  { key: 'hosting-pro', was: 'Darmowy plan, na którym sklep działa teraz, jest tylko do użytku prywatnego. Do prawdziwej sprzedaży potrzebny jest plan Pro.' },
  { key: 'poczta-firmowa', was: 'Sklep musi wysyłać potwierdzenia zamówień z własnego adresu. Bez skrzynki klient po zakupie nie dostanie żadnej wiadomości.' },
  { key: 'poczta-firmowa', was: 'Sklep musi wysyłać potwierdzenia zamówień z własnego adresu, na przykład sklep@veluro.studio. Bez skrzynki klient po zakupie nie dostanie żadnej wiadomości.' },
]
