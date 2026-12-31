import type { CollectionBeforeChangeHook, CollectionConfig } from 'payload'

import { isAdmin, isShopUser } from '@/access'
import { amountField } from '@/fields/amount'
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from '@/lib/constants'

import { notifyOnStatusChange } from './hooks/notifyOnStatusChange'

/** Dzień potwierdzenia zamówienia: od niego liczy się plan pracy. */
const stampConfirmed: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  const status = data.status ?? originalDoc?.status
  if ((status === 'confirmed' || status === 'in_production') && !(data.confirmedAt ?? originalDoc?.confirmedAt)) data.confirmedAt = new Date().toISOString()
  return data
}

/** Pełne imię i nazwisko w jednym polu — do listy zamówień i wyszukiwania. */
const fillCustomerName: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  const firstName = data.firstName ?? originalDoc?.firstName ?? ''
  const lastName = data.lastName ?? originalDoc?.lastName ?? ''
  data.customerName = `${firstName} ${lastName}`.trim()
  return data
}

export const Orders: CollectionConfig = {
  slug: 'orders',
  labels: { singular: 'Zamówienie', plural: 'Zamówienia' },
  admin: {
    useAsTitle: 'orderNumber',
    group: 'Sprzedaż',
    defaultColumns: ['orderNumber', 'createdAt', 'customerName', 'total', 'status', 'paymentStatus'],
    listSearchableFields: ['orderNumber', 'customerName', 'email', 'phone'],
    description:
      'Zamówienia złożone w sklepie. Zmieniaj status w miarę realizacji — po oznaczeniu „Wysłane” klient dostaje e-mail z informacją o wysyłce.',
  },
  defaultSort: '-createdAt',
  // Zamówienia tworzy wyłącznie serwer sklepu po sprawdzeniu cen i danych.
  // Dane klientów są widoczne tylko dla zalogowanych administratorów.
  access: {
    read: isAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'orderNumber',
          type: 'text',
          label: 'Numer zamówienia',
          required: true,
          unique: true,
          index: true,
          admin: { readOnly: true, width: '34%' },
        },
        {
          name: 'status',
          type: 'select',
          label: 'Status realizacji',
          required: true,
          defaultValue: 'new',
          options: ORDER_STATUSES.map(({ value, label }) => ({ value, label })),
          admin: { width: '33%' },
        },
        {
          name: 'paymentStatus',
          type: 'select',
          label: 'Płatność',
          required: true,
          defaultValue: 'pending',
          options: PAYMENT_STATUSES.map(({ value, label }) => ({ value, label })),
          admin: { width: '33%' },
        },
      ],
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Zamówienie',
          fields: [
            {
              name: 'items',
              type: 'array',
              label: 'Zamówione produkty',
              labels: { singular: 'Pozycja', plural: 'Pozycje' },
              required: true,
              minRows: 1,
              admin: {
                readOnly: true,
                initCollapsed: false,
                components: {
                  RowLabel: '@/components/admin/RowLabels#OrderItemRowLabel',
                },
              },
              fields: [
                {
                  type: 'row',
                  fields: [
                    { name: 'title', type: 'text', label: 'Produkt', required: true, admin: { width: '40%' } },
                    { name: 'variantName', type: 'text', label: 'Wariant', admin: { width: '30%' } },
                    { name: 'sku', type: 'text', label: 'Symbol (SKU)', admin: { width: '30%' } },
                  ],
                },
                {
                  type: 'row',
                  fields: [
                    amountField({ name: 'unitPrice', label: 'Cena za sztukę (zł)', required: true, width: '34%' }),
                    { name: 'quantity', type: 'number', label: 'Ilość', required: true, min: 1, admin: { width: '33%' } },
                    amountField({ name: 'lineTotal', label: 'Wartość (zł)', required: true, width: '33%' }),
                  ],
                },
                {
                  ...amountField({
                    name: 'discount',
                    label: 'Rabat na tę pozycję (zł)',
                    defaultValue: 0,
                    description: 'Już odjęty od sumy zamówienia. Przy zwrocie tej pozycji oddajesz jej wartość pomniejszoną o ten rabat.',
                  }),
                },
                {
                  name: 'customMade',
                  type: 'checkbox',
                  label: 'Szyte na zamówienie w tkaninie z próbnika — bez prawa odstąpienia',
                  defaultValue: false,
                },
                {
                  name: 'configuration',
                  type: 'array',
                  label: 'Konfiguracja wybrana przez klienta',
                  labels: { singular: 'Opcja', plural: 'Opcje' },
                  admin: {
                    description: 'Tkanina, kolor i strona szezlonga — dokładnie tak, jak klient je wybrał.',
                    components: { RowLabel: '@/components/admin/RowLabels#SpecRowLabel' },
                  },
                  fields: [
                    {
                      type: 'row',
                      fields: [
                        { name: 'label', type: 'text', label: 'Opcja', required: true, admin: { width: '35%' } },
                        { name: 'value', type: 'text', label: 'Wybór', required: true, admin: { width: '65%' } },
                      ],
                    },
                  ],
                },
                {
                  name: 'product',
                  type: 'relationship',
                  relationTo: 'products',
                  label: 'Karta produktu',
                  admin: { description: 'Powiązanie z produktem w ofercie (może zniknąć, jeśli produkt zostanie usunięty).' },
                },
                {
                  name: 'image',
                  type: 'upload',
                  relationTo: 'media',
                  label: 'Zdjęcie',
                },
              ],
            },
            {
              type: 'row',
              fields: [
                amountField({ name: 'subtotal', label: 'Produkty (zł)', required: true, readOnly: true, width: '20%' }),
                amountField({ name: 'discountTotal', label: 'Rabat (zł)', readOnly: true, defaultValue: 0, width: '20%' }),
                amountField({ name: 'shippingCost', label: 'Dostawa (zł)', required: true, readOnly: true, width: '20%' }),
                amountField({ name: 'paymentFee', label: 'Za pobranie (zł)', readOnly: true, defaultValue: 0, width: '20%' }),
                amountField({ name: 'total', label: 'Razem do zapłaty (zł)', required: true, readOnly: true, width: '20%' }),
              ],
            },
            {
              type: 'row',
              admin: { condition: (data) => Number(data?.discountTotal) > 0 },
              fields: [
                { name: 'discountLabel', type: 'text', label: 'Rodzaj rabatu', admin: { readOnly: true, width: '60%' } },
                { name: 'discountCode', type: 'text', label: 'Kod rabatowy', index: true, admin: { readOnly: true, width: '40%' } },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'paymentMethod',
                  type: 'select',
                  label: 'Sposób płatności',
                  required: true,
                  options: PAYMENT_METHODS.map(({ value, label }) => ({ value, label })),
                  admin: { readOnly: true, width: '50%' },
                },
                {
                  name: 'shippingMethodName',
                  type: 'text',
                  label: 'Sposób dostawy',
                  required: true,
                  admin: { readOnly: true, width: '50%' },
                },
              ],
            },
            {
              name: 'customerNote',
              type: 'textarea',
              label: 'Uwagi klienta',
              admin: { readOnly: true },
            },
          ],
        },
        {
          label: 'Klient i adres',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'firstName', type: 'text', label: 'Imię', required: true },
                { name: 'lastName', type: 'text', label: 'Nazwisko', required: true },
              ],
            },
            {
              type: 'row',
              fields: [
                { name: 'email', type: 'email', label: 'E-mail', required: true },
                { name: 'phone', type: 'text', label: 'Telefon', required: true },
              ],
            },
            {
              name: 'shippingAddress',
              type: 'group',
              label: 'Adres dostawy',
              fields: [
                { name: 'street', type: 'text', label: 'Ulica, numer domu i mieszkania', required: true },
                {
                  type: 'row',
                  fields: [
                    { name: 'postalCode', type: 'text', label: 'Kod pocztowy', required: true, admin: { width: '30%' } },
                    { name: 'city', type: 'text', label: 'Miejscowość', required: true, admin: { width: '70%' } },
                  ],
                },
              ],
            },
            {
              name: 'invoice',
              type: 'group',
              label: 'Faktura',
              fields: [
                { name: 'wanted', type: 'checkbox', label: 'Klient prosi o fakturę na firmę', defaultValue: false },
                {
                  type: 'row',
                  admin: { condition: (_, siblingData) => Boolean(siblingData?.wanted) },
                  fields: [
                    { name: 'companyName', type: 'text', label: 'Nazwa firmy', admin: { width: '60%' } },
                    { name: 'nip', type: 'text', label: 'NIP', admin: { width: '40%' } },
                  ],
                },
                {
                  name: 'address',
                  type: 'text',
                  label: 'Adres firmy',
                  admin: {
                    condition: (_, siblingData) => Boolean(siblingData?.wanted),
                    description: 'Puste = taki sam jak adres dostawy.',
                  },
                },
              ],
            },
          ],
        },
        {
          label: 'Realizacja',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'trackingNumber',
                  type: 'text',
                  label: 'Numer przesyłki',
                  admin: { description: 'Trafi do e-maila o wysyłce.' },
                },
                {
                  name: 'trackingUrl',
                  type: 'text',
                  label: 'Link do śledzenia przesyłki',
                },
              ],
            },
            {
              name: 'internalNote',
              type: 'textarea',
              label: 'Notatka wewnętrzna',
              admin: { description: 'Widoczna tylko w panelu, klient jej nie zobaczy.' },
            },
          ],
        },
      ],
    },
    {
      name: 'orderSidebar',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '@/components/admin/OrderSidebar' },
      },
    },
    {
      name: 'dueDate',
      type: 'date',
      label: 'Planowana wysyłka',
      index: true,
      admin: {
        position: 'sidebar',
        date: { pickerAppearance: 'dayOnly', displayFormat: 'd.MM.yyyy' },
        description: 'Widać ją w kalendarzu zamówień. Puste pole = termin wyliczony z czasu realizacji mebla.',
      },
    },
    {
      name: 'isTest',
      type: 'checkbox',
      label: 'Zamówienie testowe',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Złożone, gdy sklep był w trybie przygotowania.',
      },
    },
    {
      name: 'shippingMethod',
      type: 'relationship',
      relationTo: 'shipping-methods',
      label: 'Metoda dostawy (powiązanie)',
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'termsAcceptedAt',
      type: 'date',
      label: 'Akceptacja regulaminu',
      admin: {
        position: 'sidebar',
        readOnly: true,
        date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' },
      },
    },
    {
      name: 'customMadeAcceptedAt',
      type: 'date',
      label: 'Zgoda: szyte na zamówienie, bez zwrotu',
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => Boolean(data?.customMadeAcceptedAt),
        description: 'Klient potwierdził przed zakupem, że nie może odstąpić od umowy na te meble.',
        date: { pickerAppearance: 'dayAndTime', displayFormat: 'd MMM yyyy, HH:mm' },
      },
    },
    { name: 'customerName', type: 'text', label: 'Klient', admin: { hidden: true } },
    { name: 'accessToken', type: 'text', index: true, admin: { hidden: true } },
    { name: 'stripeSessionId', type: 'text', index: true, admin: { hidden: true } },
    // Identyfikator próby złożenia zamówienia — ponowne kliknięcie „Zamawiam” przy słabym łączu nie tworzy duplikatu.
    { name: 'requestId', type: 'text', index: true, admin: { hidden: true } },
    { name: 'emailsSent', type: 'json', admin: { hidden: true } },
    // Od tego dnia liczy się plan pracy (src/lib/production/schedule.ts).
    { name: 'confirmedAt', type: 'date', admin: { hidden: true } },
  ],
  hooks: {
    beforeChange: [fillCustomerName, stampConfirmed],
    afterChange: [notifyOnStatusChange],
  },
  endpoints: [
    {
      // Przycisk „Wyślij ponownie” w panelu: ponawia potwierdzenie dla klienta i powiadomienie dla sklepu,
      // jeśli wcześniej nie wyszły (np. poczta była chwilowo niedostępna). Wysłane wiadomości nie idą drugi raz.
      path: '/:id/resend-emails',
      method: 'post',
      handler: async (req) => {
        if (!isShopUser(req)) return Response.json({ message: 'Brak uprawnień.' }, { status: 401 })
        const id = Number(req.routeParams?.id)
        if (!Number.isInteger(id) || id <= 0) return Response.json({ message: 'Nieprawidłowe zamówienie.' }, { status: 400 })

        const { sendOrderPlacedEmails } = await import('@/lib/email/send')
        await sendOrderPlacedEmails(req.payload, id)
        const order = await req.payload.findByID({ collection: 'orders', id, depth: 0 })
        return Response.json({ emailsSent: order.emailsSent ?? {} })
      },
    },
  ],
}
