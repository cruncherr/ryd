/** Ogólne zasady działów na rysunkach warsztatowych — propozycja na start, właściciel zmienia ją w panelu. */
export const WORKSHOP_RULES = {
  stolarnia: [
    'Zanim zaczniesz ciąć, porównaj wymiary na rysunku z zamówieniem.',
    'Sprawdź kąty i równe przekątne stelaża.',
    'Zeszlifuj ostre krawędzie, na których leży pianka lub tkanina.',
    'Gotowy stelaż nie chwieje się i nie skrzypi.',
  ].join('\n'),
  wyklejarnia: [
    'Użyj pianki z rysunku. Rodzaj i gęstość muszą się zgadzać.',
    'Klej nakładaj równo, przy włączonej wentylacji.',
    'Pianka nie marszczy się i nie odstaje na krawędziach.',
  ].join('\n'),
  szycie: [
    'Zanim zaczniesz kroić, porównaj tkaninę i kolor z zamówieniem.',
    'Sprawdź, czy tkanina nie ma skaz.',
    'Pilnuj kierunku włosa i wzoru na wszystkich elementach.',
    'Szwy są proste, bez przepuszczonych ściegów.',
  ].join('\n'),
  tapicernia: [
    'Sprawdź z zamówieniem, po której stronie jest szezlong.',
    'Tkanina jest naciągnięta równo, bez fałd i skręconych szwów.',
    'Sprawdź funkcję spania, pojemnik i zagłówki.',
    'Policz nóżki i okucia, a gotowy mebel wyczyść przed pakowaniem.',
  ].join('\n'),
}
