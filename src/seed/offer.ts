import type { DeliverySize } from '@/lib/constants'

import { HOMEPAGE_V6, SETTINGS_V6 } from './catalog'

/**
 * Zmiany z wersji 10: ceny mebli bez dostawy, dostawa i wniesienie jako płatne opcje, ceny brakujących mebli
 * oraz etapy pracy przy zamówieniu.
 */

export const DELIVERY_SIZE_BY_CATEGORY: Record<string, DeliverySize> = {
  sofy: 'large',
  narozniki: 'large',
  lozka: 'large',
  materace: 'medium',
  'nakladki-na-materac': 'medium',
  fotele: 'medium',
  krzesla: 'medium',
  'stoliki-i-stoly': 'medium',
  pufy: 'medium',
  lawki: 'medium',
  'panele-scienne': 'small',
  poduszki: 'small',
}

/** `was` — nazwy z poprzednich wersji, które ta metoda zastępuje. */
export const SHIPPING_V10 = [
  {
    was: 'Dostawa kurierska',
    name: 'Dostawa pod adres',
    description: 'Przywozimy pod wejście do budynku. Kierowca dzwoni przed przyjazdem.',
    price: 249,
    priceMedium: 99,
    priceSmall: 19,
    deliveryTime: 'ustalamy telefonicznie, gdy zamówienie jest gotowe',
    active: true,
    sortOrder: 10,
  },
  {
    was: 'Dostawa z wniesieniem',
    name: 'Dostawa z wniesieniem',
    description: 'Wnosimy na dowolne piętro i stawiamy w wybranym pokoju.',
    price: 399,
    priceMedium: 179,
    priceSmall: null,
    deliveryTime: 'ustalamy telefonicznie, gdy zamówienie jest gotowe',
    active: true,
    sortOrder: 20,
  },
  {
    was: 'Odbiór własny',
    name: 'Odbiór własny',
    description: 'Odbierasz zamówienie w naszym zakładzie, po umówieniu się telefonicznie.',
    price: 0,
    priceMedium: 0,
    priceSmall: 0,
    deliveryTime: 'gdy zamówienie jest gotowe',
    // Włączy się po wpisaniu adresu zakładu.
    active: false,
    sortOrder: 30,
  },
]

export const SETTINGS_V10 = {
  announcement: 'Meble z własnej tapicerni · Płatność przy odbiorze · Bezpłatne próbki tkanin',
  seoDescription: SETTINGS_V6.seo.description.replace(' Darmowa dostawa od 299 zł.', ' Dostawa w całej Polsce.'),
}

/** Od wersji 12 część krzeseł robi inny producent, więc hasło nie mówi już o własnej tapicerni. */
export const ANNOUNCEMENT_V12 = 'Meble tapicerowane na zamówienie · Płatność przy odbiorze · Bezpłatne próbki tkanin'

export const HOMEPAGE_V10 = {
  heroText: 'Od sofy po krzesła, wszystko w tkaninie, którą wybierzesz. Za zamówienie możesz zapłacić przy odbiorze.',
  usps: HOMEPAGE_V6.usps.map((item) => (item.title.startsWith('Darmowa dostawa') ? { title: 'Dostawa w całej Polsce', text: 'Pod adres albo z wniesieniem do pokoju' } : item)),
}

/** Etapy z harmonogramu właściciela: dni pracy i czekanie po etapie. Cały cykl to 18 dni roboczych. */
export const STAGES = [
  { name: 'Zamówienie tkaniny i materiałów', days: 1, waitAfter: 7, together: true },
  { name: 'Rozkrój', segment: 'szycie' as const, days: 1, waitAfter: 0, together: false },
  { name: 'Szycie pokrowca', segment: 'szycie' as const, days: 2, waitAfter: 0, together: false },
  { name: 'Stelaż', segment: 'stolarnia' as const, days: 2, waitAfter: 0, together: false },
  { name: 'Pianka', segment: 'wyklejarnia' as const, days: 1, waitAfter: 0, together: false },
  { name: 'Tapicerowanie', segment: 'tapicernia' as const, days: 2, waitAfter: 0, together: false },
  { name: 'Kontrola i pakowanie', days: 1, waitAfter: 0, together: true },
  { name: 'Dostawa', days: 1, waitAfter: 0, together: true },
]
