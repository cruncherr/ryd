# Projekty mebli na wymiar — projekt

> Dokument opisuje pierwszą wersję, budowaną w panelu sklepu. Od 31.12.2026 narzędzie jest osobną aplikacją: ma własny zapis i nie korzysta z bazy ani logowania sklepu. Aktualny opis: `../README.md`.

**Po co.** Skrócić drogę od pomiaru do wyceny i produkcji. Jedno źródło prawdy: projekt szafek. Z niego wynikają widok 3D, formatki, rozkrój, okucia, cena, zadania i pliki maszynowe.

**Zatwierdzone przez właściciela (31.12.2026):** dział „Projekty” w `/praca`, widoczny tylko dla właściciela; klient (imię, nazwisko, adres) przy każdym projekcie; zdjęcie lub rysunek → sprawdzenie odczytu → edytor 3D; biblioteka szafek i własne szafki; rozpiski; wycena i oferta bez kosztów; lista zadań; pliki dla Homaga (woodWOP `.mpr` i lista formatek CSV). Zmiany będą dochodzić w trakcie.

## Zasady
- Wymiary w milimetrach, liczby całkowite. Czysta logika w `src/lib/projects`, bez bazy i Reacta.
- Panel (formatka) ma jedno miejsce w przestrzeni; 3D, rozpiska i wiercenia liczą się z tego samego opisu.
- Żadnych zmyślonych cen: puste ceny są wymienione przy wycenie jako brakujące.
- Projekt przechowuje kopię cennika, więc zmiana cennika nie zmienia starych ofert. Aktualizacja na przycisk.
- Do AI trafia tylko zdjęcie (bez metadanych) i zaznaczone wymiary, nigdy dane klienta z formularza. Odczyt niczego nie zapisuje bez zatwierdzenia.
- Dane klientów i zdjęcia widzi wyłącznie właściciel.

## Konstrukcja szafki
Boki na pełną wysokość, wieńce między bokami, plecy nakładane, fronty nakładane. Szafka to stos sekcji od dołu: drzwi, szuflady, wnęka, otwarta. Między sekcjami półka stała (poza parą drzwi–szuflady). Szafy składa się z modułów. Narożnik: szafka ślepa.
Połączenia: konfirmat (Ø7 na wylot w boku, Ø5×50 w czole) albo kołek (Ø8).

## Ograniczenia pierwszej wersji
Pomieszczenie prostokątne; bez skosów. Bez wierceń pod prowadnice i bez rowków (zależą od producenta okuć). Pliki `.mpr` nie były uruchamiane na maszynie.

## Rozważone podejścia
1. **Dział w istniejącym panelu (wybrane)** — wspólne logowanie, baza, hosting i wygląd.
2. Osobna aplikacja — drugi hosting i logowanie bez korzyści.
3. Wtyczka do programu CAD — wymaga licencji i komputera, nie działa na telefonie u klienta.

## Uzupełnienie po próbie na prawdziwym projekcie architekta

- Źródłem bywa wielostronicowy PDF w centymetrach: strony wybiera się z miniatur, a pojedynczy rysunek można wyciąć przed odczytem.
- `design.copies`: liczba takich samych kompletów. Mnoży formatki, okucia, obrzeża, blaty i robociznę; transport jest jeden.
- `board.ordered`: materiał kupowany gotowy na wymiar (szkło), liczony z metra, bez rozkroju, okleiny i programów.
- Blaty liczone są z odcinków, a nie z sumy długości. Blendy, półki i same fronty nie liczą się jako szafki.
- Element dłuższy niż dopuszcza program nie znika po cichu: odczyt dodaje uwagę, żeby go podzielić.
