# Projekty na wymiar Implementation Plan

**Goal:** Dział `/praca/projekty`: od zdjęcia do wyceny, rozpisek i plików maszynowych.
**Architecture:** Czysta logika w `src/lib/projects` (schemat zod → budowa paneli → rozkrój, okucia, cena, MPR). Payload trzyma projekt jako sprawdzany JSON. Edytor kliencki na three.js, reszta stron renderowana na serwerze.
**Tech Stack:** Next.js 16, Payload 3, PostgreSQL, zod, three + @react-three/fiber, AI SDK 7 (AI Gateway), fflate, vitest, Playwright.
**Spec:** ../specs/2026-12-31-projekty-na-wymiar-design.md

## Global Constraints
Teksty po polsku, zrozumiałe dla stolarza. Milimetry całkowite. Dostęp tylko `getOwner`/`isAdmin`. Bez zmyślonych cen.

## Review Focus
- Dwa otwarte okna tego samego projektu → drugi zapis odrzucony z komunikatem, bez utraty danych.
- Formatka większa niż arkusz → wymieniona jako niemieszcząca się, nie znika z rozpiski.
- Szafka poza ścianą lub na oknie → ostrzeżenie, nie błąd strony.
- Uszkodzone lub ogromne zdjęcie → komunikat, brak pliku w bazie.
- Brak cen → suma częściowa z jawną listą braków.

## Tasks
- [ ] 1. `types.ts`, `catalog.ts`, `library.ts` — schematy, cennik domyślny bez cen, szafki; `tests/unit/projects.test.ts`
- [ ] 2. `build.ts` — `buildCabinet(cabinet, design, catalog): Built` (panele, wiercenia, okucia); `room.ts` — położenie, ciągi, ostrzeżenia
- [ ] 3. `cutlist.ts` (formatki), `nesting.ts` (rozkrój gilotynowy), `quote.ts` (wycena)
- [ ] 4. `mpr.ts` (woodWOP, CSV, ZIP)
- [ ] 5. Kolekcje `projects`, `project-files`, `project-cabinets`, global `project-settings`, migracja, akcje
- [ ] 6. Strony: lista, nowy, klient, zadania, rozpiska, wycena, oferta, cennik
- [ ] 7. Edytor 3D i widok ściany
- [ ] 8. Zdjęcia, zaznaczanie wymiarów, odczyt AI i ekran sprawdzenia
- [ ] 9. Testy w przeglądarce, dostępność, README, wdrożenie
