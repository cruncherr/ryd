# RYD — sklep internetowy z meblami tapicerowanymi

Kompletny sklep: witryna dla klientów, koszyk i zamówienia, e-maile, panel administracyjny po polsku oraz baza danych. Nazwa „RYD”, ceny, opisy i wymiary to **dane przykładowe** — zmienisz je w panelu, bez dotykania kodu.

Ten plik ma dwie części: [dla właściciela sklepu](#dla-właściciela-sklepu) (jak uruchomić sklep i z niego korzystać) oraz [dla programisty](#dla-programisty).

---

## Dla właściciela sklepu

### Co dostajesz

- **Witryna**: strona główna, lista produktów, strona produktu z galerią, konfiguratorem i pokazem funkcji, próbnik tkanin z zamawianiem bezpłatnych próbek, koszyk, formularz zamówienia, strona potwierdzenia (działa też jako „stan zamówienia”), kontakt, strony informacyjne.
- **Pełna oferta startowa**: 11 kategorii i 38 produktów do salonu, sypialni, jadalni i przedpokoju — propozycja do podmiany na meble, które naprawdę sprzedajesz.
- **Łatwe szukanie**: menu z kategoriami i pomieszczeniami, wyszukiwarka (rozumie brak polskich znaków i nazwy potoczne, np. „kanapa”), filtry ceny, szerokości, rozmiaru materaca i funkcji, lista ulubionych.
- **Narzędzia sprzedaży**: „Dobierz do kompletu” w tej samej tkaninie, podpowiedzi w koszyku, rabat na każdy kolejny produkt, kody rabatowe, próg darmowej dostawy z paskiem postępu, orientacyjny termin wysyłki, promocje z odliczaniem. Bez zmyślonych opinii i fałszywych „ostatnich sztuk” — za to grożą kary.
- **Wybór tkaniny**: każdy model ma jeden, standardowy wymiar (z rysunkiem). Klient wybiera tkaninę i kolor, a przy narożniku także stronę szezlonga; cena przelicza się na bieżąco, a wybór trafia do zamówienia, e-maili i panelu.
- **Zwroty**: mebel w kolorze ze zdjęć można zwrócić w 14 dni. Mebel w tkaninie wybranej z próbnika jest szyty na zamówienie i nie podlega zwrotowi — sklep mówi o tym na stronie produktu, w koszyku i w zamówieniu, a klient potwierdza to przed zakupem.
- **Opinie z gwiazdkami**: tylko od osób, które kupiły produkt; publikujesz je w panelu po sprawdzeniu.
- **Zamówienia**: przelew tradycyjny, płatność przy odbiorze, opcjonalnie płatność online (BLIK, szybki przelew, karta — przez Stripe). Ceny zawsze liczy serwer, nigdy przeglądarka klienta.
- **E-maile**: potwierdzenie dla klienta (z regulaminem i zasadami zwrotów w załączniku), powiadomienie dla Ciebie, „płatność zaksięgowana”, „zamówienie wysłane”.
- **Panel administracyjny** (`/admin`): produkty, zdjęcia, zamówienia, wiadomości od klientów, strony, ustawienia. Pulpit pokazuje listę kontrolną — co jeszcze trzeba zrobić przed startem.
- **Wymogi prawne**: przycisk „Zamawiam z obowiązkiem zapłaty”, najniższa cena z 30 dni przy promocjach, dane producenta (GPSR), baner zgody na pliki cookie (tylko gdy włączysz analitykę), szkice regulaminu, polityki prywatności oraz zasad zwrotów.
- **Tryb przygotowania**: dopóki sklepu nie uruchomisz, widać żółty pasek, wyszukiwarki go nie indeksują, a zamówienia są oznaczane jako testowe. Możesz spokojnie wszystko sprawdzić.

### Czego potrzebujesz

| Co | Po co | Uwagi |
| --- | --- | --- |
| Konto na [Vercel](https://vercel.com) | hosting sklepu | Plan darmowy (Hobby) jest wyłącznie do użytku niekomercyjnego — do sprzedaży potrzebny jest plan płatny (Pro). Sprawdź aktualny cennik. |
| Baza danych Neon i magazyn Blob | dane sklepu i zdjęcia | Dodaje się je kilkoma kliknięciami w projekcie Vercel (zakładka *Storage*). |
| Skrzynka e-mail z dostępem SMTP | wysyłka potwierdzeń | Najlepiej w Twojej domenie, np. `sklep@twojadomena.pl`. Dane SMTP poda dostawca poczty. |
| Własna domena | adres sklepu | Podpinasz ją w ustawieniach projektu Vercel (*Domains*). |
| Konto Stripe (opcjonalnie) | płatności online | Sklep działa także bez niego. |

Sklep można też postawić na dowolnym serwerze z Node.js i PostgreSQL — patrz [inny hosting](#inny-hosting-niż-vercel).

### Uruchomienie krok po kroku (Vercel)

Nazwy przycisków w serwisie Vercel mogą się z czasem nieznacznie zmieniać — kolejność kroków pozostaje ta sama.

1. **Zaimportuj repozytorium.** W Vercelu wybierz *Add New → Project* i wskaż to repozytorium z GitHuba. Kod sklepu jest na gałęzi `claude/emilkowalski-ogrngp` — w chwili przekazania to jedyna gałąź repozytorium, więc Vercel użyje jej automatycznie.
2. **Wpisz ustawienia** (na ekranie konfiguracji projektu albo później w *Settings → Environment Variables*):

   | Nazwa | Wartość |
   | --- | --- |
   | `PAYLOAD_SECRET` | losowy ciąg, min. 32 znaki (np. z generatora haseł). Nie zmieniaj go później. |
   | `ADMIN_EMAIL` | Twój adres e-mail — login do panelu |
   | `ADMIN_PASSWORD` | hasło startowe do panelu (zmienisz je po pierwszym logowaniu) |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | dane skrzynki, z której sklep wysyła e-maile |

   Pełna lista z opisami jest w pliku [`.env.example`](.env.example).
3. **Dodaj bazę danych i magazyn zdjęć.** W projekcie otwórz *Storage* i dodaj bazę **Postgres (Neon)** oraz magazyn **Blob**, podłączając oba do tego projektu. Vercel sam ustawi potrzebne adresy i klucze.

   > Jeśli Vercel uruchomił pierwsze wdrożenie od razu po imporcie, zakończy się ono błędem — sklep nie miał jeszcze bazy. To normalne i niczego nie psuje.
4. **Wdróż** (*Deployments → Redeploy*, jeśli pierwsze wdrożenie się nie powiodło). Wdrożenie tworzy tabele w bazie, wgrywa dane startowe (3 sofy i narożnik, zdjęcia, szkice stron) i zakłada Twoje konto administratora.
5. **Zaloguj się** pod adresem `https://twoj-adres/admin`, zmień hasło (ikona konta w prawym górnym rogu), a potem usuń `ADMIN_PASSWORD` z ustawień Vercela.

   > Jeśli nie podasz `ADMIN_EMAIL` i `ADMIN_PASSWORD`, pierwsze konto zakłada się na stronie `/admin` — i może to zrobić **każdy**, kto wejdzie tam przed Tobą. Dlatego zalecamy podanie ich przed wdrożeniem.
6. **Podepnij domenę** (*Settings → Domains*). Adres w e-mailach i odnośnikach zaktualizuje się sam przy następnym wdrożeniu.

**Własna domena.** Przy każdym wdrożeniu sklep sprawdza, czy podłączona domena naprawdę do niego prowadzi. Dopóki DNS nie działa, odnośniki w e-mailach używają adresu zapasowego z `deploy/adres-sklepu.mjs`. Po poprawieniu DNS uruchom wdrożenie ponownie.

### Zanim włączysz sprzedaż — lista kontrolna

Pulpit panelu pokazuje, co zostało do zrobienia. Sklepu **nie da się uruchomić**, dopóki obowiązkowe punkty nie są gotowe — to celowe zabezpieczenie przed startem z przykładowymi cenami.

1. **Dane sprzedawcy** — *Ustawienia sklepu → Firma*: pełna nazwa, adres, NIP. Trafiają do regulaminu, stopki i e-maili.
2. **Kontakt dla klientów** — *Ustawienia sklepu → Sklep*: e-mail i telefon.
3. **Produkty** — *Sklep → Produkty*: sprawdź **nazwę, cenę, wymiary, opis, czas realizacji i zdjęcia** każdego produktu, potem odznacz „Dane przykładowe”. **Prawdziwe modele** to narożniki Auris Max, Velaro Grand i Torino Max: cena, gabaryty i spanie są od właściciela, a wymiary elementów z dopiskiem „ok.” odczytane ze zdjęć — sprawdź je i odznacz „Wymiary elementów są orientacyjne”. **Szkice** (Monza XL, Bergamo XL, Modena Lux, Lunaro, Altezza, Grant, Luna) czekają na brakujące dane; pulpit panelu pokazuje, czego brakuje. W zakładce „Opis i wymiary” jest też tabela **Wypełnienie** (rodzaj i gęstość pianek) — pusta nie pokazuje się w sklepie. Z tych pól sama powstaje **Karta produktu** do druku (`/produkt/…/karta`). **Pozostałe produkty** to propozycje oferty: nazwy, ceny i opisy są wymyślone na potrzeby prezentacji, a zdjęcia (poza sofami Bergen, Lund i Visby) są wizualizacjami. Zanim je sprzedasz, ustal, że możesz je wykonać w podanych wymiarach i cenie, i podmień zdjęcia — albo usuń te produkty. Przykładowe narożniki Oslo, Stavanger i Kalmar są ukryte (szkice).
4. **Metody dostawy** — *Sklep → Metody dostawy*: prawdziwe ceny i opis (na start: kurier 19 zł, od 299 zł bezpłatnie; ten próg jest też w tekstach strony głównej i na pasku u góry), potem odznacz „Dane przykładowe”.
5. **Płatności** — *Ustawienia sklepu → Zamówienia i płatności*: numer rachunku do przelewów, ewentualna dopłata za pobranie.
6. **Regulamin i strony informacyjne** — *Treści → Strony*: szkice mają miejsca oznaczone `[UZUPEŁNIJ: …]` (na stronie podświetlone na żółto). Uzupełnij je, a następnie odznacz „Treść przykładowa”. **Regulamin, politykę prywatności i zasady zwrotów pokaż prawnikowi** — szkice są punktem wyjścia, nie poradą prawną.
7. **Producent (GPSR)** — *Ustawienia sklepu → Firma*: zaznacz, że producentem jesteś Ty, albo podaj dane producenta.
8. **Poczta** — dane SMTP w ustawieniach hostingu (krok 2 powyżej). Złóż zamówienie testowe i sprawdź, czy e-mail doszedł.
9. Zalecane: teksty strony głównej (*Treści → Strona główna*) i adres do powiadomień o zamówieniach.

Gdy wszystko gotowe: *Ustawienia sklepu → Sklep → Stan sklepu → „Uruchomiony — sprzedaż włączona”*. Od tej chwili wyszukiwarki mogą indeksować sklep, a zamówienia są prawdziwe.

Zamówienia testowe możesz usunąć w panelu. Numeracja nie wraca do początku — pierwsze prawdziwe zamówienie dostanie kolejny numer (to bezpieczne: numery nigdy się nie powtarzają).

### Codzienna praca

**Zamówienia** (*Sprzedaż → Zamówienia*)

- Nowe zamówienie przychodzi e-mailem i pojawia się na pulpicie.
- Przelew wpłynął? Ustaw *Płatność → Opłacone* — klient dostanie e-mail „Płatność zaksięgowana”.
- Wysyłasz mebel? Wpisz numer przesyłki i link do śledzenia (zakładka *Realizacja*), ustaw *Status → Wysłane* — klient dostanie e-mail z tymi danymi.
- Z prawej strony zamówienia widać, czy e-maile faktycznie wyszły. Jeśli nie (np. poczta była niedostępna), pojawia się przycisk **„Wyślij ponownie”**.
- Zamówień nie usuwaj — anuluj je statusem „Anulowane”, żeby zachować historię.

**Produkty**

- Każdy kolor ma własne zdjęcia; pierwsze zdjęcie pierwszego dostępnego koloru jest zdjęciem głównym.
- *Cena promocyjna* niższa od regularnej włącza promocję: sklep sam pokaże przekreśloną cenę, procent obniżki, kwotę „Oszczędzasz…” i **najniższą cenę z 30 dni przed obniżką** (wymóg prawny).
- *Promocja od / do* (pola pod ceną promocyjną) planują promocję z wyprzedzeniem: zacznie się i skończy sama, o podanej godzinie. Przy terminie końca sklep pokazuje datę, a w ostatnich trzech dniach — odliczanie. Po końcu zamówienia przechodzą już po cenie regularnej.
- Produkty w trwającej promocji trafiają same do sekcji *Promocje* na stronie głównej (od największej obniżki) i pod filtr *Promocje* na liście produktów (`/sklep?filtr=promocje` — ten adres możesz wstawić do menu albo reklamy). Filtr *Dostępne od ręki* pokazuje produkty z dostępnością „Dostępny od ręki”.
- *Dostępność → Chwilowo niedostępny* wyłącza możliwość zakupu, ale zostawia produkt w ofercie.
- Zdjęcia najlepiej na białym tle, w poziomie, min. 2000 px szerokości — sklep sam przygotuje mniejsze wersje.

**Konfigurator i tkaniny**

- *Sklep → Tkaniny* to próbnik: tkanina, jej kolory, właściwości i **dopłata w procentach** ceny mebla (0 = w cenie). Dane startowe są przykładowe — wpisz tkaniny, które naprawdę oferujesz, i odznacz „Dane przykładowe”.
- W produkcie, w zakładce *Konfiguracja*: tkaniny do wyboru i — przy narożniku — strona szezlonga. Nóżki są nieobowiązkowe: gdy lista jest pusta, klient nic nie wybiera. Na start zaznaczony jest kolor ze zdjęć.
- Wymiar wpisujesz raz, w zakładce *Opis i wymiary*. Ten sam model w innym wymiarze to osobny produkt: otwórz go i wybierz *Powiel*, a potem zmień nazwę, wymiary i cenę.
- **Zwroty liczą się same**: kolor, który ma zdjęcia w *Zdjęcia i kolory*, jest wersją standardową z 14-dniowym zwrotem. Każda inna tkanina to szycie na zamówienie, bez zwrotu. Tę zasadę potwierdź z prawnikiem: przepisy wyłączają zwrot rzeczy wykonanych na zamówienie, ale przy tkaninie wybieranej z gotowej listy bywa to sporne. Reklamacja przysługuje zawsze.
- **Materac albo inny towar kupowany gotowy**: w *Konfiguracji* dodaj rozmiary, każdy z dopłatą do ceny podstawowej, a w *Producent i bezpieczeństwo* zaznacz *Kupuję ten produkt gotowy od producenta*. Taki produkt nie dostaje karty warsztatowej, a po potwierdzeniu zamówienia trafia w *Zadaniach* na listę „Zamów u dostawcy”. Do łóżka sklep podpowiada materac w tym samym rozmiarze. Jeśli model ma kilka wysokości, przy każdym rozmiarze wpisz też *Wysokość*: klient wybierze ją osobno. Wersje nazwane „Pokrowiec …” (np. „Pokrowiec Aloevera”) sklep pokazuje jako wybór pokrowca, a pozostałe jako kolor.
- **Materace producenta FDM**: 90 modeli i 21 nakładek jest w `src/seed/mattresses.json` (warstwy, rozmiary i ceny z grudnia 2026). Po wgraniu zmieniasz je już tylko w panelu. Cen nie pobieramy sami, więc po zmianie cennika producenta popraw je ręcznie.
- **Długie listy** otwierają się po 24 produkty, a przycisk *Pokaż więcej* dokłada następne.
- Masz zdjęcia mebla w innym kolorze? Dodaj je w *Zdjęcia i kolory* jako nowy kolor, wskaż tkaninę z próbnika i nazwij kolor tak samo jak w Tkaninach — sklep pokaże je po wybraniu tego koloru.
- Cenę liczy serwer: cena mebla + procent za tkaninę (zaokrąglony do pełnych 10 zł) + ewentualna dopłata za nóżki.

**Kategorie i pomieszczenia** (*Sklep → Kategorie*)

- Zaznacz przy kategorii pomieszczenia, a jej produkty pojawią się na stronach *Salon*, *Sypialnia*, *Jadalnia* i *Przedpokój*, w menu i na stronie głównej. Pusta kategoria nie jest widoczna.
- *Tytuł w Google* w kategorii to tekst, który widać w wynikach wyszukiwania. Pisz go tak, jak szukają klienci, np. „Narożniki rozkładane z funkcją spania”.
- Sklep sam tworzy strony pod częste wyszukiwania, np. „Łóżka tapicerowane 160×200” albo „Materace kieszeniowe”. Strona powstaje, gdy pasują do niej co najmniej dwa produkty, i trafia pod listę kategorii oraz do mapy strony.
- Zdjęcie kategorii jest nieobowiązkowe — bez niego sklep pokazuje pierwszy produkt.
- Zdjęcia pomieszczeń na stronie głównej: *Treści → Strona główna → Pomieszczenia*.

**Zestawy i rabaty**

- *Produkt → Dobierz do kompletu*: wskaż do 6 pasujących produktów (na stronie widać 4 pierwsze). Gdy lista jest pusta, sklep sam dobiera meble do tego samego pomieszczenia.
- *Ustawienia sklepu → Rabaty*: rabat na każdy kolejny produkt (na start włączony, 10%). Najdroższa rzecz kosztuje normalnie, każda następna mniej. Wyłączysz go jednym kliknięciem.
- *Sklep → Kody rabatowe*: procent albo kwota, z terminem, minimalną wartością zakupów i liczbą użyć.
- Rabaty się nie sumują (wygrywa korzystniejszy) i nie obejmują produktów w promocji. Kwotę liczy serwer i zapisuje w zamówieniu.
- Zanim ogłosisz publicznie kod na konkretne produkty, sprawdź zasady dyrektywy Omnibus: przy takiej obniżce trzeba podać najniższą cenę z 30 dni.

**Opinie klientów** (*Sprzedaż → Opinie klientów*)

- Opinię wystawia tylko osoba, która kupiła produkt: formularz jest na stronie jej zamówienia i pojawia się, gdy ustawisz status „Wysłane” albo „Zrealizowane”. Po ustawieniu „Zrealizowane” klient dostaje e-mail z prośbą o opinię (raz na zamówienie).
- Nowa opinia ma stan „Do sprawdzenia” i nie jest widoczna w sklepie, dopóki nie ustawisz „Opublikowana”. Liczbę czekających opinii widać na pulpicie, przychodzi też e-mail.
- **Publikuj także opinie krytyczne** — ukrywanie negatywnych i dodawanie zmyślonych opinii jest zakazane (dyrektywa Omnibus). Odrzucaj tylko spam, obraźliwe treści i dane osobowe, zawsze z podaniem powodu — klient dostaje go e-mailem i może się odwołać (zasady są w §9 regulaminu). Na każdą opinię możesz odpowiedzieć w polu *Odpowiedź sklepu*.
- Gwiazdki pojawiają się same: przy nazwie produktu, na kartach, na stronie głównej i w danych dla Google. Produkt bez opinii nie pokazuje gwiazdek.
- Opinie z zamówień testowych znikają ze sklepu, gdy uruchomisz sprzedaż.

**Odstąpienia od umowy** (*Sprzedaż → Odstąpienia od umowy*)

- Klient odstępuje od umowy na stronie `/odstapienie` (odnośnik „Odstąp od umowy tutaj” jest w stopce, na stronie zamówienia i w e-mailach). Potwierdza w drugim kroku i dostaje e-mail z treścią oświadczenia, datą i godziną. To unijny wymóg dla sklepów internetowych.
- Nowe zgłoszenia widać na pulpicie, przychodzi też e-mail. Masz 14 dni na zwrot pieniędzy; możesz poczekać, aż mebel wróci albo klient potwierdzi nadanie.
- Pole *Potwierdzenie dla klienta* mówi, czy e-mail wyszedł. Jeśli nie — wyślij potwierdzenie ręcznie.
- Zgłoszenie bez zamówienia (numer i e-mail nie pasują) też trzeba rozpatrzyć.

**Wiadomości** (*Sprzedaż → Wiadomości*) — zapytania z formularza kontaktowego, zamówienia bezpłatnych próbek tkanin (rodzaj „Próbki tkanin”, z listą kolorów i adresem), zapisy do newslettera i prośby o powiadomienie, gdy niedostępny produkt wróci do sprzedaży (rodzaj „Newsletter / powiadomienie”; przy prośbie widać produkt). Ustawienia próbek (włączenie, limit, tekst dla klienta) są w *Ustawieniach sklepu*. Odpowiadasz zwykłym e-mailem (odpowiedź na powiadomienie trafia prosto do klienta).

**Panel pracy** (`/praca`)

- *Produkcja → Pracownicy*: załóż każdemu konto (nazwa użytkownika, hasło, działy). Pracownik loguje się na telefonie na stronie `/praca`. Nie widzi panelu sklepu, danych klientów, cen sprzedaży ani pracy innych osób. Gdy odchodzi, odznacz *Aktywne konto* — straci dostęp od razu.
- *Produkcja → Cennik i zasady pracy*: stawka za sztukę elementu w każdym dziale. Mebel z inną stawką ma ją w swojej karcie warsztatowej. Bez stawki pracownik widzi „stawka do ustalenia”, a dnia nie da się zatwierdzić.
- *Produkcja → Karty warsztatowe*: elementy, wymiary i działy każdego mebla. Karta powstaje sama z produktu; wymiary z dopiskiem „ok.” są wyliczone, więc rysunek ma ostrzeżenie „Projekt”, dopóki nie zaznaczysz *Wymiary sprawdzone*. Własny rysunek (PDF, zdjęcie) dodasz w tej samej karcie.
- Zamówienie ze statusem *Potwierdzone* albo *W realizacji* trafia samo do *Zadań*. Jednego elementu nie da się wpisać więcej razy, niż jest w zamówieniu.
- Pracownik wysyła dzień, Ty go zatwierdzasz albo odsyłasz do poprawy (`/praca/zatwierdzanie`). Stawka zapisuje się przy pracy, więc późniejsza zmiana cennika nie rusza dni już zatwierdzonych.
- Przed założeniem kont poinformuj pracowników, jakie dane o ich pracy zapisujesz (RODO).

**Kalendarz zamówień** (`/praca/kalendarz`) — dzień wysyłki każdego zamówienia w toku. Termin liczy się z czasu realizacji, a Ty możesz wpisać własny. Przycisk *Utwórz link* daje adres do kalendarza w telefonie (Google, iPhone); nie ma w nim danych klientów. Obok jest klucz do codziennego raportu.

**Biuro** (`/praca/biuro`) — cztery kroki, które wracają co miesiąc: zatwierdź dni pracy, wypłać wynagrodzenia, wystaw faktury, zapłać za zakupy. Strona otwiera się na poprzednim miesiącu, czyli tym do zamknięcia do 10. dnia. Na dole jest raport do wydruku i pliki do Excela.

- *Wypłaty*: kwota to zatwierdzone dni plus premie, minus zaliczki, podatek i składki, które podaje księgowość. Termin to 10. dzień następnego miesiąca, a gdy wypada w dzień wolny — ostatni dzień roboczy przed nim. **Przelew robisz w swoim banku**: strona podaje numer konta, kwotę i tytuł, a Ty potem klikasz *Zapisz jako wypłacone*. Od tej chwili dni są zamknięte, a pracownik widzi wypłatę u siebie. Potrącenie inne niż podatek, składki i zaliczka zwykle wymaga pisemnej zgody pracownika.
- *Faktury*: opłacone albo wysłane zamówienie firmowe czeka na liście *Do wystawienia*. Klientowi prywatnemu wystawisz fakturę po numerze zamówienia. Najpierw uzupełnij *Ustawienia → Firma*: dane firmy, NIP i to, czy jesteś płatnikiem VAT. Wystawionej faktury nie da się zmienić; korektę po zwrocie zrób z księgowością.
- *KSeF*: strona przygotowuje plik w formacie FA(3), sprawdzony z urzędowym wzorem. Wczytujesz go w bezpłatnej Aplikacji Podatnika KSeF, a nadany numer wpisujesz przy fakturze. Strona sama nie łączy się z KSeF.
- *Zakupy*: dodaj fakturę z terminem płatności, a strona przypomni o niej, zanim minie. Tej samej faktury nie da się wpisać dwa razy.
- *Zgłoszenia anonimowe*: adres `/zgloszenie` daj zespołowi. Zapisuje się tylko temat, treść i dzień. Autor dostaje kod, którym przeczyta Twoją odpowiedź.

**Projekty na wymiar** (`/praca/projekty`, widzi je tylko właściciel)

- *Nowy projekt* wymaga imienia, nazwiska i adresu klienta. Te dane są na każdej stronie projektu i na wydrukach.
- *Zdjęcia*: zrób zdjęcie pomieszczenia albo rysunku, lub wczytaj PDF od architekta i zaznacz strony tego projektu. Wymiar nanosisz dwoma dotknięciami i liczbą. Gdy na stronie jest kilka rysunków, wytnij każdy przyciskiem *Fragment*: odczyt będzie dokładniejszy.
- *Odczytaj i zrób projekt* wysyła obraz do usługi AI i pokazuje odczyt obok rysunku. Żółte pola są niepewne lub puste. Do projektu trafia dopiero to, co zatwierdzisz. Funkcję włącza ustawienie `AI_GATEWAY_MODEL` na hostingu.
- *Projekt 3D*: szafki z biblioteki przesuwasz myszą lub palcem, a wymiary i podział zmieniasz z boku. Zmiany zapisują się same. Własną szafkę dodasz do biblioteki. Drzwi mogą zasłaniać też wnękę pod spodem, np. pralkę. Przy jednakowych mieszkaniach ustaw *Pomieszczenie → Takich samych kompletów*.
- *Rozpiska*: szafki, formatki z wymiarem do cięcia, lista zakupów, rozkrój arkuszy, plik do Excela i programy woodWOP. *Wycena* i *Oferta* liczą się z tych samych danych.
- Zacznij od *Cennika*: program nie zgaduje cen, tylko wypisuje brakujące. To, co kupujesz gotowe na wymiar (np. fronty ze szkła), oznacz jako *Na wymiar*.

**Codzienny dozór** (`node deploy/dozor.mjs`) — otwiera wszystkie strony i zdjęcia, porównuje ceny na stronie z panelem, pilnuje końca promocji i sprawdza, czy dane klientów są zamknięte. Z dopiskiem `--dostawca` porównuje też ceny materacy z cenami producenta. Niczego nie zmienia. Uruchamia go codzienne zadanie, które przysyła właścicielowi raport; liczby o zamówieniach dołącza po zapisaniu klucza z `/praca/kalendarz`.

**Wejścia do sklepu** — pulpit pokazuje wejścia i ich źródła z 7 dni. Licznik nie używa plików cookie i nie rozpoznaje osób. Linki w reklamach zakończ `?utm_source=nazwa` (np. `?utm_source=ulotka`), a zobaczysz, ile osób z nich weszło.

**Treści** — strony informacyjne, teksty strony głównej, menu i stopka (*Ustawienia sklepu → Menu i stopka*). Stronę „Kontakt” możesz dostosować, tworząc w *Stronach* stronę o adresie `kontakt`.

### Płatności online (opcjonalnie)

Nazwy sekcji w panelu Stripe mogą się różnić od podanych — szukaj części przeznaczonej dla programistów.

1. Załóż konto [Stripe](https://stripe.com/pl) i włącz w nim metody płatności, których chcesz używać (BLIK, Przelewy24, karty).
2. W Stripe: *Developers → API keys* — skopiuj *Secret key* do ustawienia `STRIPE_SECRET_KEY` na hostingu.
3. W Stripe: *Developers → Webhooks → Add endpoint*:
   - adres: `https://twojadomena.pl/platnosc/stripe/webhook`
   - zdarzenia: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`
   - skopiuj *Signing secret* do ustawienia `STRIPE_WEBHOOK_SECRET`.
4. Wdróż sklep ponownie, a w panelu zaznacz *Ustawienia sklepu → Zamówienia i płatności → Płatności online*.
5. **Najpierw przetestuj na kluczach testowych Stripe** (tryb *Test mode*), dopiero potem wpisz klucze produkcyjne.

Klient płaci na stronie Stripe — sklep nie widzi i nie przechowuje danych kart.

### Statystyki i reklamy (opcjonalnie)

**Plik z produktami** jest pod adresem `https://twojadomena.pl/produkty.xml`. Wklej go w Google Merchant Center (*Produkty → Źródła danych → Plik*) albo w katalogu Meta. Ceny, promocje i dostępność aktualizują się same. Dopóki sklep jest w przygotowaniu, plik jest pusty.

Wpisz identyfikator **Google Analytics 4** lub **Meta Pixel** w *Ustawienia sklepu → Wyszukiwarki i analityka*. Sklep sam pokaże klientom baner zgody i uruchomi pomiar **dopiero po zgodzie**. Mierzone są: obejrzenie produktu, dodanie do koszyka, rozpoczęcie zamówienia i zakup. Bez wpisanych identyfikatorów baner się nie pojawia, bo sklep nie używa wtedy żadnych ciasteczek śledzących.

### Co zostało sprawdzone, a co nie

**Sprawdzone** (na wersji produkcyjnej zainstalowanej od zera, na komputerze i ekranie telefonu):

- cały zakup: produkt → koszyk → formularz → zamówienie → strona potwierdzenia; przelew i płatność przy odbiorze;
- walidacja formularzy, zapamiętywanie wpisanych danych, ochrona przed podwójnym zamówieniem;
- wysyłka e-maili przez serwer SMTP (testowy), załączniki, ponowna wysyłka z panelu;
- zmiany statusów w panelu i wynikające z nich e-maile;
- instalacja na pustej bazie oraz kolejne wdrożenie (migracje);
- dostępność: automatyczna kontrola reguł WCAG 2.1 A i AA na najważniejszych stronach — bez zastrzeżeń (nie zastępuje to próby z czytnikiem ekranu);
- szybkość na symulowanym wolnym telefonie: główna treść stron z ofertą pojawia się w 1–1,6 s, układ nie „skacze” w trakcie ładowania;
- plik faktury do KSeF: zgodny z urzędowym wzorem FA(3) — dla firmy, osoby prywatnej i sprzedawcy zwolnionego z VAT;
- ponad 240 testów jednostkowych i 100 testów przeglądarkowych (`pnpm test`, `pnpm test:e2e`).

**Niesprawdzone — zrób to przed startem:**

- **Programy na maszynę Homag** (woodWOP, `.mpr`). Powstały według ogólnie znanego opisu formatu i nie były uruchomione ani w woodWOP, ani na maszynie. Otwórz je, włącz symulację i zrób próbę na odpadzie. Nie zawierają otworów pod prowadnice ani rowków.
- **Odczyt rysunków przez AI** na prawdziwym modelu. Sprawdzono całą drogę wokół niego: wysyłkę, odrzucanie błędnych liczb i zatwierdzanie.
- **Płatności online.** Obsługa powiadomień od Stripe była testowana podpisanymi zgłoszeniami próbnymi; prawdziwe połączenie ze Stripe — nie (wymaga Twojego konta). Przetestuj na kluczach testowych.
- **Faktura w prawdziwym KSeF.** Pierwszy plik wczytaj razem z księgową i sprawdź, czy system nadał numer.
- **Dostarczalność e-maili** u Twojego dostawcy poczty (ustaw rekordy SPF i DKIM domeny, inaczej wiadomości mogą trafiać do spamu).
- **Prawdziwe telefony i przeglądarki inne niż Chrome** (Safari, Firefox) — sprawdzono w emulacji telefonu w Chromium.
- **Google Analytics i Meta Pixel** — sprawdzono, że uruchamiają się dopiero po zgodzie i dostają zdarzenia; nie sprawdzono, co widać w ich panelach.
- **Treści prawne** — szkice wymagają uzupełnienia i przeglądu prawnika.

---

## Dla programisty

### Technologie

Next.js 16 (App Router, React 19) · Payload CMS 3 (panel i API w tej samej aplikacji) · PostgreSQL · Tailwind CSS 4 · Base UI · zustand (koszyk w `localStorage`) · Stripe (opcjonalnie) · nodemailer · vitest · Playwright.

> Next.js w tej wersji różni się od wcześniejszych — przed zmianami w kodzie zajrzyj do `node_modules/next/dist/docs/` (patrz `AGENTS.md`).

### Uruchomienie lokalne

Wymagania: Node.js 22, pnpm 10, PostgreSQL 14 lub nowszy.

```bash
cp .env.example .env        # uzupełnij DATABASE_URI i PAYLOAD_SECRET
pnpm install
pnpm migrate                # tworzy tabele w pustej bazie
pnpm seed                   # dane startowe: 3 produkty, zdjęcia, strony
pnpm dev                    # http://localhost:3000
```

Panel: `http://localhost:3000/admin` (pierwsze konto zakładasz na ekranie logowania albo podając `ADMIN_EMAIL` i `ADMIN_PASSWORD` przed `pnpm seed`).

Bez danych SMTP e-maile nie są wysyłane — sklep zapisuje ostrzeżenie w dzienniku. Ustaw `EMAIL_PREVIEW_DIR`, żeby każda wiadomość zapisywała się jako plik HTML.

### Polecenia

| Polecenie | Działanie |
| --- | --- |
| `pnpm dev` | serwer deweloperski |
| `pnpm build` / `pnpm start` | budowa i uruchomienie wersji produkcyjnej |
| `pnpm deploy:build` | migracje → dane startowe (tylko za pierwszym razem) → budowa. Używane przez hosting. |
| `pnpm migrate` / `pnpm migrate:create nazwa` | wykonanie / utworzenie migracji bazy |
| `pnpm seed` | ręczne wgranie danych startowych (`SEED_FORCE=1` uzupełnia brakujące, niczego nie nadpisuje) |
| `pnpm lint` · `pnpm typecheck` · `pnpm test` | kontrola jakości i testy jednostkowe |
| `pnpm test:e2e` | testy przeglądarkowe na działającym sklepie (`E2E_BASE_URL`) |
| `pnpm generate:types` · `pnpm generate:importmap` | po zmianach w kolekcjach / komponentach panelu |

### Baza danych i migracje

- Tabele tworzą się automatycznie **tylko w `pnpm dev`**. Na serwerze strukturę zmieniają wyłącznie migracje (`src/migrations`).
- Po zmianie pól w kolekcjach: `pnpm migrate:create opis-zmiany`, sprawdź wygenerowany plik i dodaj go do repozytorium. Wdrożenie wykona migrację samo.
- **Nigdy nie uruchamiaj `pnpm dev` na bazie produkcyjnej.** Tryb deweloperski zostawia w bazie znacznik, po którym `payload migrate` zatrzymuje się na pytaniu o potwierdzenie — a tym samym kolejne wdrożenie.
- Numery zamówień pochodzą z tabeli `counters` (jedno polecenie `INSERT … ON CONFLICT … RETURNING`), więc nie powtarzają się nawet przy równoczesnych zamówieniach.
- Wdrożenia podglądowe (Preview) na Vercelu używają tych samych zmiennych co produkcja, o ile ich nie rozdzielisz — dla gałęzi z nowymi migracjami ustaw osobną bazę.
- Dlatego `vercel.json` wyłącza budowę gałęzi `claude/magical-feynman-yb3evn` (dział Projekty, nowe tabele). Usuń ten wpis `git.deploymentEnabled`, gdy właściciel zdecyduje o wdrożeniu.
- `node deploy/proba/build.mjs <katalog>` buduje wersję próbną działu Projekty: ten sam kod, dane w pamięci przeglądarki, bez serwera i bazy.

### Struktura

```
src/
  app/(frontend)/        witryna sklepu (strony, układ, style)
  app/(payload)/         panel administracyjny i API Payload
  app/(praca)/           panel pracowników i właściciela (/praca), osobne logowanie
  app/api/               licznik wejść i dane do codziennego raportu
  collections/, globals/ model danych: produkty, zamówienia, strony, ustawienia…
  components/            komponenty witryny (ui, product, cart, checkout, consent…) i panelu (admin)
  lib/                   logika: ceny, koszyk, zamówienia, e-maile, płatności, SEO, walidacja
  migrations/            migracje bazy
  seed/                  dane startowe (treści i zdjęcia w katalogu /seed)
tests/unit, tests/e2e    testy
```

Kilka zasad, na których opiera się sklep:

- **Kwoty powstają tylko na serwerze** (`src/lib/cart/pricing.ts`). Przeglądarka przysyła identyfikatory i ilości; jeśli suma różni się od tej, którą widział klient, zamówienie nie powstaje i klient potwierdza nowe podsumowanie.
- **Zamówienia i wiadomości** są dostępne wyłącznie dla zalogowanych administratorów; witryna zapisuje je przez serwer. Strona zamówienia klienta jest chroniona losowym kluczem w adresie.
- **Uruchomienie sklepu** blokuje walidacja pola „Stan sklepu” (`src/lib/launch.ts`).
- **Pracownicy** mają osobną kolekcję kont (`employees`). Uprawnienia do sklepu daje wyłącznie konto z kolekcji `users` (`src/access`), a ciasteczko pracownika jest zaszyfrowane i działa tylko pod `/praca`.
- **Projekty na wymiar** (`src/lib/projects`): jeden opis paneli (`build.ts`) zasila widok 3D, rozpiskę, rozkrój i pliki maszynowe. Projekt trzyma kopię cennika, więc zmiana cen nie rusza wydanych ofert. Zapis edytora pilnuje numeru wersji, żeby drugie okno nie nadpisało zmian. Odczyt AI (`reading.ts`) dostaje sam obraz i zaznaczone wymiary, a wynik przechodzi przez `proposal.ts`.
- **Biuro** (`src/lib/office`): wypłaty i zgłoszenia zapisuje tylko serwer, wystawione faktury są niezmienne, a zgłoszenie anonimowe nie ma daty z godziną, adresu IP ani konta.
- **Ruch i dotyk**: animacje tylko `transform`/`opacity`, krótkie, z wariantem dla „ograniczonego ruchu”; efekty najechania tylko na urządzeniach ze wskaźnikiem.

### Serwer VPS w home.pl (lub innym dostawcy)

Zwykły hosting WWW home.pl (pod strony i WordPressa) **nie nadaje się** — sklep potrzebuje Node.js i PostgreSQL. Potrzebny jest **serwer VPS** z Ubuntu 22.04 lub 24.04 (wystarczą 2 GB RAM i 2 rdzenie; 4 GB daje zapas).

1. Kup w home.pl serwer VPS z Ubuntu i zanotuj jego adres IP oraz hasło do konta `root`.
2. W panelu home.pl, w ustawieniach domeny (DNS), ustaw rekord **A** dla domeny i dla `www` na adres IP serwera.
3. Połącz się z serwerem (Windows: program PowerShell, Mac: Terminal): `ssh root@ADRES_IP`.
4. Wklej i uruchom:

   ```bash
   curl -fsSL https://raw.githubusercontent.com/cruncherr/ryd/claude/emilkowalski-ogrngp/deploy/serwer/instaluj.sh -o instaluj.sh && bash instaluj.sh
   ```

   Jeśli repozytorium jest prywatne, skopiuj plik `deploy/serwer/instaluj.sh` na serwer ręcznie (albo wklej jego treść do pliku), a skrypt zapyta o token GitHub z prawem odczytu.
5. Skrypt zapyta o domenę oraz login i hasło do panelu, a potem sam zainstaluje Node.js, bazę danych, sklep, certyfikat HTTPS i codzienną kopię zapasową (`/var/backups/ryd`). Trwa to kilka–kilkanaście minut.
6. Uzupełnij dane poczty (skrzynka z home.pl: serwer, port 465, login, hasło, adres nadawcy) w pliku `/etc/ryd.env` i uruchom `systemctl restart ryd`.

Aktualizacja do nowszej wersji sklepu: uruchom `bash instaluj.sh` ponownie. Dziennik sklepu: `journalctl -u ryd -f`.

### Inny hosting niż Vercel

Wystarczy serwer z Node.js 22 i PostgreSQL:

```bash
pnpm install --frozen-lockfile
pnpm deploy:build
pnpm start            # domyślnie port 3000; ustaw przed nim serwer z HTTPS (np. Caddy lub nginx)
```

Ustaw `NEXT_PUBLIC_SERVER_URL` na publiczny adres sklepu. Bez `BLOB_READ_WRITE_TOKEN` zdjęcia zapisują się w katalogu `/media` — uwzględnij go w kopiach zapasowych razem z bazą.

### Licencje

Kroje pisma Fraunces i Inter — licencja SIL OFL (pliki w `public/fonts`). Umiejętności projektowe użyte podczas prac: [emilkowalski/skills](https://github.com/emilkowalski/skills) (MIT).
