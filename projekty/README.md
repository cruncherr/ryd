# Projekty na wymiar

Osobna aplikacja do projektowania i wyceny mebli na wymiar. Nie jest częścią sklepu: ma własne zależności, własny zapis i własne wydania.

Projekt klienta (imię, nazwisko, adres) → zdjęcie, szkic lub PDF → widok 3D → rozpiska formatek, rozkrój, okucia, wycena, oferta, zadania i pliki na maszynę.

## Uruchomienie

```
pnpm install --ignore-workspace
pnpm check       # typy
pnpm test        # obliczenia
pnpm test:app    # cała aplikacja w przeglądarce, komputer i telefon (wymaga Playwrighta w systemie)
pnpm build       # gotowe pliki w dist/
```

Katalog `dist/` to zwykłe pliki. Działa w nim wszystko poza odczytem rysunków, który potrzebuje strony otwartej w Claude.

## Gdzie są dane

- Na stronie w Claude: w bazie tej strony (`db`) i jej plikach (`assets`). Usunięcie strony usuwa projekty.
- Poza Claude: w pamięci przeglądarki, tylko na tym urządzeniu.

`src/lib/storage.ts` to jedyne miejsce, które zna te dwa sposoby zapisu. Każdy projekt trzyma kopię cennika, więc zmiana cen nie zmienia wydanych ofert.

## Edytor

Działa podobnie do programów stolarskich typu Corpus. Projekt: biblioteka po lewej, widok w środku, lista elementów po prawej, narzędzia na wstążce. Dwuklik na szafce otwiera jej edytor.

- Szafka z biblioteki ma podział na sekcje (`sections`). Dodanie pierwszego elementu zamienia go na osobne elementy (`additions`) o tych samych formatkach: `explode` w `src/lib/elements.ts`.
- Zmiany okleiny, nazwy, płyty i ukrycia pojedynczej formatki są w `edits`, pod stałym kluczem formatki.
- Formuły (`src/lib/formula.ts`) znają szerokość, wysokość, głębokość, własne zmienne i pola elementów, np. `bok_lewy.X + bok_lewy.grubość + 300`. Zero jest w lewym dolnym przednim rogu, a Z w głąb jest ujemne.
- Element ukryty w edytorze szafki nie idzie do rozpiski. Szafka ukryta w projekcie znika tylko z widoku.
- Formatka wiercona z dwóch stron ma drugi program `.mpr`.

## Kreator kuchni

Strona `#kreator` i przycisk „Kreator kuchni” w zakładce Wstaw. Wejście: wymiary całej zabudowy i opis.

- `src/lib/brief.ts`: założenia (układ, długości, sprzęty, materiały). Zapisują się w projekcie w polu `kitchen`.
- `src/lib/kitchen.ts`: układa szafki bez AI. Porównuje wiele układów, dobiera szerokości tak, żeby wypełnić ciąg co do milimetra, i ocenia je tymi samymi zasadami, które widać w „Kontroli projektu”. Każdy wariant przechodzi przez `buildReport`.
- `src/lib/kitchenAi.ts`: AI zamienia opis na zmiany założeń, a po ułożeniu porównuje wynik z opisem i poprawia założenia (najwyżej dwa razy). Program odrzuca poprawkę, która psuje układ. Bez AI opis czytają słowa kluczowe.

Biblioteka mebli jest w `src/lib/library.ts`. Każdy szablon i każdy proponowany rozmiar sprawdza test. Odczyt rysunku zna tylko `CORE_KEYS`.

## Producenci

`src/lib/producers.ts`: płyty laminowane, akryl i lakier, systemy szuflad, okucia i akcesoria.

- Format płyty z `check: true` jest typowy, a nie potwierdzony. Program ostrzega, dopóki właściciel go nie potwierdzi.
- System szuflad bez wszystkich wymiarów nie zgaduje. Prosi o wartości z karty producenta.
- Cen nie ma w kodzie. Zależą od umowy z hurtownią.

## Pliki Homag

Programy `.mpr` (woodWOP) nie były sprawdzone na maszynie. Przed pierwszym użyciem trzeba je otworzyć w woodWOP, zasymulować i zrobić próbę na odpadzie.
