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

## Producenci

`src/lib/producers.ts`: płyty laminowane, akryl i lakier, systemy szuflad, okucia i akcesoria.

- Format płyty z `check: true` jest typowy, a nie potwierdzony. Program ostrzega, dopóki właściciel go nie potwierdzi.
- System szuflad bez wszystkich wymiarów nie zgaduje. Prosi o wartości z karty producenta.
- Cen nie ma w kodzie. Zależą od umowy z hurtownią.

## Pliki Homag

Programy `.mpr` (woodWOP) nie były sprawdzone na maszynie. Przed pierwszym użyciem trzeba je otworzyć w woodWOP, zasymulować i zrobić próbę na odpadzie.
