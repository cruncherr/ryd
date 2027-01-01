import type { Payload } from 'payload'

import { LEGAL_SLUGS } from '@/lib/constants'
import { isEmailConfigured } from '@/lib/email/mailbox'
import type { Setting } from '@/payload-types'

/**
 * Lista kontrolna przed uruchomieniem sklepu. Ta sama lista:
 *  - jest pokazywana na pulpicie panelu,
 *  - blokuje przełączenie sklepu na „Uruchomiony”, dopóki brakuje rzeczy koniecznych.
 * Dzięki temu sklep nie wystartuje z przykładowymi cenami ani bez danych sprzedawcy.
 */
export type ChecklistItem = {
  id: string
  label: string
  hint: string
  done: boolean
  /** Czy brak tej pozycji uniemożliwia uruchomienie sklepu. */
  blocking: boolean
  /** Adres w panelu, pod którym można to uzupełnić. */
  href: string
}

type SettingsLike = Partial<Setting> | null | undefined

const filled = (value: unknown): boolean => typeof value === 'string' && value.trim().length > 0

/** Znacznik miejsc do uzupełnienia w szkicach treści (regulamin, polityka prywatności itd.). */
export const PLACEHOLDER_MARK = '[UZUPEŁNIJ'

export function hasPlaceholder(content: unknown): boolean {
  return content != null && JSON.stringify(content).includes(PLACEHOLDER_MARK)
}

export function isOnlinePaymentConfigured(): boolean {
  return filled(process.env.STRIPE_SECRET_KEY) && filled(process.env.STRIPE_WEBHOOK_SECRET)
}

export async function getLaunchChecklist(
  payload: Payload,
  settingsOverride?: SettingsLike,
): Promise<ChecklistItem[]> {
  const settings: SettingsLike =
    settingsOverride ?? (await payload.findGlobal({ slug: 'settings', depth: 0 }))

  const company = settings?.company
  const contact = settings?.contact
  const payments = settings?.payments
  const manufacturer = settings?.manufacturer

  const [publishedProducts, sampleProducts, shippingMethods, sampleShipping, pages, homepage, sampleFabrics, resold, emailReady] = await Promise.all([
    payload.count({ collection: 'products', where: { _status: { equals: 'published' } } }),
    payload.count({
      collection: 'products',
      where: { and: [{ _status: { equals: 'published' } }, { sampleData: { equals: true } }] },
    }),
    payload.count({ collection: 'shipping-methods', where: { active: { equals: true } } }),
    payload.count({
      collection: 'shipping-methods',
      where: { and: [{ active: { equals: true } }, { sampleData: { equals: true } }] },
    }),
    payload.find({
      collection: 'pages',
      depth: 0,
      limit: 200,
      pagination: false,
      select: { slug: true, title: true, needsReview: true, _status: true, content: true },
    }),
    payload.findGlobal({ slug: 'homepage', depth: 0 }),
    payload.count({
      collection: 'fabrics',
      where: { and: [{ active: { equals: true } }, { sampleData: { equals: true } }] },
    }),
    payload.find({
      collection: 'products',
      depth: 0,
      pagination: false,
      where: { and: [{ _status: { equals: 'published' } }, { resale: { equals: true } }] },
      select: { manufacturer: true },
    }),
    isEmailConfigured(payload),
  ])
  // Rzecz sprzedawana pod marką sklepu ma w przepisach jednego producenta: sprzedawcę (GPSR, art. 3 pkt 8).
  const withoutMaker = settings?.manufacturer?.sameAsSeller ? 0 : resold.docs.filter((doc) => !filled(doc.manufacturer?.name) || !filled(doc.manufacturer?.address)).length

  const legalSlugs = [LEGAL_SLUGS.terms, LEGAL_SLUGS.privacy, LEGAL_SLUGS.returns] as string[]
  const missingLegal = legalSlugs.filter(
    (slug) => !pages.docs.some((doc) => doc.slug === slug && doc._status === 'published'),
  )
  const pagesToReview = pages.docs.filter((doc) => doc._status === 'published' && doc.needsReview)
  // Niewypełnione miejsca w szkicach — sklep nie może ruszyć z tekstem „[UZUPEŁNIJ: …]” w regulaminie.
  const pagesWithPlaceholders = pages.docs.filter(
    (doc) => doc._status === 'published' && !doc.needsReview && hasPlaceholder(doc.content),
  )
  const pagesReady = missingLegal.length === 0 && pagesToReview.length === 0 && pagesWithPlaceholders.length === 0

  const anyPayment =
    Boolean(payments?.transferEnabled) ||
    Boolean(payments?.codEnabled) ||
    (Boolean(payments?.onlineEnabled) && isOnlinePaymentConfigured())

  const transferReady = !payments?.transferEnabled || filled(payments?.bankAccount)

  const manufacturerReady =
    Boolean(manufacturer?.sameAsSeller) || (filled(manufacturer?.name) && filled(manufacturer?.address))

  return [
    {
      id: 'company',
      label: 'Dane sprzedawcy',
      hint: 'Pełna nazwa firmy, adres i NIP. Pojawiają się w regulaminie, stopce i e-mailach.',
      done:
        filled(company?.legalName) &&
        filled(company?.street) &&
        filled(company?.postalCode) &&
        filled(company?.city) &&
        filled(company?.nip),
      blocking: true,
      href: '/praca/uruchomienie#firma',
    },
    {
      id: 'contact',
      label: 'Kontakt dla klientów',
      hint: 'Adres e-mail i telefon widoczne w sklepie.',
      done: filled(contact?.email) && filled(contact?.phone),
      blocking: true,
      href: '/praca/uruchomienie#firma',
    },
    {
      id: 'products',
      label: 'Produkty sprawdzone i opublikowane',
      hint:
        sampleProducts.totalDocs > 0
          ? `Mebli przykładowych, spoza Twojej oferty: ${sampleProducts.totalDocs}. Zaznacz te, które robisz. Reszta zniknie przy uruchomieniu.`
          : 'Co najmniej jeden opublikowany produkt z prawdziwą ceną i wymiarami.',
      done: publishedProducts.totalDocs > 0 && sampleProducts.totalDocs === 0,
      blocking: true,
      href: '/praca/uruchomienie#meble',
    },
    {
      id: 'supplier',
      label: 'Producent rzeczy kupowanych gotowych',
      hint:
        withoutMaker > 0
          ? `Bez nazwy i adresu producenta: ${withoutMaker}. Przepisy (GPSR) wymagają ich w każdej ofercie.`
          : 'Każdy produkt kupowany gotowy ma nazwę i adres producenta.',
      done: withoutMaker === 0,
      blocking: true,
      href: '/admin/collections/products',
    },
    {
      id: 'fabrics',
      label: 'Tkaniny i dopłaty sprawdzone',
      hint:
        sampleFabrics.totalDocs > 0
          ? `Tkanin z danymi przykładowymi: ${sampleFabrics.totalDocs}. Wpisz nazwy, kolory, właściwości i dopłaty, które naprawdę oferujesz, i odznacz „Dane przykładowe”.`
          : 'Tkaniny w próbniku mają prawdziwe nazwy, kolory i dopłaty.',
      done: sampleFabrics.totalDocs === 0,
      blocking: true,
      href: '/admin/collections/fabrics',
    },
    {
      id: 'shipping',
      label: 'Metody dostawy',
      hint:
        sampleShipping.totalDocs > 0
          ? `Metod dostawy z przykładową ceną: ${sampleShipping.totalDocs}. Ustaw prawdziwe ceny i odznacz „Dane przykładowe”.`
          : 'Co najmniej jedna aktywna metoda dostawy z prawdziwą ceną.',
      done: shippingMethods.totalDocs > 0 && sampleShipping.totalDocs === 0,
      blocking: true,
      href: '/admin/collections/shipping-methods',
    },
    {
      id: 'payments',
      label: 'Płatności',
      hint: transferReady
        ? 'Włączona co najmniej jedna forma płatności.'
        : 'Przelew tradycyjny jest włączony, ale brakuje numeru rachunku bankowego.',
      done: anyPayment && transferReady,
      blocking: true,
      href: '/praca/uruchomienie#firma',
    },
    {
      id: 'legal',
      label: 'Regulamin i strony informacyjne',
      hint:
        missingLegal.length > 0
          ? 'Brakuje opublikowanej strony: regulamin, polityka prywatności lub zwroty i reklamacje.'
          : pagesToReview.length > 0
            ? `Do sprawdzenia: ${pagesToReview
                .map((doc) => doc.title)
                .join(', ')}. Przeczytaj je (regulamin najlepiej z prawnikiem) i zaakceptuj.`
            : pagesWithPlaceholders.length > 0
              ? `W treści zostały niewypełnione miejsca [UZUPEŁNIJ]: ${pagesWithPlaceholders.map((doc) => doc.title).join(', ')}. Uzupełnij je albo usuń.`
              : 'Regulamin, polityka prywatności oraz zwroty i reklamacje są opublikowane i sprawdzone.',
      done: pagesReady,
      blocking: true,
      href: '/praca/uruchomienie#dokumenty',
    },
    {
      id: 'manufacturer',
      label: 'Dane producenta (GPSR)',
      hint: 'Zaznacz, że producentem jest sprzedawca, albo podaj nazwę i adres producenta.',
      done: manufacturerReady,
      blocking: true,
      href: '/admin/globals/settings',
    },
    {
      id: 'email',
      label: 'Wysyłka e-maili',
      hint: 'Podłącz skrzynkę, z której sklep wysyła wiadomości. Bez niej klient nie dostanie potwierdzenia zamówienia.',
      done: emailReady,
      blocking: true,
      href: '/praca/uruchomienie#poczta',
    },
    {
      id: 'homepage',
      label: 'Teksty strony głównej',
      hint: 'Przejrzyj hasła i opisy na stronie głównej, dopasuj je do swojej oferty i odznacz „Teksty przykładowe”.',
      done: !homepage?.needsReview,
      blocking: false,
      href: '/admin/globals/homepage',
    },
    {
      id: 'orderEmail',
      label: 'Powiadomienia o zamówieniach',
      hint: 'Adres, na który sklep wysyła informację o każdym nowym zamówieniu.',
      done: filled(settings?.orders?.notificationEmail),
      blocking: false,
      href: '/praca/uruchomienie#firma',
    },
    {
      id: 'online',
      label: 'Płatności online (opcjonalnie)',
      hint: 'BLIK, szybkie przelewy i karty przez Stripe. Sklep działa też bez nich: z przelewem tradycyjnym i płatnością przy odbiorze.',
      done: Boolean(payments?.onlineEnabled) && isOnlinePaymentConfigured(),
      blocking: false,
      href: '/admin/globals/settings',
    },
  ]
}

export function blockingProblems(checklist: ChecklistItem[]): ChecklistItem[] {
  return checklist.filter((item) => item.blocking && !item.done)
}
