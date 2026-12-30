import type { CollectionConfig } from 'payload'

import { isAdmin, nobody } from '@/access'
import { amountField } from '@/fields/amount'
import { ADJUSTMENTS } from '@/lib/office/payouts'
import { isMonth } from '@/lib/production/days'

/** Wypłata jednej osoby za miesiąc. Zmienia ją wyłącznie strona /praca/wyplaty, bo zapisana wypłata zamyka dni pracy. */
export const Payouts: CollectionConfig = {
  slug: 'payouts',
  labels: { singular: 'Wypłata', plural: 'Wypłaty' },
  admin: {
    useAsTitle: 'month',
    group: 'Biuro',
    defaultColumns: ['month', 'employee', 'status', 'total', 'paidAt'],
    description: 'Historia wypłat. Nowe wypłaty przygotowujesz na stronie /praca/wyplaty.',
  },
  access: { read: isAdmin, create: nobody, update: nobody, delete: nobody },
  defaultSort: '-month',
  indexes: [{ fields: ['employee', 'month'], unique: true }],
  fields: [
    {
      type: 'row',
      fields: [
        { name: 'employee', type: 'relationship', relationTo: 'employees', label: 'Pracownik', required: true, index: true },
        { name: 'month', type: 'text', label: 'Miesiąc', required: true, index: true, validate: (value: unknown) => isMonth(value) || 'Podaj miesiąc w zapisie RRRR-MM.' },
        {
          name: 'status',
          type: 'select',
          label: 'Stan',
          required: true,
          defaultValue: 'draft',
          options: [
            { value: 'draft', label: 'Przygotowana' },
            { value: 'paid', label: 'Wypłacona' },
          ],
        },
      ],
    },
    {
      type: 'row',
      fields: [amountField({ name: 'base', label: 'Zatwierdzona praca (zł)' }), { name: 'days', type: 'number', label: 'Dni pracy' }, amountField({ name: 'total', label: 'Wypłacono (zł)' })],
    },
    {
      name: 'adjustments',
      type: 'array',
      label: 'Dodatki i potrącenia',
      labels: { singular: 'Pozycja', plural: 'Pozycje' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'kind', type: 'select', label: 'Rodzaj', required: true, options: ADJUSTMENTS.map(({ value, label }) => ({ value, label })) },
            amountField({ name: 'amount', label: 'Kwota (zł)', required: true }),
            { name: 'note', type: 'text', label: 'Opis', maxLength: 200 },
          ],
        },
      ],
    },
    { name: 'paidAt', type: 'date', label: 'Data wypłaty', admin: { position: 'sidebar', date: { pickerAppearance: 'dayOnly', displayFormat: 'd.MM.yyyy' } } },
  ],
}
