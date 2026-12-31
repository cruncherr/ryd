import type { CollectionConfig } from 'payload'

import { isAdmin } from '@/access'

const day = (value: unknown) => (value ? true : 'Wybierz dzień.')

/** Nieobecności pracowników. Plan pracy sam przydziela wtedy zadania innym osobom z działu. */
export const Absences: CollectionConfig = {
  slug: 'absences',
  labels: { singular: 'Nieobecność', plural: 'Nieobecności' },
  admin: {
    useAsTitle: 'from',
    group: 'Produkcja',
    defaultColumns: ['employee', 'from', 'to', 'kind'],
    description: 'Urlopy i inne nieobecności. Wygodniej dodasz je na stronie /praca/ludzie. Nie wpisuj powodów zdrowotnych — plan ich nie potrzebuje.',
  },
  defaultSort: '-from',
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  fields: [
    { name: 'employee', type: 'relationship', relationTo: 'employees', label: 'Pracownik', required: true, index: true },
    {
      type: 'row',
      fields: [
        { name: 'from', type: 'date', label: 'Od', required: true, validate: day, admin: { width: '50%', date: { pickerAppearance: 'dayOnly' } } },
        {
          name: 'to',
          type: 'date',
          label: 'Do (włącznie)',
          required: true,
          admin: { width: '50%', date: { pickerAppearance: 'dayOnly' } },
          validate: (value: unknown, { siblingData }: { siblingData: unknown }) => {
            const from = (siblingData as { from?: string }).from
            if (!value) return 'Wybierz dzień.'
            return !from || String(value).slice(0, 10) >= from.slice(0, 10) || 'Koniec nie może być wcześniej niż początek.'
          },
        },
      ],
    },
    { name: 'kind', type: 'select', label: 'Rodzaj', required: true, defaultValue: 'leave', options: [{ value: 'leave', label: 'Urlop' }, { value: 'other', label: 'Inna nieobecność' }] },
  ],
}
