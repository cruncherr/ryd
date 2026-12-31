/**
 * Słowniki używane jednocześnie w panelu administracyjnym, w sklepie i w e-mailach.
 * Jedno źródło prawdy dla nazw statusów widocznych po polsku.
 */

export const AVAILABILITY = [
  { value: 'in_stock', label: 'Dostępny od ręki' },
  { value: 'made_to_order', label: 'Na zamówienie' },
  { value: 'unavailable', label: 'Chwilowo niedostępny' },
] as const

export type Availability = (typeof AVAILABILITY)[number]['value']

export const ORDER_STATUSES = [
  { value: 'new', label: 'Nowe' },
  { value: 'confirmed', label: 'Potwierdzone' },
  { value: 'in_production', label: 'W realizacji' },
  { value: 'shipped', label: 'Wysłane' },
  { value: 'completed', label: 'Zrealizowane' },
  { value: 'cancelled', label: 'Anulowane' },
] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]['value']

export const PAYMENT_STATUSES = [
  { value: 'pending', label: 'Oczekuje na płatność' },
  { value: 'paid', label: 'Opłacone' },
  { value: 'on_delivery', label: 'Płatność przy odbiorze' },
  { value: 'failed', label: 'Płatność nieudana' },
  { value: 'refunded', label: 'Zwrócone' },
] as const

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]['value']

export const PAYMENT_METHODS = [
  { value: 'online', label: 'Płatność online (BLIK, szybki przelew, karta)' },
  { value: 'transfer', label: 'Przelew tradycyjny' },
  { value: 'cod', label: 'Płatność przy odbiorze' },
] as const

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]['value']

export function labelOf<T extends string>(
  options: ReadonlyArray<{ value: T; label: string }>,
  value: T | null | undefined,
): string {
  return options.find((option) => option.value === value)?.label ?? ''
}

/** Adresy stron prawnych, do których odwołuje się formularz zamówienia i stopka. */
export const LEGAL_SLUGS = {
  terms: 'regulamin',
  privacy: 'polityka-prywatnosci',
  returns: 'zwroty-i-reklamacje',
  delivery: 'dostawa-i-platnosci',
} as const

/** Ograniczenia koszyka chroniące przed pomyłkami i nadużyciami. */
export const CART_LIMITS = {
  maxQuantityPerLine: 10,
  maxLines: 20,
} as const

/** Rodzaje tkanin w próbniku — od nich zależy też faktura próbki rysowanej w sklepie. */
export const FABRIC_TYPES = [
  { value: 'velvet', label: 'Welur' },
  { value: 'boucle', label: 'Bouclé' },
  { value: 'chenille', label: 'Szenil' },
  { value: 'corduroy', label: 'Sztruks' },
  { value: 'weave', label: 'Plecionka' },
  { value: 'leather', label: 'Skóra ekologiczna' },
] as const

export type FabricType = (typeof FABRIC_TYPES)[number]['value']

/** Właściwości tkaniny pokazywane klientowi jako krótkie etykiety. */
export const FABRIC_FEATURES = [
  { value: 'easy_clean', label: 'Łatwe czyszczenie wodą' },
  { value: 'water_repellent', label: 'Odporna na płyny' },
  { value: 'pet_friendly', label: 'Odporna na pazurki' },
  { value: 'durable', label: 'Bardzo odporna na ścieranie' },
  { value: 'soft', label: 'Wyjątkowo miękka' },
  { value: 'fire_retardant', label: 'Trudnozapalna' },
  { value: 'oeko_tex', label: 'Certyfikat OEKO-TEX' },
  { value: 'recycled', label: 'Z recyklingu' },
] as const

export type FabricFeature = (typeof FABRIC_FEATURES)[number]['value']

/** Strona szezlonga lub narożnika — tak, jak widzi ją osoba stojąca przed meblem. */
export const SIDES = [
  { value: 'left', label: 'Lewa' },
  { value: 'right', label: 'Prawa' },
] as const

export type Side = (typeof SIDES)[number]['value']

/**
 * Pomieszczenia — drugi sposób szukania mebli obok kategorii (strony /pomieszczenie/…).
 * Do pomieszczenia trafiają wszystkie produkty z kategorii, które mają je zaznaczone w panelu.
 */
export const ROOMS = [
  {
    value: 'salon',
    label: 'Salon',
    lead: 'Miejsce do siedzenia, stolik pod ręką i poduszki, które zbierają kolory w całość.',
  },
  {
    value: 'sypialnia',
    label: 'Sypialnia',
    lead: 'Łóżko, materac w tym samym rozmiarze i ławka w nogach — wszystko, co składa się na spokojną sypialnię.',
  },
  {
    value: 'jadalnia',
    label: 'Jadalnia',
    lead: 'Tapicerowane krzesła i hokery, w których wygodnie siedzi się długo po kolacji, i stół dla sześciu osób.',
  },
  {
    value: 'przedpokoj',
    label: 'Przedpokój',
    lead: 'Miejsce, żeby usiąść i założyć buty, schować drobiazgi i osłonić ścianę miękkimi panelami.',
  },
] as const

export type Room = (typeof ROOMS)[number]['value']

/** Rodzaje kodów rabatowych. */
export const DISCOUNT_KINDS = [
  { value: 'percent', label: 'Procent od produktów' },
  { value: 'amount', label: 'Kwota w złotych' },
] as const

export type DiscountKind = (typeof DISCOUNT_KINDS)[number]['value']

/** Stan opinii klienta. W sklepie widać tylko opublikowane. */
export const REVIEW_STATUSES = [
  { value: 'pending', label: 'Do sprawdzenia' },
  { value: 'published', label: 'Opublikowana' },
  { value: 'rejected', label: 'Odrzucona' },
] as const

export type ReviewStatus = (typeof REVIEW_STATUSES)[number]['value']

/** Obsługa oświadczenia o odstąpieniu od umowy. */
export const WITHDRAWAL_STATUSES = [
  { value: 'new', label: 'Nowe' },
  { value: 'in_progress', label: 'W trakcie zwrotu' },
  { value: 'completed', label: 'Rozliczone' },
] as const

/** Strona z funkcją odstąpienia od umowy — odnośniki w stopce, na stronie zamówienia i w e-mailach. */
export const WITHDRAWAL_PATH = '/odstapienie'
export const WITHDRAWAL_LABEL = 'Odstąp od umowy tutaj'

/** Nagłówek zasad wystawiania opinii w regulaminie (musi zgadzać się z treścią strony). */
export const REVIEW_RULES_HEADING = '§9. Opinie o Towarach'

/** Dopisek przy meblu szytym w tkaninie z próbnika — w koszyku, zamówieniu i e-mailach. */
export const CUSTOM_MADE_NOTE = 'Szyte na zamówienie, bez zwrotu'

/**
 * Gabaryt dostawy wybierany w kategorii: od niego zależy cena transportu. Kolejność ma znaczenie —
 * całe zamówienie jedzie jednym transportem, więc o cenie decyduje największa rzecz w koszyku.
 */
export const DELIVERY_SIZES = [
  { value: 'small', label: 'Paczka (poduszki, panele)' },
  { value: 'medium', label: 'Średni gabaryt (fotele, krzesła, stoliki, materace)' },
  { value: 'large', label: 'Duży mebel (sofy, narożniki, łóżka)' },
] as const

export type DeliverySize = (typeof DELIVERY_SIZES)[number]['value']
