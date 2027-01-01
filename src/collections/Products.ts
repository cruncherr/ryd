import type { CollectionAfterChangeHook, CollectionBeforeChangeHook, CollectionBeforeDeleteHook, CollectionConfig } from 'payload'

import { isAdmin, isAdminField, nobodyField, publishedOrAdmin } from '@/access'
import { amountField } from '@/fields/amount'
import { polishSlugField } from '@/fields/slug'
import { revalidateAfterChange, revalidateAfterDelete } from '@/hooks/revalidate'
import { AVAILABILITY, SIDES } from '@/lib/constants'
import { effectivePrice } from '@/lib/money'
import { appendPriceHistory, type PriceHistoryEntry } from '@/lib/priceHistory'
import type { Product } from '@/payload-types'

/**
 * Zapisuje historię cen opublikowanego produktu. Dzięki niej sklep sam pokazuje
 * przy obniżce „najniższą cenę z 30 dni przed obniżką”.
 *
 * Promocja z terminem kończy się sama, bez zapisu w panelu — przy najbliższej zmianie
 * dopisujemy więc powrót do ceny regularnej z dokładną datą końca promocji.
 */
const recordPriceHistory: CollectionBeforeChangeHook = ({ data, originalDoc, context }) => {
  const merged = { ...(originalDoc ?? {}), ...data }
  if (merged._status !== 'published' || typeof merged.price !== 'number') return data

  // Dane przykładowe przed uruchomieniem sklepu: ceny testowe nie obowiązywały naprawdę.
  let history = (context?.resetPriceHistory ? [] : (originalDoc?.priceHistory ?? [])) as PriceHistoryEntry[]
  if (!context?.resetPriceHistory && originalDoc && typeof originalDoc.price === 'number') {
    // Poprzednia promocja z terminem zaczęła się i skończyła sama — dopisujemy jej faktyczne daty.
    const now = Date.now()
    const startedAt = originalDoc.saleStartsAt ? new Date(originalDoc.saleStartsAt) : null
    const endedAt = originalDoc.saleEndsAt ? new Date(originalDoc.saleEndsAt) : null
    const hadSale = typeof originalDoc.salePrice === 'number' && originalDoc.salePrice > 0 && originalDoc.salePrice < originalDoc.price
    if (hadSale && startedAt && startedAt.getTime() <= now && (!endedAt || startedAt < endedAt)) {
      history = appendPriceHistory(history, originalDoc.salePrice, startedAt)
    }
    if (hadSale && endedAt && endedAt.getTime() <= now) history = appendPriceHistory(history, originalDoc.price, endedAt)
  }
  data.priceHistory = appendPriceHistory(
    history,
    effectivePrice({ price: merged.price, salePrice: merged.salePrice, saleStartsAt: merged.saleStartsAt, saleEndsAt: merged.saleEndsAt }),
  )
  return data
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

/** Każdy produkt ma swoją kartę warsztatową (elementy, wymiary, stawki dla pracowników). */
const keepWorkshopCard: CollectionAfterChangeHook<Product> = async ({ doc, req }) => {
  const { ensureWorkshopCard } = await import('@/lib/production/cards')
  await ensureWorkshopCard(req, doc)
  return doc
}

const removeWorkshopCard: CollectionBeforeDeleteHook = async ({ id, req }) => {
  await req.payload.delete({ collection: 'workshop-cards', where: { product: { equals: id } }, req })
}

export const Products: CollectionConfig = {
  slug: 'products',
  labels: { singular: 'Produkt', plural: 'Produkty' },
  admin: {
    useAsTitle: 'title',
    group: 'Sklep',
    defaultColumns: ['title', 'category', 'price', 'salePrice', 'availability', '_status'],
    listSearchableFields: ['title', 'slug'],
    description:
      'Meble w ofercie. Zapisz jako szkic, aby przygotować produkt spokojnie; w sklepie widoczne są tylko produkty opublikowane.',
  },
  defaultSort: 'sortOrder',
  access: {
    read: publishedOrAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
    readVersions: isAdmin,
  },
  versions: {
    drafts: true,
    maxPerDoc: 25,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Nazwa produktu',
      required: true,
      admin: { placeholder: 'np. Sofa rozkładana Lund' },
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Podstawowe',
          fields: [
            {
              name: 'category',
              type: 'relationship',
              relationTo: 'categories',
              label: 'Kategoria',
              required: true,
            },
            {
              name: 'shortDescription',
              type: 'textarea',
              label: 'Krótki opis',
              maxLength: 240,
              admin: {
                description:
                  'Jedno–dwa zdania pod nazwą produktu. Trafia też do wyników wyszukiwania i udostępnień.',
              },
            },
            {
              type: 'row',
              fields: [
                amountField({
                  name: 'price',
                  label: 'Cena (zł brutto)',
                  required: true,
                  description: 'Cena regularna z VAT.',
                  width: '50%',
                }),
                {
                  ...amountField({
                    name: 'salePrice',
                    label: 'Cena promocyjna (zł brutto)',
                    description:
                      'Zostaw puste, jeśli nie ma promocji. Sklep sam pokaże przekreśloną cenę regularną i najniższą cenę z 30 dni.',
                    width: '50%',
                  }),
                  validate: (value: unknown, { siblingData }: { siblingData: unknown }) => {
                    if (value === null || value === undefined || value === '') return true
                    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
                      return 'Podaj kwotę większą od zera albo zostaw pole puste.'
                    }
                    const price = (siblingData as { price?: unknown })?.price
                    if (typeof price === 'number' && value >= price) {
                      return 'Cena promocyjna musi być niższa od ceny regularnej.'
                    }
                    return true
                  },
                },
              ],
            },
            {
              type: 'row',
              admin: { condition: (_data, siblingData) => typeof siblingData?.salePrice === 'number' && siblingData.salePrice > 0 },
              fields: [
                {
                  name: 'saleStartsAt',
                  type: 'date',
                  label: 'Promocja od',
                  admin: {
                    width: '50%',
                    date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' },
                    description: 'Puste — od razu. Promocja zacznie się sama o tej godzinie.',
                  },
                },
                {
                  name: 'saleEndsAt',
                  type: 'date',
                  label: 'Promocja do',
                  admin: {
                    width: '50%',
                    date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' },
                    description: 'Puste — bez końca. Sklep pokaże licznik do końca promocji i sam wróci do ceny regularnej.',
                  },
                  validate: (value: unknown, { siblingData }: { siblingData: unknown }) => {
                    if (!value) return true
                    const start = (siblingData as { saleStartsAt?: unknown })?.saleStartsAt
                    if (typeof start === 'string' && new Date(String(value)).getTime() <= new Date(start).getTime()) {
                      return 'Koniec promocji musi być późniejszy niż jej początek.'
                    }
                    return true
                  },
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'availability',
                  type: 'select',
                  label: 'Dostępność',
                  required: true,
                  defaultValue: 'made_to_order',
                  options: AVAILABILITY.map(({ value, label }) => ({ value, label })),
                  admin: { width: '40%' },
                },
                {
                  name: 'leadTime',
                  type: 'text',
                  label: 'Czas realizacji',
                  admin: {
                    placeholder: 'np. Wysyłka w 3–5 tygodni',
                    description: 'Wyświetlany przy przycisku „Dodaj do koszyka”.',
                    width: '60%',
                  },
                },
              ],
            },
            {
              name: 'badge',
              type: 'text',
              label: 'Wyróżnik',
              maxLength: 24,
              admin: {
                placeholder: 'np. Nowość',
                description: 'Krótka etykieta na zdjęciu produktu. Pole opcjonalne.',
              },
            },
          ],
        },
        {
          label: 'Zdjęcia i kolory',
          fields: [
            {
              name: 'variants',
              type: 'array',
              label: 'Kolory / tkaniny',
              labels: { singular: 'Kolor', plural: 'Kolory' },
              required: true,
              minRows: 1,
              admin: {
                description:
                  'Każdy kolor ma własne zdjęcia. Pierwszy kolor i jego pierwsze zdjęcie są pokazywane domyślnie.',
                initCollapsed: false,
                components: {
                  RowLabel: '@/components/admin/RowLabels#VariantRowLabel',
                },
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'name',
                      type: 'text',
                      label: 'Nazwa koloru',
                      required: true,
                      admin: { placeholder: 'np. Grafitowy', width: '40%' },
                    },
                    {
                      name: 'fabric',
                      type: 'text',
                      label: 'Tkanina',
                      admin: { placeholder: 'np. welur łatwoczyszczący', width: '40%' },
                    },
                    {
                      name: 'swatchColor',
                      type: 'text',
                      label: 'Kolor próbki',
                      required: true,
                      defaultValue: '#4A4D52',
                      admin: {
                        width: '20%',
                        components: {
                          Field: '@/components/admin/ColorField',
                        },
                      },
                      validate: (value: unknown) =>
                        typeof value === 'string' && HEX_COLOR.test(value)
                          ? true
                          : 'Podaj kolor w zapisie #RRGGBB, np. #4A4D52.',
                    },
                  ],
                },
                {
                  name: 'fabricLink',
                  type: 'relationship',
                  relationTo: 'fabrics',
                  label: 'Tkanina z próbnika',
                  admin: {
                    description:
                      'Opcjonalnie. Gdy wskażesz tkaninę, a nazwa koloru będzie taka sama jak w Tkaninach, klient zobaczy te zdjęcia po wybraniu tego koloru w konfiguratorze.',
                  },
                },
                {
                  name: 'images',
                  type: 'upload',
                  relationTo: 'media',
                  hasMany: true,
                  required: true,
                  minRows: 1,
                  label: 'Zdjęcia w tym kolorze',
                  admin: {
                    description:
                      'Kolejność zdjęć możesz zmieniać, przeciągając je. Pierwsze zdjęcie jest główne, drugie pojawia się po najechaniu na produkt.',
                  },
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'sku',
                      type: 'text',
                      label: 'Symbol (SKU)',
                      admin: {
                        description: 'Twój wewnętrzny kod produktu. Pole opcjonalne.',
                        width: '50%',
                      },
                    },
                    {
                      name: 'available',
                      type: 'checkbox',
                      label: 'Kolor dostępny w sprzedaży',
                      defaultValue: true,
                      admin: { width: '50%', style: { alignSelf: 'flex-end' } },
                    },
                  ],
                },
              ],
            },
            {
              name: 'functionViews',
              type: 'array',
              label: 'Pokaz funkcji',
              labels: { singular: 'Widok', plural: 'Widoki' },
              maxRows: 6,
              admin: {
                description:
                  'Zdjęcia zrobione z tego samego miejsca, pokazujące mebel w kolejnych ustawieniach (np. sofa, zagłówki w górze, łóżko). W sklepie klient przełącza je jednym kliknięciem. Dodaj co najmniej dwa widoki.',
                initCollapsed: true,
                components: {
                  RowLabel: '@/components/admin/RowLabels#FunctionViewRowLabel',
                },
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'label',
                      type: 'text',
                      label: 'Nazwa ustawienia',
                      required: true,
                      maxLength: 28,
                      admin: { placeholder: 'np. Łóżko', width: '40%' },
                    },
                    {
                      name: 'caption',
                      type: 'text',
                      label: 'Podpis',
                      maxLength: 120,
                      admin: {
                        placeholder: 'np. Powierzchnia spania dla dwóch osób',
                        width: '60%',
                      },
                    },
                  ],
                },
                {
                  name: 'image',
                  type: 'upload',
                  relationTo: 'media',
                  required: true,
                  label: 'Zdjęcie',
                },
              ],
            },
          ],
        },
        {
          label: 'Konfiguracja',
          description:
            'Co klient wybiera sam: tkaninę z kolorem, przy narożniku stronę szezlonga, a przy materacu rozmiar. Wymiar mebla jest stały (zakładka „Opis i wymiary”). Chcesz sprzedawać ten sam mebel w innym wymiarze? Powiel produkt.',
          fields: [
            {
              name: 'sizes',
              type: 'array',
              label: 'Rozmiary do wyboru',
              labels: { singular: 'Rozmiar', plural: 'Rozmiary' },
              maxRows: 80,
              admin: {
                description:
                  'Tylko dla materacy i nakładek. Cena produktu dotyczy pierwszego, najmniejszego rozmiaru; przy większych wpisz dopłatę. Wysokość wpisz tylko wtedy, gdy klient ma ją do wyboru. Sklep sam dobierze materac do łóżka w tym samym rozmiarze.',
                initCollapsed: true,
                components: { RowLabel: '@/components/admin/RowLabels#SizeRowLabel' },
              },
              validate: (value: unknown) => {
                const seen = (Array.isArray(value) ? value : []).map((row: { width?: number; length?: number; height?: number }) => `${row.width}x${row.length}x${row.height ?? ''}`)
                return new Set(seen).size === seen.length ? true : 'Ten sam rozmiar jest na liście dwa razy.'
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'width', type: 'number', label: 'Szerokość (cm)', required: true, min: 40, max: 300, admin: { width: '20%' } },
                    { name: 'length', type: 'number', label: 'Długość (cm)', required: true, min: 60, max: 300, defaultValue: 200, admin: { width: '20%' } },
                    { name: 'height', type: 'number', label: 'Wysokość (cm)', min: 1, max: 60, admin: { width: '20%' } },
                    amountField({ name: 'priceDelta', label: 'Dopłata (zł)', defaultValue: 0, width: '20%' }),
                    { name: 'available', type: 'checkbox', label: 'W sprzedaży', defaultValue: true, admin: { width: '20%', style: { alignSelf: 'flex-end' } } },
                  ],
                },
              ],
            },
            {
              name: 'fabrics',
              type: 'relationship',
              relationTo: 'fabrics',
              hasMany: true,
              label: 'Tkaniny do wyboru',
              admin: {
                description:
                  'Tkaniny z próbnika (Sklep → Tkaniny), w których szyjesz ten model. Kolor ze zdjęć (zakładka „Zdjęcia i kolory”) to wersja standardowa z 14-dniowym zwrotem; każdy inny szyjesz na zamówienie, bez prawa do zwrotu — sklep sam o tym informuje. Zostaw puste, a klient wybierze tylko spośród kolorów ze zdjęć.',
              },
            },
            {
              name: 'legs',
              type: 'array',
              label: 'Nóżki do wyboru',
              labels: { singular: 'Rodzaj nóżek', plural: 'Rodzaje nóżek' },
              maxRows: 6,
              admin: {
                description: 'Opcjonalnie. Najprościej zostawić puste: mebel ma wtedy nóżki ze zdjęć. Pierwsza pozycja jest wybrana na start.',
                initCollapsed: true,
                components: { RowLabel: '@/components/admin/RowLabels#OptionRowLabel' },
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'name', type: 'text', label: 'Nazwa', required: true, maxLength: 40, admin: { placeholder: 'np. Czarny metal', width: '45%' } },
                    {
                      name: 'swatchColor',
                      type: 'text',
                      label: 'Kolor',
                      required: true,
                      defaultValue: '#1C1A18',
                      admin: { width: '25%', components: { Field: '@/components/admin/ColorField' } },
                      validate: (value: unknown) =>
                        typeof value === 'string' && HEX_COLOR.test(value) ? true : 'Podaj kolor w zapisie #RRGGBB.',
                    },
                    amountField({ name: 'priceDelta', label: 'Dopłata (zł)', defaultValue: 0, width: '30%' }),
                  ],
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'sideChoice',
                  type: 'checkbox',
                  label: 'Klient wybiera stronę szezlonga (lewa / prawa)',
                  defaultValue: false,
                  admin: { width: '55%', style: { alignSelf: 'flex-end' } },
                },
                {
                  name: 'defaultSide',
                  type: 'select',
                  label: 'Strona szezlonga na zdjęciach',
                  defaultValue: 'right',
                  options: SIDES.map(({ value, label }) => ({ value, label })),
                  admin: {
                    width: '45%',
                    condition: (_data, siblingData) => Boolean(siblingData?.sideChoice),
                    description: 'Patrząc na mebel od przodu.',
                  },
                },
              ],
            },
          ],
        },
        {
          label: 'Opis i wymiary',
          fields: [
            {
              name: 'features',
              type: 'array',
              label: 'Najważniejsze cechy',
              labels: { singular: 'Cecha', plural: 'Cechy' },
              maxRows: 6,
              admin: {
                description: 'Trzy–cztery powody, dla których warto wybrać ten mebel.',
                initCollapsed: true,
                components: {
                  RowLabel: '@/components/admin/RowLabels#TitleRowLabel',
                },
              },
              fields: [
                { name: 'title', type: 'text', label: 'Cecha', required: true, maxLength: 60 },
                { name: 'text', type: 'textarea', label: 'Wyjaśnienie', maxLength: 240 },
              ],
            },
            {
              name: 'description',
              type: 'richText',
              label: 'Opis produktu',
            },
            {
              name: 'dimensions',
              type: 'group',
              label: 'Wymiary (cm)',
              admin: {
                description:
                  'Wpisz to, co dotyczy tego mebla; puste pola nie będą pokazywane. Klienci meblowi sprawdzają wymiary przed zakupem — warto podać komplet.',
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'width', type: 'number', label: 'Szerokość', min: 0, admin: { width: '33%' } },
                    { name: 'depth', type: 'number', label: 'Głębokość', min: 0, admin: { width: '33%' } },
                    { name: 'height', type: 'number', label: 'Wysokość', min: 0, admin: { width: '33%' } },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'seatHeight', type: 'number', label: 'Wysokość siedziska', min: 0, admin: { width: '50%' } },
                    { name: 'seatDepth', type: 'number', label: 'Głębokość siedziska', min: 0, admin: { width: '50%' } },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'sleepWidth', type: 'number', label: 'Powierzchnia spania — szerokość', min: 0, admin: { width: '50%' } },
                    { name: 'sleepLength', type: 'number', label: 'Powierzchnia spania — długość', min: 0, admin: { width: '50%' } },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'bodyDepth',
                      type: 'number',
                      label: 'Narożnik: głębokość bez szezlonga',
                      min: 0,
                      admin: { width: '50%', description: 'Tylko narożniki — do rysunku z wymiarami.' },
                    },
                    { name: 'chaiseWidth', type: 'number', label: 'Narożnik: szerokość szezlonga', min: 0, admin: { width: '50%' } },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    { name: 'armWidth', type: 'number', label: 'Szerokość boku', min: 0, admin: { width: '33%' } },
                    { name: 'armHeight', type: 'number', label: 'Wysokość boku', min: 0, admin: { width: '33%' } },
                    { name: 'legHeight', type: 'number', label: 'Wysokość nóżek', min: 0, admin: { width: '33%' } },
                  ],
                },
                {
                  name: 'approximate',
                  type: 'checkbox',
                  label: 'Wymiary elementów są orientacyjne (sklep dopisze „ok.”)',
                  defaultValue: false,
                  admin: {
                    description:
                      'Dotyczy siedziska, boków, nóżek i szezlonga.',
                  },
                },
                {
                  name: 'estimated',
                  type: 'checkbox',
                  label: 'Całego mebla nikt jeszcze nie zmierzył (wszystkie wymiary z „ok.”)',
                  defaultValue: false,
                  admin: {
                    description:
                      'Klient widzi „ok.” i informację, że dokładne wymiary potwierdzisz przed realizacją. Zmierz mebel i zapisz wymiary na stronie /praca/wymiary, a oznaczenie zniknie samo.',
                  },
                },
              ],
            },
            {
              name: 'specs',
              type: 'array',
              label: 'Dane techniczne',
              labels: { singular: 'Pozycja', plural: 'Pozycje' },
              admin: {
                description:
                  'Dowolne pary „nazwa — wartość”, np. Wypełnienie siedziska — pianka wysokoelastyczna; Stelaż — drewno i płyta; Funkcja spania — tak.',
                initCollapsed: true,
                components: {
                  RowLabel: '@/components/admin/RowLabels#SpecRowLabel',
                },
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'label', type: 'text', label: 'Nazwa', required: true, admin: { width: '40%' } },
                    { name: 'value', type: 'text', label: 'Wartość', required: true, admin: { width: '60%' } },
                  ],
                },
              ],
            },
            {
              name: 'fillings',
              type: 'array',
              label: 'Wypełnienie',
              labels: { singular: 'Element', plural: 'Elementy' },
              admin: {
                description:
                  'Z czego zrobiony jest każdy element: rodzaj pianki lub sprężyn i gęstość. Trafia do szczegółów produktu i na kartę produktu. Wpisuj tylko dane potwierdzone przez produkcję.',
                initCollapsed: true,
                components: {
                  RowLabel: '@/components/admin/RowLabels#FillingRowLabel',
                },
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'part',
                      type: 'text',
                      label: 'Element',
                      required: true,
                      admin: { width: '30%', placeholder: 'np. Siedzisko' },
                    },
                    {
                      name: 'material',
                      type: 'text',
                      label: 'Rodzaj wypełnienia',
                      required: true,
                      admin: { width: '45%', placeholder: 'np. pianka wysokoelastyczna HR, sprężyna falista' },
                    },
                    {
                      name: 'density',
                      type: 'number',
                      label: 'Gęstość (kg/m³)',
                      min: 0,
                      admin: { width: '25%', placeholder: 'np. 35' },
                    },
                  ],
                },
              ],
            },
            {
              name: 'materials',
              type: 'textarea',
              label: 'Materiały',
              admin: {
                description: 'Stelaż, sprężyny, tkanina — wszystko, co nie mieści się w tabeli wypełnienia. Każdy akapit w nowej linii.',
              },
            },
            {
              name: 'care',
              type: 'textarea',
              label: 'Czyszczenie',
              admin: { description: 'Jak czyścić tkaninę i mebel. Każda rada w nowej linii.' },
            },
            {
              name: 'usage',
              type: 'textarea',
              label: 'Użytkowanie',
              admin: { description: 'Jak używać mebla, żeby długo służył. Każda rada w nowej linii.' },
            },
          ],
        },
        {
          label: 'Dobierz do kompletu',
          description:
            'Produkty, które pasują do tego mebla: materac do łóżka, podnóżek do fotela, poduszki w tej samej tkaninie. Klient dodaje je do koszyka jednym kliknięciem — na stronie produktu i w koszyku.',
          fields: [
            {
              name: 'matches',
              type: 'relationship',
              relationTo: 'products',
              hasMany: true,
              maxRows: 6,
              label: 'Pasujące produkty',
              filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
              admin: {
                description:
                  'Najlepiej trzy–cztery, w kolejności wyświetlania. Puste — sklep sam zaproponuje meble do tego samego pomieszczenia, najpierw w tej samej tkaninie.',
              },
            },
          ],
        },
        {
          label: 'Producent i bezpieczeństwo',
          description:
            'Przepisy o bezpieczeństwie produktów (GPSR) wymagają podania w ofercie danych producenta. Domyślnie sklep pokazuje dane z Ustawień sklepu.',
          fields: [
            {
              name: 'resale',
              type: 'checkbox',
              label: 'Kupuję ten produkt gotowy od producenta',
              defaultValue: false,
              admin: {
                description: 'Np. materac. Taki produkt nie ma karty warsztatowej i nie trafia do zadań pracowników, tylko na Twoją listę „Zamów u dostawcy” (/praca/zadania).',
              },
            },
            {
              name: 'supplierCode',
              type: 'text',
              label: 'Symbol u producenta',
              access: { read: isAdminField },
              admin: {
                condition: (data) => Boolean(data?.resale),
                description: 'Np. KR-76. Widzisz go tylko Ty: w panelu i na liście „Zamów u dostawcy”.',
              },
            },
            {
              name: 'manufacturer',
              type: 'group',
              label: 'Producent tego produktu',
              admin: {
                description: 'Wypełnij tylko wtedy, gdy ten produkt ma innego producenta niż podany w Ustawieniach sklepu.',
              },
              fields: [
                { name: 'name', type: 'text', label: 'Nazwa producenta' },
                { name: 'address', type: 'text', label: 'Adres producenta' },
                { name: 'email', type: 'email', label: 'E-mail kontaktowy producenta' },
              ],
            },
            {
              name: 'safetyInfo',
              type: 'textarea',
              label: 'Informacje o bezpieczeństwie',
              admin: {
                description: 'Ostrzeżenia i zalecenia dotyczące bezpiecznego użytkowania, jeśli są wymagane.',
              },
            },
          ],
        },
        {
          label: 'Wyszukiwarki (SEO)',
          fields: [
            {
              name: 'metaTitle',
              type: 'text',
              label: 'Tytuł w wynikach wyszukiwania',
              admin: { description: 'Zostaw puste, aby użyć nazwy produktu.' },
            },
            {
              name: 'metaDescription',
              type: 'textarea',
              label: 'Opis w wynikach wyszukiwania',
              maxLength: 200,
              admin: { description: 'Najlepiej 120–160 znaków. Zostaw puste, aby użyć krótkiego opisu.' },
            },
          ],
        },
      ],
    },
    polishSlugField('title'),
    {
      name: 'featured',
      type: 'checkbox',
      label: 'Pokaż na stronie głównej',
      defaultValue: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'sortOrder',
      type: 'number',
      label: 'Kolejność',
      defaultValue: 10,
      admin: {
        position: 'sidebar',
        description: 'Mniejsza liczba = wyżej na liście.',
      },
    },
    {
      name: 'sampleData',
      type: 'checkbox',
      label: 'Dane przykładowe — do sprawdzenia',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description:
          'Zaznaczone przy produktach przygotowanych automatycznie ze zdjęć. Odznacz, gdy sprawdzisz nazwę, cenę, wymiary i opis.',
      },
    },
    {
      name: 'campaign',
      type: 'relationship',
      relationTo: 'campaigns',
      label: 'Cena promocyjna z kampanii',
      access: { create: nobodyField, update: nobodyField, read: isAdminField },
      admin: {
        readOnly: true,
        position: 'sidebar',
        condition: (data) => Boolean(data?.campaign),
        description: 'Tę obniżkę wpisał harmonogram kampanii i sam ją zdejmie. Żeby ją zmienić, otwórz kampanię.',
      },
    },
    {
      name: 'priceHistory',
      type: 'array',
      label: 'Historia cen',
      labels: { singular: 'Zmiana ceny', plural: 'Zmiany ceny' },
      access: {
        create: nobodyField,
        update: nobodyField,
      },
      admin: {
        readOnly: true,
        initCollapsed: true,
        position: 'sidebar',
        description:
          'Uzupełnia się sama przy każdej zmianie ceny opublikowanego produktu. Służy do pokazania najniższej ceny z 30 dni przed obniżką.',
      },
      fields: [
        { name: 'date', type: 'date', label: 'Od kiedy', required: true },
        { name: 'price', type: 'number', label: 'Cena (zł)', required: true },
      ],
    },
  ],
  hooks: {
    beforeChange: [recordPriceHistory],
    afterChange: [revalidateAfterChange, keepWorkshopCard],
    beforeDelete: [removeWorkshopCard],
    afterDelete: [revalidateAfterDelete],
  },
}
