import { APIError, ValidationError, type CollectionConfig, type DateField } from 'payload'

import { isAdmin } from '@/access'
import { amountField } from '@/fields/amount'
import { KSEF_NUMBER } from '@/lib/office/invoices'
import { normalizeNip } from '@/lib/validation'

const day = (name: string, label: string, options: Partial<DateField['admin']> = {}, required = false): DateField => ({
  name,
  type: 'date',
  label,
  required,
  admin: { width: '33%', date: { pickerAppearance: 'dayOnly', displayFormat: 'd.MM.yyyy' }, ...options },
})

/** Treść wystawionej faktury jest nietykalna; zmienić można tylko to, co dzieje się z nią później. */
const EDITABLE_AFTER_ISSUE = ['paidAt', 'ksefNumber', 'file', 'note', 'corrected', 'dueDate']
const fixed = (data: Partial<Record<string, unknown>> | undefined) => Boolean(data?.document)

export const Invoices: CollectionConfig = {
  slug: 'invoices',
  labels: { singular: 'Faktura', plural: 'Faktury' },
  admin: {
    useAsTitle: 'number',
    group: 'Biuro',
    defaultColumns: ['number', 'kind', 'partner', 'gross', 'dueDate', 'paidAt'],
    listSearchableFields: ['number', 'partner', 'partnerNip'],
    description: 'Rejestr faktur. Tu dodajesz faktury za zakupy (tkaniny, pianki, drewno). Faktury sprzedaży wystawia strona /praca/faktury.',
  },
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  defaultSort: '-issueDate',
  indexes: [{ fields: ['period', 'sequence'], unique: true }],
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          type: 'select',
          label: 'Rodzaj',
          required: true,
          defaultValue: 'cost',
          index: true,
          options: [
            { value: 'cost', label: 'Zakup (do zapłacenia)' },
            { value: 'sale', label: 'Sprzedaż' },
          ],
          admin: { width: '33%' },
        },
        { name: 'number', type: 'text', label: 'Numer faktury', required: true, index: true, maxLength: 100, admin: { width: '67%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'partner', type: 'text', label: 'Dostawca lub klient', required: true, maxLength: 300, admin: { width: '67%' } },
        { name: 'partnerNip', type: 'text', label: 'NIP', maxLength: 20, admin: { width: '33%' } },
      ],
    },
    { type: 'row', fields: [day('issueDate', 'Data wystawienia', {}, true), day('dueDate', 'Termin zapłaty'), day('paidAt', 'Zapłacono dnia', { description: 'Puste = jeszcze niezapłacona.' })] },
    {
      type: 'row',
      fields: [
        amountField({ name: 'gross', label: 'Do zapłaty, brutto (zł)', required: true, width: '33%' }),
        amountField({ name: 'net', label: 'Netto (zł)', width: '33%' }),
        amountField({ name: 'vat', label: 'VAT (zł)', width: '34%' }),
      ],
    },
    { name: 'file', type: 'upload', relationTo: 'invoice-files', label: 'Plik lub zdjęcie faktury' },
    { name: 'note', type: 'textarea', label: 'Notatka', maxLength: 1000, admin: { description: 'np. za co jest ta faktura' } },
    {
      name: 'ksefNumber',
      type: 'text',
      label: 'Numer w KSeF',
      maxLength: 35,
      validate: (value: unknown) => !value || (typeof value === 'string' && KSEF_NUMBER.test(value)) || 'To nie wygląda na numer KSeF. Skopiuj go w całości z aplikacji KSeF.',
      admin: { condition: (data) => data?.kind === 'sale' },
    },
    {
      name: 'order',
      type: 'relationship',
      relationTo: 'orders',
      label: 'Zamówienie',
      index: true,
      admin: { position: 'sidebar', readOnly: true, condition: (data) => Boolean(data?.order) },
    },
    {
      name: 'corrected',
      type: 'checkbox',
      label: 'Korekta wystawiona',
      defaultValue: false,
      admin: { position: 'sidebar', condition: (data) => data?.kind === 'sale', description: 'Zaznacz, gdy po zwrocie lub anulowaniu wystawisz fakturę korygującą.' },
    },
    { name: 'period', type: 'text', admin: { hidden: true } },
    { name: 'sequence', type: 'number', admin: { hidden: true } },
    { name: 'document', type: 'json', admin: { hidden: true } },
  ],
  hooks: {
    beforeValidate: [
      async ({ data, originalDoc, req }) => {
        const next = { ...originalDoc, ...data }
        if (next.kind !== 'cost' || !next.number || !next.partner) return data
        // Ta sama faktura wpisana dwa razy to podwójnie zapłacony rachunek.
        const same = await req.payload.find({
          collection: 'invoices',
          where: { and: [{ kind: { equals: 'cost' } }, { number: { equals: next.number } }, ...(originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : [])] },
          depth: 0,
          pagination: false,
          req,
        })
        const nip = normalizeNip(next.partnerNip)
        const twin = same.docs.find((item) => (nip && normalizeNip(item.partnerNip) === nip) || item.partner.trim().toLowerCase() === String(next.partner).trim().toLowerCase())
        if (twin) throw new ValidationError({ collection: 'invoices', errors: [{ path: 'number', message: 'Ta faktura jest już w rejestrze.' }] }, req.t)
        return data
      },
    ],
    beforeChange: [
      ({ data, originalDoc, operation }) => {
        if (operation !== 'update' || !fixed(originalDoc)) return data
        // Wystawionej faktury się nie poprawia: zmiany w treści przywracamy do zapisanej wersji.
        return { ...originalDoc, ...Object.fromEntries(EDITABLE_AFTER_ISSUE.filter((key) => key in data).map((key) => [key, data[key]])) }
      },
    ],
    beforeDelete: [
      async ({ id, req, context }) => {
        const invoice = await req.payload.findByID({ collection: 'invoices', id, depth: 0, req })
        if (fixed(invoice as never) && !context.discard) {
          throw new APIError('Wystawionej faktury nie można usunąć. Pomyłkę poprawia się fakturą korygującą.', 400, null, true)
        }
      },
    ],
  },
}
